import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { isGuildMaster } from "@/lib/permissions";
import { NoticeBoardMuralClient } from "@/components/contracts/NoticeBoardMuralClient";
import { ensureUserContractProgress } from "@/services/notice-board-progression";

import { getActiveGuild } from "@/app/lib/guild-actions";
import { buildProgressQuestTypeWhere } from "@/lib/quest-validation";

export default async function ContractsPage() {
    const session = await auth();
    if (!session?.user?.id) {
        redirect("/");
    }

    const userId = session.user.id;
    const [currentUser, activeGuild, userActiveMainProgress, userActiveSideProgress] =
        await Promise.all([
            prisma.user.findUnique({
                where: { id: userId },
                select: { id: true, role: true },
            }),
            getActiveGuild(),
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

    const isGlobalGuildMaster = isGuildMaster(currentUser);
    const isActiveGuildMember = activeGuild?.members.some((m) => m.userId === userId) ?? false;
    const isPlayer =
        isGlobalGuildMaster ||
        isActiveGuildMember ||
        Boolean(userActiveMainProgress || userActiveSideProgress);
    const canClearContracts = isGlobalGuildMaster || activeGuild?.myRole === "LEADER";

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
    const showSideQuest =
        activeGuild?.questMode !== "ONLY_MAIN" || Boolean(activeSideGame);

    // Sincroniza e busca contratos em uma única leitura (sem query duplicada no SSR)
    const fetchContractsForGame = async (gameId: string | undefined) => {
        if (!gameId) return [];
        return ensureUserContractProgress(userId, gameId);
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
            mainContracts={mainContracts}
            sideContracts={sideContracts}
            showSideQuest={showSideQuest}
        />
    );
}
