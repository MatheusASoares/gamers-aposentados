import { QuestType } from "@prisma/client";
import { prisma } from "./prisma";
import { resolveProgressQuestType } from "./quest-validation";

export interface ActiveQuestDTO {
    gameId: string;
    title: string;
    coverUrl: string | null;
    artworkUrl: string | null;
    questType: QuestType;
    progressPercentage: number;
    hltbTime: number | null;
    status: string;
}

export interface PersonalQuestHistoryItem {
    id: string;
    gameId: string;
    title: string;
    coverUrl: string | null;
    artworkUrl: string | null;
    questType: "MAIN_QUEST" | "SIDE_QUEST";
    status: string; // COMPLETED, DROPPED, ACTIVE
    progress_percentage: number;
    hltbTime: number | null;
    isPlatinum: boolean;
    startDate: Date | null;
    endDate: Date | null;
    reviewRating?: number | null;
}

/**
 * Busca as quests ativas (Main e Side) de um usuário específico.
 * Helper puro de servidor (não é Server Action) para reuso em ações autenticadas e testes.
 */
export async function getUserPersonalActiveQuestsCore(userId: string): Promise<{
    activeMain: ActiveQuestDTO | null;
    activeSide: ActiveQuestDTO | null;
}> {
    if (!userId) return { activeMain: null, activeSide: null };

    try {
        const activeProgresses = await prisma.gameProgress.findMany({
            where: {
                user_id: userId,
                status: "ACTIVE",
            },
            orderBy: {
                updated_at: "desc",
            },
            include: {
                game: true,
            },
        });

        const mainProgress = activeProgresses.find(
            (p) => resolveProgressQuestType(p) === "MAIN_QUEST",
        );
        const sideProgress = activeProgresses.find(
            (p) => resolveProgressQuestType(p) === "SIDE_QUEST",
        );

        return {
            activeMain: mainProgress
                ? {
                      gameId: mainProgress.game.id,
                      title: mainProgress.game.title,
                      coverUrl: mainProgress.game.cover_url,
                      artworkUrl: mainProgress.game.artwork_url,
                      questType: "MAIN_QUEST",
                      progressPercentage: mainProgress.progress_percentage,
                      hltbTime: mainProgress.game.hltb_time,
                      status: mainProgress.status,
                  }
                : null,
            activeSide: sideProgress
                ? {
                      gameId: sideProgress.game.id,
                      title: sideProgress.game.title,
                      coverUrl: sideProgress.game.cover_url,
                      artworkUrl: sideProgress.game.artwork_url,
                      questType: "SIDE_QUEST",
                      progressPercentage: sideProgress.progress_percentage,
                      hltbTime: sideProgress.game.hltb_time,
                      status: sideProgress.status,
                  }
                : null,
        };
    } catch (error) {
        console.error("Erro ao buscar quests ativas do usuário:", error);
        return { activeMain: null, activeSide: null };
    }
}

/**
 * Busca o histórico pessoal de quests (COMPLETED, DROPPED, ACTIVE) de um usuário.
 * Helper puro de servidor (não é Server Action) para reuso em ações e testes.
 */
export async function getUserPersonalQuestHistoryCore(
    userId: string,
): Promise<PersonalQuestHistoryItem[]> {
    if (!userId) return [];
    try {
        const progresses = await prisma.gameProgress.findMany({
            where: {
                user_id: userId,
                status: { in: ["COMPLETED", "DROPPED", "ACTIVE"] },
            },
            include: {
                game: {
                    include: {
                        reviews: {
                            where: { user_id: userId },
                        },
                    },
                },
            },
            orderBy: { updated_at: "desc" },
        });

        return progresses.map((p) => ({
            id: p.id,
            gameId: p.game_id,
            title: p.game.title,
            coverUrl: p.game.cover_url,
            artworkUrl: p.game.artwork_url,
            questType: resolveProgressQuestType(p),
            status: p.status,
            progress_percentage: p.progress_percentage,
            hltbTime: p.game.hltb_time,
            isPlatinum: p.is_platinum,
            startDate: p.start_date,
            endDate: p.end_date,
            reviewRating: p.game.reviews[0]?.rating || null,
        }));
    } catch (error) {
        console.error("Error fetching personal quest history:", error);
        return [];
    }
}
