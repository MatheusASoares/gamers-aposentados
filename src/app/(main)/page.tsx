import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { ActiveQuestHero } from "@/components/dashboard/ActiveQuestHero";
import { SideQuestBar } from "@/components/dashboard/SideQuestBar";
import { StatsGrid } from "@/components/dashboard/StatsGrid";
import { RecentActivity, ActivityEvent } from "@/components/dashboard/RecentGames";
import { UserProfileWidget } from "@/components/dashboard/UserProfileWidget";
import { GuildDashboardWidget } from "@/components/dashboard/GuildDashboardWidget";
import { GuildOnboardingBanner } from "@/components/dashboard/GuildOnboardingBanner";
import { Leaderboard, PlayerStats } from "@/components/dashboard/Leaderboard";
import { TrackedDealsAlert } from "@/components/dashboard/TrackedDealsAlert";
import { getPendingSpecialGameProposals } from "@/app/lib/special-game-actions";
import { ActivePauseVotingBanner } from "@/components/game/ActivePauseVotingBanner";
import { ActivePauseVotingToast } from "@/components/game/ActivePauseVotingToast";
import { GuildRadarWidget } from "@/components/dashboard/GuildRadarWidget";

import { getActiveGuild, getGuildStats, getOtherGuildsRadar } from "@/app/lib/guild-actions";
import {
    resolveProgressQuestType,
    buildProgressQuestTypeWhere,
} from "@/lib/quest-validation";

const PUBLIC_USER_SELECT = {
    id: true,
    name: true,
    username: true,
    image: true,
} as const;

