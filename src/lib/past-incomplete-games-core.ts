import { prisma } from "./prisma";

export interface PastIncompleteGameItem {
    id: string;
    title: string;
    cover_url: string | null;
    igdb_id: string | null;
}

/**
 * Busca jogos incompletos (DROPPED ou SUGGESTED) específicos dos membros de uma guilda
 * que ainda não tenham sido completados por nenhum membro dela.
 * Helper puro de servidor (sem @/auth) para reuso em Server Actions e testes de integração.
 */
export async function getPastIncompleteGamesCore(guildId?: string): Promise<{
    success: boolean;
    games?: PastIncompleteGameItem[];
    error?: string;
}> {
    if (!guildId) {
        return { success: true, games: [] };
    }

    const members = await prisma.guildMember.findMany({
        where: { guild_id: guildId },
        select: { user_id: true },
    });
    const memberUserIds = members.map((m) => m.user_id);

    if (memberUserIds.length === 0) {
        return { success: true, games: [] };
    }

    const games = await prisma.game.findMany({
        where: {
            progress: {
                some: {
                    user_id: { in: memberUserIds },
                    status: { in: ["DROPPED", "SUGGESTED"] },
                },
                none: {
                    user_id: { in: memberUserIds },
                    status: "COMPLETED",
                },
            },
        },
        select: {
            id: true,
            title: true,
            cover_url: true,
            igdb_id: true,
        },
        orderBy: {
            title: "asc",
        },
    });

    return { success: true, games };
}
