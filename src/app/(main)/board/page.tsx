import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { isRandomizerPlayer } from "@/lib/randomizer-players";
import { NoticeBoardMuralClient } from "@/components/contracts/NoticeBoardMuralClient";
import { ensureUserContractProgress } from "@/app/lib/notice-board-actions";

import { getActiveGuild } from "@/app/lib/guild-actions";
import { buildProgressQuestTypeWhere } from "@/lib/quest-validation";

export default async function ContractsPage() {
    const session = await auth();
    if (!session?.user?.id) {
        redirect("/");
    }

    const userId = session.user.id;
    const userEmail = session.user.email || "";
    const activeGuild = await getActiveGuild();
    const isFounderPlayer = isRandomizerPlayer(userEmail);
    const isPlayer = isFounderPlayer || (activeGuild?.members.some((m) => m.userId === userId) ?? false);
    const canClearContracts = isFounderPlayer;

    // 1. Buscar se o usuário logado possui uma quest ativa (status === "ACTIVE") na categoria (ex: retomada de quest dropada)
    const [userActiveMainProgress, userActiveSideProgress] = await Promise.all([
        prisma.gameProgress.findFirst({
            where: {
                user_id: userId,
                status: "ACTIVE",
                ...buildProgressQuestTypeWhere("MAIN_QUEST"),
            },
            include: { game: true },
        }),
        prisma.gameProgress.findFirst({
            where: {
                user_id: userId,
                status: "ACTIVE",
                ...buildProgressQuestTypeWhere("SIDE_QUEST"),
            },
            include: { game: true },
        }),
    ]);

    // 2. Buscar os pools mais recentes ativos como fallback se o usuário não tiver quest ativa
    const [latestMainPool, latestSidePool] = await Promise.all([
        !userActiveMainProgress && activeGuild
            ? prisma.pool.findFirst({
                  where: {
                      guild_id: activeGuild.id,
                      type: "MAIN_QUEST",
                      winner_game_id: { not: null },
                  },
                  orderBy: { created_at: "desc" },
                  include: { winner_game: true },
              })
            : null,
        !userActiveSideProgress && activeGuild && activeGuild.questMode !== "ONLY_MAIN"
            ? prisma.pool.findFirst({
                  where: {
                      guild_id: activeGuild.id,
                      type: "SIDE_QUEST",
                      winner_game_id: { not: null },
                  },
                  orderBy: { created_at: "desc" },
                  include: { winner_game: true },
              })
            : null,
    ]);

    const activeMainGame = userActiveMainProgress?.game || latestMainPool?.winner_game || null;
    const activeSideGame = userActiveSideProgress?.game || latestSidePool?.winner_game || null;

    // Função auxiliar para buscar contratos com o progresso do usuário logado
    const fetchContractsForGame = async (gameId: string | undefined) => {
        if (!gameId) return null;
        await ensureUserContractProgress(userId, gameId);
        return prisma.campaignContract.findMany({
            where: { game_id: gameId },
            orderBy: { sequence_order: "asc" },
            include: {
                user_progresses: {
                    where: { user_id: userId },
                },
            },
        });
    };

    const [mainContracts, sideContracts] = await Promise.all([
        fetchContractsForGame(activeMainGame?.id),
        fetchContractsForGame(activeSideGame?.id),
    ]);

    return (
        <NoticeBoardMuralClient
            isPlayer={isPlayer}
            canClearContracts={canClearContracts}
            currentUserId={userId}
            mainGame={activeMainGame}
            sideGame={activeSideGame}
            mainContracts={mainContracts ?? []}
            sideContracts={sideContracts ?? []}
        />
    );
}
