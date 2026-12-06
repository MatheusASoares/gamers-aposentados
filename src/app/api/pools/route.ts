// src/app/api/pools/route.ts

import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { auth } from "@/auth";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getFounderGuildSlugs } from "@/lib/randomizer-players";
import { executeRoll } from "@/app/lib/pool-actions";

const CreatePoolSchema = z.object({
    type: z.enum(["MAIN_QUEST", "SIDE_QUEST"]),
    month: z.number().int().min(1).max(12).optional().nullable(),
    year: z.number().int().min(2000).max(2100).optional().nullable(),
    entries: z
        .array(
            z.object({
                gameId: z.string().min(1),
                userId: z.string().min(1),
            }),
        )
        .max(50, "Máximo de 50 entradas por pote")
        .optional(),
});

const UpdatePoolSchema = z.object({
    id: z.string().min(1, "ID is required"),
    action: z.enum(["draw"]).optional(),
    type: z.enum(["MAIN_QUEST", "SIDE_QUEST"]).optional(),
    month: z.number().int().min(1).max(12).optional().nullable(),
    year: z.number().int().min(2000).max(2100).optional().nullable(),
});

const PUBLIC_POOL_USER_SELECT = {
    id: true,
    name: true,
    username: true,
    image: true,
} as const;

const mapPoolInput = (input: {
    type?: "MAIN_QUEST" | "SIDE_QUEST";
    month?: number | null;
    year?: number | null;
}) => {
    const data: Partial<Prisma.PoolUncheckedCreateInput> = {};
    if (input.type !== undefined) data.type = input.type;
    if (input.month !== undefined) data.month = input.month ?? null;
    if (input.year !== undefined) data.year = input.year ?? null;
    return data;
};

export async function resolveUserActiveGuild(userId: string) {
    try {
        const { cookies } = await import("next/headers");
        const cookieStore = await cookies();
        const activeGuildId = cookieStore.get("active_guild_id")?.value;
        if (activeGuildId) {
            const membership = await prisma.guildMember.findUnique({
                where: { guild_id_user_id: { guild_id: activeGuildId, user_id: userId } },
                include: { guild: true },
            });
            if (membership?.guild && membership.is_active) {
                return membership.guild;
            }
        }
    } catch {
        // Outside Next.js request store (e.g. tests or worker scripts)
    }

    // Fallback: active membership in any guild
    const activeMembership = await prisma.guildMember.findFirst({
        where: { user_id: userId, is_active: true },
        include: { guild: true },
        orderBy: { joined_at: "asc" },
    });
    return activeMembership?.guild || null;
}

export async function getUserPools(userId: string | undefined | null, poolId?: string | null) {
    if (!userId) {
        return { status: 401, body: { error: "Unauthorized" } };
    }

    const activeGuild = await resolveUserActiveGuild(userId);
    if (!activeGuild) {
        return poolId
            ? { status: 404, body: { error: "Pool not found" } }
            : { status: 200, body: [] };
    }

    const founderSlugs = getFounderGuildSlugs();
    const isFounder = founderSlugs.includes(activeGuild.slug.toLowerCase());
    const guildFilter = isFounder
        ? { OR: [{ guild_id: activeGuild.id }, { guild_id: null }] }
        : { guild_id: activeGuild.id };

    if (poolId) {
        const pool = await prisma.pool.findFirst({
            where: {
                id: poolId,
                ...guildFilter,
            },
            include: { entries: { include: { game: true, user: { select: PUBLIC_POOL_USER_SELECT } } }, winner_game: true },
        });

        if (!pool) {
            return { status: 404, body: { error: "Pool not found" } };
        }
        return { status: 200, body: pool };
    }

    const pools = await prisma.pool.findMany({
        where: guildFilter,
        orderBy: { created_at: "desc" },
        include: { entries: { include: { game: true, user: { select: PUBLIC_POOL_USER_SELECT } } }, winner_game: true },
    });

    return { status: 200, body: pools };
}