export default async function DashboardPage() {
    const session = await auth();

    const userId = session?.user?.id || "";
    const activeGuild = await getActiveGuild();

    interface RawReview {
        id: string;
        rating: number;
        review_text: string | null;
        game_title: string;
        game_cover_url: string | null;
        user_id: string;
        user_name: string | null;
        user_username: string | null;
    }

    // --- Block 1: Independent Data Fetching (Parallel) ---
    const [
        latestMainPool,
        latestSidePool,
        rawRandomReviews,
        recentPools,
        recentReviews,
        recentProgress,
        recentNominations,
        completedProgresses,
        activeUsers,
        pendingProposals,
        guildStats,
        otherGuilds,
    ] = await Promise.all([
        // Active Main Quest (Strictly Guild Isolated)
        activeGuild
            ? prisma.pool.findFirst({
                  where: {
                      guild_id: activeGuild.id,
                      type: "MAIN_QUEST",
                      winner_game_id: { not: null },
                  },
                  orderBy: { created_at: "desc" },
                  include: { winner_game: { include: { nominator: { select: PUBLIC_USER_SELECT } } } },
              })
            : Promise.resolve(null),
        // Active Side Quest (Strictly Guild Isolated)
        activeGuild && activeGuild.questMode !== "ONLY_MAIN"
            ? prisma.pool.findFirst({
                  where: {
                      guild_id: activeGuild.id,
                      type: "SIDE_QUEST",
                      winner_game_id: { not: null },
                  },
                  orderBy: { created_at: "desc" },
                  include: { winner_game: { include: { nominator: { select: PUBLIC_USER_SELECT } } } },
              })
            : Promise.resolve(null),
        // [BY DESIGN]: Random Reviews (ORDER BY RANDOM) seleciona 5 reviews aleatórias de todo o histórico da comunidade.
        // O volume de dados é controlado (< centenas de linhas) com tempo de execução < 1ms, mantendo rotatividade histórica.
        prisma.$queryRaw<RawReview[]>`
            SELECT 
                r.id, 
                r.rating, 
                r.review_text, 
                g.title as "game_title", 
                g.cover_url as "game_cover_url", 
                u.id as "user_id",
                u.name as "user_name", 
                u.username as "user_username" 
            FROM reviews r
            JOIN games g ON r.game_id = g.id
            JOIN users u ON r.user_id = u.id
            ORDER BY RANDOM() LIMIT 5
        `,
        // Recent Pools (Strictly Guild Isolated)
        activeGuild
            ? prisma.pool.findMany({
                  where: {
                      guild_id: activeGuild.id,
                      winner_game_id: { not: null },
                  },
                  orderBy: { created_at: "desc" },
                  take: 5,
                  include: { winner_game: true },
              })
            : Promise.resolve([]),
        // Recent Reviews (Strictly Guild Members)
        activeGuild && activeGuild.members.length > 0
            ? prisma.review.findMany({
                  where: {
                      user_id: { in: activeGuild.members.map((m) => m.userId) },
                  },
                  orderBy: { updated_at: "desc" },
                  take: 5,
                  include: { game: true, user: { select: PUBLIC_USER_SELECT } },
              })
            : Promise.resolve([]),
        // Recent Progress (Strictly Guild Members)
        activeGuild && activeGuild.members.length > 0
            ? prisma.gameProgress.findMany({
                  where: {
                      user_id: { in: activeGuild.members.map((m) => m.userId) },
                      status: { in: ["ACTIVE", "COMPLETED", "DROPPED"] },
                  },
                  orderBy: { updated_at: "desc" },
                  take: 10,
                  include: { game: true, user: { select: PUBLIC_USER_SELECT } },
              })
            : Promise.resolve([]),
        // Recent Nominations (Strictly Guild Members)
        activeGuild && activeGuild.members.length > 0
            ? prisma.game.findMany({
                  where: {
                      nominated_by_id: { in: activeGuild.members.map((m) => m.userId) },
                  },
                  orderBy: { created_at: "desc" },
                  take: 5,
                  include: { nominator: { select: PUBLIC_USER_SELECT } },
              })
            : Promise.resolve([]),
        // Completed progress for medals count (Strictly Guild Members)
        activeGuild && activeGuild.members.length > 0
            ? prisma.gameProgress.findMany({
                  where: {
                      status: "COMPLETED",
                      user_id: { in: activeGuild.members.map((m) => m.userId) },
                  },
                  include: {
                      game: { select: { id: true, quest_type: true } },
                  },
              })
            : Promise.resolve([]),
        // Fetch active players details (Strictly Guild Active Members)
        activeGuild && activeGuild.members.length > 0
            ? prisma.user.findMany({
                  where: {
                      id: {
                          in: activeGuild.members.filter((m) => m.isActive).map((m) => m.userId),
                      },
                  },
                  select: PUBLIC_USER_SELECT,
              })
            : Promise.resolve([]),
        // Fetch pending special game proposals for active pause voting (auth + active guild required)
        userId && activeGuild
            ? getPendingSpecialGameProposals(undefined, activeGuild.id)
            : Promise.resolve([]),
        // Fetch guild statistics if active guild exists
        activeGuild ? getGuildStats(activeGuild.id) : Promise.resolve(null),
        // Fetch multiverse radar of other guilds
        getOtherGuildsRadar(activeGuild?.id),
    ]);

    // --- Block 2: Dependent Data Fetching (Parallel) ---
    // Busca se o usuário logado possui uma quest ativa (status === "ACTIVE") na categoria.
    // Se tiver, prioriza essa quest individual (ex: retomada de quest dropada).
    // Caso contrário, faz fallback para o progresso do jogo do último sorteio da categoria.
    const [userActiveMainProgress, userActiveSideProgress] = await Promise.all([
        userId
            ? prisma.gameProgress.findFirst({
                  where: {
                      user_id: userId,
                      status: "ACTIVE",
                      ...buildProgressQuestTypeWhere("MAIN_QUEST"),
                  },
                  orderBy: { updated_at: "desc" },
                  include: { game: { include: { nominator: { select: PUBLIC_USER_SELECT } } } },
              })
            : null,
        userId
            ? prisma.gameProgress.findFirst({
                  where: {
                      user_id: userId,
                      status: "ACTIVE",
                      ...buildProgressQuestTypeWhere("SIDE_QUEST"),
                  },
                  orderBy: { updated_at: "desc" },
                  include: { game: { include: { nominator: { select: PUBLIC_USER_SELECT } } } },
              })
            : null,
    ]);

    const [fallbackMainProgress, fallbackSideProgress] = await Promise.all([
        !userActiveMainProgress && latestMainPool?.winner_game_id && userId
            ? prisma.gameProgress.findUnique({
                  where: {
                      user_id_game_id: { user_id: userId, game_id: latestMainPool.winner_game_id },
                  },
                  include: { game: { include: { nominator: { select: PUBLIC_USER_SELECT } } } },
              })
            : null,
        !userActiveSideProgress && latestSidePool?.winner_game_id && userId
            ? prisma.gameProgress.findUnique({
                  where: {
                      user_id_game_id: { user_id: userId, game_id: latestSidePool.winner_game_id },
                  },
                  include: { game: { include: { nominator: { select: PUBLIC_USER_SELECT } } } },
              })
            : null,
    ]);

    const mainQuestProgress = userActiveMainProgress || fallbackMainProgress;
    const sideQuestProgress = userActiveSideProgress || fallbackSideProgress;

    // Format raw random reviews for StatsGrid component
    const randomReviewsForStats = rawRandomReviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        review_text: r.review_text,
        game: {
            title: r.game_title,
            cover_url: r.game_cover_url,
        },
        user: {
            id: r.user_id,
            name: r.user_name,
            username: r.user_username,
        },
    }));

    // Build unified sorted event feed
    const rawEvents: ActivityEvent[] = [
        ...recentPools
            .filter((p) => p.winner_game !== null)
            .map((p) => ({
                kind: "RAFFLE" as const,
                date: p.created_at,
                game: {
                    id: p.winner_game!.id,
                    title: p.winner_game!.title,
                    cover_url: p.winner_game!.cover_url,
                    quest_type: p.type,
                    is_special_release: p.winner_game!.is_special_release,
                },
                poolType: p.type,
                is_special: p.is_special,
            })),
        ...recentReviews.map((r) => ({
            kind: "REVIEW" as const,
            date: r.updated_at,
            game: {
                id: r.game.id,
                title: r.game.title,
                cover_url: r.game.cover_url,
                quest_type: r.game.quest_type,
            },
            user: { id: r.user.id, name: r.user.name, username: r.user.username },
            rating: r.rating,
        })),
        ...recentProgress
            .filter((p) => p.status === "COMPLETED")
            .map((p) => ({
                kind: "COMPLETED" as const,
                date: p.updated_at,
                game: {
                    id: p.game.id,
                    title: p.game.title,
                    cover_url: p.game.cover_url,
                    quest_type: resolveProgressQuestType(p),
                },
                user: { id: p.user.id, name: p.user.name, username: p.user.username },
            })),
        ...recentProgress
            .filter((p) => p.status === "ACTIVE")
            .map((p) => ({
                kind: "PROGRESS" as const,
                date: p.updated_at,
                game: {
                    id: p.game.id,
                    title: p.game.title,
                    cover_url: p.game.cover_url,
                    quest_type: resolveProgressQuestType(p),
                },
                user: { id: p.user.id, name: p.user.name, username: p.user.username },
                progress_percentage: p.progress_percentage,
            })),
        ...recentProgress
            .filter((p) => p.status === "DROPPED")
            .map((p) => ({
                kind: "DROPPED" as const,
                date: p.updated_at,
                game: {
                    id: p.game.id,
                    title: p.game.title,
                    cover_url: p.game.cover_url,
                    quest_type: resolveProgressQuestType(p),
                },
                user: { id: p.user.id, name: p.user.name, username: p.user.username },
            })),
        ...recentNominations.map((g) => ({
            kind: "SUGGESTED" as const,
            date: g.created_at,
            game: {
                id: g.id,
                title: g.title,
                cover_url: g.cover_url,
                quest_type: g.quest_type,
            },
            user: g.nominator
                ? { id: g.nominator.id, name: g.nominator.name, username: g.nominator.username }
                : { id: "", name: "Desconhecido", username: "desconhecido" },
        })),
    ]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 4);

    // Build players stats for FilaDoInss leaderboard
    const playersStats: PlayerStats[] = activeUsers.map((user) => {
        const name = user.name || user.username || "Jogador";
        const image = user.image || null;

        const userCompleted = completedProgresses.filter((p) => p.user_id === user.id);
        const goldMedals = userCompleted.filter(
            (p) => resolveProgressQuestType(p) === "MAIN_QUEST",
        ).length;
        const silverMedals = userCompleted.filter(
            (p) => resolveProgressQuestType(p) === "SIDE_QUEST",
        ).length;

        return {
            id: user.id,
            name,
            image,
            goldMedals,
            silverMedals,
        };
    });

    // Fetch logged in user profile with gamification stats and last completed game
    const currentUserProfile = userId
        ? await prisma.user.findUnique({
              where: { id: userId },
              select: {
                  id: true,
                  name: true,
                  image: true,
                  level: true,
                  xp_points: true,
                  equipped_title: true,
                  equipped_frame: true,
                  equipped_banner: true,
                  gameProgress: {
                      where: { status: "COMPLETED" },
                      orderBy: { updated_at: "desc" },
                      include: { game: true },
                  },
              },
          })
        : null;

    const lastCompleted = currentUserProfile?.gameProgress[0]?.game;

    const userWidgetData = currentUserProfile
        ? {
              name: currentUserProfile.name,
              image: currentUserProfile.image,
              level: currentUserProfile.level || 1,
              xpPoints: currentUserProfile.xp_points || 0,
              equippedTitle: currentUserProfile.equipped_title,
              equippedFrame: currentUserProfile.equipped_frame || null,
              equippedBanner: currentUserProfile.equipped_banner || null,
              completedGamesCount: currentUserProfile.gameProgress.length,
              platinumCount: currentUserProfile.gameProgress.filter((p) => p.is_platinum).length,
              lastCompletedGame: lastCompleted
                  ? {
                        title: lastCompleted.title,
                        coverUrl: lastCompleted.cover_url,
                    }
                  : null,
          }
        : null;

    // Compute members for Guild Leaderboard tab (Strictly Guild Members)
    const allDbUsers =
        activeGuild && activeGuild.members.length > 0
            ? await prisma.user.findMany({
                  where: { id: { in: activeGuild.members.map((m) => m.userId) } },
                  include: {
                      gameProgress: {
                          where: { status: "COMPLETED" },
                          include: { game: true },
                      },
                  },
                  orderBy: { xp_points: "desc" },
              })
            : [];

    const allMembersStats = allDbUsers.map((u) => {
        const gold = u.gameProgress.filter(
            (p) => resolveProgressQuestType(p) === "MAIN_QUEST",
        ).length;
        const silver = u.gameProgress.filter(
            (p) => resolveProgressQuestType(p) === "SIDE_QUEST",
        ).length;
        const platinums = u.gameProgress.filter((p) => p.is_platinum).length;
        return {
            id: u.id,
            name: u.name || u.username || "Gamer",
            username: u.username,
            image: u.image,
            level: u.level || 1,
            xp_points: u.xp_points || 0,
            goldMedals: gold,
            silverMedals: silver,
            platinumCount: platinums,
        };
    });

    return (
        <div className="mx-auto w-full max-w-[1920px] space-y-6 px-2 py-3 sm:space-y-8 sm:px-6 sm:py-8 md:px-8 lg:px-12 lg:py-12">
            {/* Active Pause Quorum Voting Banner */}
            <ActivePauseVotingBanner
                proposals={pendingProposals}
                currentUserId={userId}
                currentUserEmail={session?.user?.email || undefined}
            />

            {/* Active Pause Quorum Floating Toast Notification */}
            <ActivePauseVotingToast proposals={pendingProposals} currentUserId={userId} />

            {/* Deals Tracker Subtle All-Time Low Alert */}
            <TrackedDealsAlert />

            {/* Gamification Profile Banner */}
            {userWidgetData && (
                <div className="w-full">
                    <UserProfileWidget user={userWidgetData} />
                </div>
            )}

            {/* Guild Gamification Banner */}
            {activeGuild ? (
                <div className="w-full">
                    <GuildDashboardWidget guild={activeGuild} stats={guildStats} />
                </div>
            ) : (
                <div className="w-full">
                    <GuildOnboardingBanner />
                </div>
            )}

            {/* Row 1: Active Quests */}
            <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
                <ActiveQuestHero
                    activePool={latestMainPool}
                    progress={mainQuestProgress}
                    userName={session?.user?.name ?? "Comandante"}
                />
                <SideQuestBar activePool={latestSidePool} progress={sideQuestProgress} />
            </div>

            {/* Multiverse: Guild Radar */}
            <GuildRadarWidget guilds={otherGuilds} />

            {/* Row 3: Stats Cards Grid */}
            <StatsGrid reviews={randomReviewsForStats} />

            {/* Row 4: Recent Activity & Fila do INSS */}
            <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
                <RecentActivity events={rawEvents} />
                <Leaderboard players={playersStats} allMembers={allMembersStats} />
            </div>
        </div>
    );
}
