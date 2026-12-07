import { prisma } from "./prisma";
import { parseOptionalSteamAppId } from "./steam-app-id";
import { z } from "zod";

export const SyncItemSchema = z.object({
    id: z.union([z.string(), z.number()]).transform((val) => String(val)),
    title: z.string().min(1, "Título é obrigatório").max(255),
    slug: z.string().optional().nullable(),
    steamAppId: z
        .union([z.string(), z.number()])
        .optional()
        .nullable()
        .refine((val) => parseOptionalSteamAppId(val).valid, {
            message: "steamAppId inválido: deve ser um número inteiro positivo",
        }),
    coverImage: z.string().optional().nullable(),
});

export const BatchSyncSchema = z
    .array(SyncItemSchema)
    .max(100, "Limite máximo de 100 itens por lote");

function buildUniqueDealRecords(userId: string, items: z.infer<typeof BatchSyncSchema>) {
    const uniqueMap = new Map<
        string,
        {
            user_id: string;
            deal_id: string;
            title: string;
            slug: string;
            steam_app_id: number | null;
            cover_image: string | null;
        }
    >();

    for (const item of items) {
        const cleanDealId = item.id;
        if (!uniqueMap.has(cleanDealId)) {
            const parsedAppId = parseOptionalSteamAppId(item.steamAppId);
            uniqueMap.set(cleanDealId, {
                user_id: userId,
                deal_id: cleanDealId,
                title: item.title,
                slug: item.slug || item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                steam_app_id: parsedAppId.valid ? parsedAppId.value : null,
                cover_image: item.coverImage || null,
            });
        }
    }

    return Array.from(uniqueMap.values());
}

export async function processFavoritesSync(userId: string | undefined | null, syncItems: unknown) {
    if (!userId) {
        return {
            status: 401,
            body: { error: "Você precisa estar autenticado para favoritar", isAuthenticated: false },
        };
    }

    const parseResult = BatchSyncSchema.safeParse(syncItems);
    if (!parseResult.success) {
        return {
            status: 400,
            body: { error: "Payload inválido para syncItems", details: parseResult.error.flatten() },
        };
    }

    const items = parseResult.data;
    if (items.length > 0) {
        await prisma.userTrackedDeal.createMany({
            data: buildUniqueDealRecords(userId, items),
            skipDuplicates: true,
        });
    }

    const allUserDeals = await prisma.userTrackedDeal.findMany({
        where: { user_id: userId },
        orderBy: { created_at: "desc" },
    });

    return {
        status: 200,
        body: {
            success: true,
            syncedCount: allUserDeals.length,
            items: allUserDeals,
        },
    };
}

export async function processOwnedSync(userId: string | undefined | null, syncItems: unknown) {
    if (!userId) {
        return {
            status: 401,
            body: {
                error: "Você precisa estar autenticado para marcar como possuído",
                isAuthenticated: false,
            },
        };
    }

    const parseResult = BatchSyncSchema.safeParse(syncItems);
    if (!parseResult.success) {
        return {
            status: 400,
            body: { error: "Payload inválido para syncItems", details: parseResult.error.flatten() },
        };
    }

    const items = parseResult.data;
    if (items.length > 0) {
        await prisma.userOwnedDeal.createMany({
            data: buildUniqueDealRecords(userId, items),
            skipDuplicates: true,
        });
    }

    const allUserOwned = await prisma.userOwnedDeal.findMany({
        where: { user_id: userId },
        orderBy: { created_at: "desc" },
    });

    return {
        status: 200,
        body: {
            success: true,
            syncedCount: allUserOwned.length,
            items: allUserOwned.map((t) => ({
                id: t.deal_id,
                title: t.title,
                slug: t.slug,
                steamAppId: t.steam_app_id,
                coverImage: t.cover_image,
                addedAt: t.created_at.toISOString(),
            })),
        },
    };
}