export async function createUserPool(userId: string | undefined | null, body: any) {
    if (!userId) {
        return { status: 401, body: { error: "Unauthorized" } };
    }

    const activeGuild = await resolveUserActiveGuild(userId);
    if (!activeGuild) {
        return { status: 400, body: { error: "No active guild found for user" } };
    }

    // Role check: Only LEADER or ADMIN can create pools
    const membership = await prisma.guildMember.findUnique({
        where: {
            guild_id_user_id: {
                guild_id: activeGuild.id,
                user_id: userId,
            },
        },
    });

    if (!membership || !membership.is_active || !["LEADER", "ADMIN"].includes(membership.role)) {
        return { status: 403, body: { error: "Forbidden" } };
    }

    const parsed = CreatePoolSchema.safeParse(body);
    if (!parsed.success) {
        return {
            status: 400,
            body: { error: parsed.error.issues[0]?.message || "Invalid pool payload" },
        };
    }

    const data = mapPoolInput(parsed.data);

    const pool = await prisma.pool.create({
        data: {
            ...(data as Prisma.PoolUncheckedCreateInput),
            guild_id: activeGuild.id,
            entries: parsed.data.entries
                ? {
                      create: parsed.data.entries.map((e) => ({
                          game_id: e.gameId,
                          user_id: e.userId,
                      })),
                  }
                : undefined,
        },
        include: { entries: true },
    });

    return { status: 201, body: pool };
}

export async function updateUserPool(userId: string | undefined | null, body: unknown) {
    if (!userId) {
        return { status: 401, body: { error: "Unauthorized" } };
    }

    const parsed = UpdatePoolSchema.safeParse(body);
    if (!parsed.success) {
        return {
            status: 400,
            body: { error: parsed.error.issues[0]?.message || "Invalid pool update payload" },
        };
    }

    const { id, action, ...rest } = parsed.data;

    const pool = await prisma.pool.findUnique({
        where: { id },
        select: { id: true, guild_id: true, status: true },
    });

    if (!pool) {
        return { status: 404, body: { error: "Pool not found" } };
    }

    let targetGuildId = pool.guild_id;
    if (!targetGuildId) {
        const founderSlugs = getFounderGuildSlugs();
        const founderGuild = await prisma.guild.findFirst({
            where: { slug: { in: founderSlugs } },
            select: { id: true },
        });
        targetGuildId = founderGuild?.id || null;
    }

    if (!targetGuildId) {
        return { status: 403, body: { error: "Forbidden" } };
    }

    // Role check: Only LEADER or ADMIN of target guild can update or draw
    const membership = await prisma.guildMember.findUnique({
        where: {
            guild_id_user_id: {
                guild_id: targetGuildId,
                user_id: userId,
            },
        },
    });

    if (!membership || !membership.is_active || !["LEADER", "ADMIN"].includes(membership.role)) {
        return { status: 403, body: { error: "Forbidden" } };
    }

    if (action === "draw") {
        const result = await executeRoll(id);
        if (!result.success) {
            return { status: 400, body: { error: result.error } };
        }
        return { status: 200, body: result };
    }

    if (pool.status === "CLOSED") {
        return {
            status: 400,
            body: { error: "Não é possível modificar ou reabrir um pote já fechado." },
        };
    }

    // Generic update (status cannot be altered here)
    const data = mapPoolInput(rest);
    const updated = await prisma.pool.update({ where: { id }, data });
    return { status: 200, body: updated };
}

export async function GET(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const url = new URL(request.url);
        const id = url.searchParams.get("id");
        const res = await getUserPools(session.user.id, id);
        return NextResponse.json(res.body, { status: res.status });
    } catch (error) {
        console.error("GET /api/pools error:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json().catch(() => ({}));
        const res = await createUserPool(session.user.id, body);
        return NextResponse.json(res.body, { status: res.status });
    } catch (error) {
        console.error("POST /api/pools error:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}

export async function PUT(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json().catch(() => ({}));
        const res = await updateUserPool(session.user.id, body);
        return NextResponse.json(res.body, { status: res.status });
    } catch (error) {
        console.error("PUT /api/pools error:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}

export async function DELETE() {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        // Deletions via API are completely forbidden according to business rules
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    } catch (error) {
        console.error("DELETE /api/pools error:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
