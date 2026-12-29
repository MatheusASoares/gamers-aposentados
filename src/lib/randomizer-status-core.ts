import { prisma } from "./prisma";

export interface RandomizerStatusResult {
    locked: boolean;
    message?: string;
}

/**
 * Verifica se o sorteador da guilda está travado (algum membro ativo ainda tem o jogo atual como ACTIVE).
 * Helper puro de servidor (sem @/auth) para reuso em Server Actions e testes de integração.
 */
export async function getRandomizerStatusCore(
    questType: "MAIN_QUEST" | "SIDE_QUEST",
    guildId?: string,
): Promise<RandomizerStatusResult> {
    if (!guildId) {
        return { locked: false };
    }

    const guildObj = await prisma.guild.findUnique({
        where: { id: guildId },
        select: { slug: true },
    });
    const isFounderGuild = Boolean(
        guildObj?.slug && ["fundadores", "aposentados"].includes(guildObj.slug),
    );

    const lastPool = await prisma.pool.findFirst({
        where: {
            ...(isFounderGuild
                ? { OR: [{ guild_id: guildId }, { guild_id: null }] }
                : { guild_id: guildId }),
            type: questType,
            winner_game_id: { not: null },
        },
        orderBy: { created_at: "desc" },
    });

    if (!lastPool || !lastPool.winner_game_id) {
        return { locked: false };
    }

    const activeMembers = await prisma.guildMember.findMany({
        where: { guild_id: guildId, is_active: true },
        select: { user_id: true },
    });
    const activeUserIds = activeMembers.map((m) => m.user_id);

    if (activeUserIds.length === 0) {
        return { locked: false };
    }

    const activeProgresses = await prisma.gameProgress.findMany({
        where: {
            game_id: lastPool.winner_game_id,
            status: "ACTIVE",
            user_id: { in: activeUserIds },
        },
        select: {
            user: { select: { name: true, username: true } },
        },
    });

    if (activeProgresses.length > 0) {
        const usersPending = activeProgresses
            .map((p) => p.user.name || p.user.username || "Alguém")
            .join(" e ");

        return {
            locked: true,
            message: `O jogo atual da quest ainda está aberto para: ${usersPending}. Eles precisam Drop ou Completar antes de um novo sorteio.`,
        };
    }

    return { locked: false };
}
