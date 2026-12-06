import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { auth } from "@/auth";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { isValidScreenshotUrl } from "@/lib/file-validation";
import { isGuildMaster } from "@/lib/permissions";

const optionalCoverUrlSchema = z
    .string()
    .trim()
    .refine((u) => u === "" || isValidScreenshotUrl(u), {
        message: "URL de capa não permitida",
    })
    .transform((u) => (u === "" ? null : u))
    .optional()
    .nullable();

const CreateGameSchema = z.object({
    title: z.string().trim().min(1, "Title is required").max(200),
    platform: z.string().trim().max(60).optional().nullable(),
    coverUrl: optionalCoverUrlSchema,
    hltbTime: z.number().int().min(1).max(500).optional().nullable(),
    questType: z.enum(["MAIN_QUEST", "SIDE_QUEST"]),
    nominatedById: z.string().min(1, "nominatedById is required"),
});

const UpdateGameSchema = z.object({
    id: z.string().min(1, "ID is required"),
    title: z.string().trim().min(1).max(200).optional(),
    platform: z.string().trim().max(60).optional().nullable(),
    coverUrl: optionalCoverUrlSchema,
    hltbTime: z.number().int().min(1).max(500).optional().nullable(),
    questType: z.enum(["MAIN_QUEST", "SIDE_QUEST"]).optional(),
});

export async function GET(request: Request) {
    try {
        const url = new URL(request.url);
        const id = url.searchParams.get("id");

        if (id) {
            const game = await prisma.game.findUnique({ where: { id } });
            if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });
            return NextResponse.json(game);
        }

        const games = await prisma.game.findMany({ orderBy: { created_at: "desc" } });
        return NextResponse.json(games);
    } catch (error) {
        console.error("GET /api/games error:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json().catch(() => null);
        const parsed = CreateGameSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Invalid game payload" },
                { status: 400 },
            );
        }

        const { title, platform, coverUrl, hltbTime, questType, nominatedById } = parsed.data;

        if (nominatedById !== session.user.id) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const game = await prisma.game.create({
            data: {
                title,
                platform: platform ?? null,
                cover_url: coverUrl ?? null,
                hltb_time: hltbTime ?? null,
                quest_type: questType,
                nominated_by_id: nominatedById,
            },
        });

        return NextResponse.json(game, { status: 201 });
    } catch (error) {
        console.error("POST /api/games error:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}

export async function PUT(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json().catch(() => null);
        const parsed = UpdateGameSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Invalid game update payload" },
                { status: 400 },
            );
        }

        const { id, title, platform, coverUrl, hltbTime, questType } = parsed.data;

        const game = await prisma.game.findUnique({ where: { id } });
        if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });
        if (game.nominated_by_id !== session.user.id) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const [otherProgressCount, otherEntryCount] = await Promise.all([
            prisma.gameProgress.count({
                where: { game_id: id, user_id: { not: session.user.id } },
            }),
            prisma.poolEntry.count({
                where: { game_id: id, user_id: { not: session.user.id } },
            }),
        ]);

        if ((otherProgressCount > 0 || otherEntryCount > 0) && !isGuildMaster(session.user)) {
            return NextResponse.json(
                { error: "Não é possível editar um jogo já utilizado por outros membros/guildas." },
                { status: 403 },
            );
        }

        const data: Prisma.GameUncheckedUpdateInput = {};
        if (title !== undefined) data.title = title;
        if (platform !== undefined) data.platform = platform;
        if (coverUrl !== undefined) data.cover_url = coverUrl;
        if (hltbTime !== undefined) data.hltb_time = hltbTime;
        if (questType !== undefined) data.quest_type = questType;

        const updated = await prisma.game.update({ where: { id }, data });
        return NextResponse.json(updated);
    } catch (error) {
        console.error("PUT /api/games error:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}

export async function DELETE(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json();
        const { id } = body;

        if (!id) return NextResponse.json({ error: "ID is required" }, { status: 400 });

        const game = await prisma.game.findUnique({ where: { id } });
        if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });
        if (game.nominated_by_id !== session.user.id) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        // Apenas desvincula o indicador para preservar as informações do jogo no banco
        await prisma.game.update({
            where: { id },
            data: { nominated_by_id: null }
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("DELETE /api/games error:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
