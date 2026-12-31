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
import { calculateLevelFromXP } from "@/app/lib/xp-engine";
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

const QUEST_GAME_SELECT = {
    id: true,
    title: true,
    cover_url: true,
    hltb_time: true,
    is_special_release: true,
    nominator: { select: PUBLIC_USER_SELECT },
} as const;

const ACTIVITY_GAME_SELECT = {
    id: true,
    title: true,
    cover_url: true,
    quest_type: true,
} as const;

export default async function DashboardPage() {
    const session = await auth();

    const userId = session?.user?.id || "";
    const activeGuild = await getActiveGuild();
    const isOnlyMainMode = activeGuild?.questMode === "ONLY_MAIN";
    const guildMemberIds = activeGuild ? activeGuild.members.map((m) => m.userId) : [];
    const activeMemberIdSet = new Set(
        activeGuild ? activeGuild.members.filter((m) => m.isActive).map((m) => m.userId) : [],
    );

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
        guildMembersWithCompleted,
        pendingProposals,
        guildStats,
        otherGuilds,
        userActiveMainProgress,
        userActiveSideProgress,
        currentUserProfile,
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
                  select: {
                      winner_game_id: true,
                      is_special: true,
                      winner_game: { select: QUEST_GAME_SELECT },
                  },
              })
            : Promise.resolve(null),
        // Active Side Quest (Strictly Guild Isolated)
        activeGuild && !isOnlyMainMode
            ? prisma.pool.findFirst({
                  where: {
                      guild_id: activeGuild.id,
                      type: "SIDE_QUEST",
                      winner_game_id: { not: null },
                  },
                  orderBy: { created_at: "desc" },
                  select: {
                      winner_game_id: true,
                      is_special: true,
                      winner_game: { select: QUEST_GAME_SELECT },
                  },
              })
            : Promise.resolve(null),
        // [BY DESIGN]: Amostra pública global (aprovada na revisão da Fase 01).
        // Reviews permanecem visíveis entre guildas para opiniões diversas sobre jogos concluídos,
        // expondo apenas campos públicos mínimos. ORDER BY RANDOM() LIMIT 5 preservado (< centenas de linhas).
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
                  select: {
                      created_at: true,
                      type: true,
                      is_special: true,
                      winner_game: {
                          select: {
                              id: true,
                              title: true,
                              cover_url: true,
                              is_special_release: true,
                          },
                      },
                  },
              })
            : Promise.resolve([]),
        // Recent Reviews (Strictly Guild Members)
        guildMemberIds.length > 0
            ? prisma.review.findMany({
                  where: {
                      user_id: { in: guildMemberIds },
                  },
                  orderBy: { updated_at: "desc" },
                  take: 5,
                  select: {
                      updated_at: true,
                      rating: true,
                      game: { select: ACTIVITY_GAME_SELECT },
                      user: { select: PUBLIC_USER_SELECT },
                  },
              })
            : Promise.resolve([]),
        // Recent Progress (Strictly Guild Members)
        guildMemberIds.length > 0
            ? prisma.gameProgress.findMany({
                  where: {
                      user_id: { in: guildMemberIds },
                      status: { in: ["ACTIVE", "COMPLETED", "DROPPED"] },
                  },
                  orderBy: { updated_at: "desc" },
                  take: 10,
                  select: {
                      status: true,
                      updated_at: true,
                      progress_percentage: true,
                      quest_type: true,
                      game: { select: ACTIVITY_GAME_SELECT },
                      user: { select: PUBLIC_USER_SELECT },
                  },
              })
            : Promise.resolve([]),
        // Recent Nominations (Strictly Guild Members)
        guildMemberIds.length > 0
            ? prisma.game.findMany({
                  where: {
                      nominated_by_id: { in: guildMemberIds },
                  },
                  orderBy: { created_at: "desc" },
                  take: 5,
                  select: {
                      id: true,
                      title: true,
                      cover_url: true,
                      quest_type: true,
                      created_at: true,
                      nominator: { select: PUBLIC_USER_SELECT },
                  },
              })
            : Promise.resolve([]),
        // Guild Members + Completed GameProgress (Consolidated single query for active & all-members leaderboards)
        guildMemberIds.length > 0
            ? prisma.user.findMany({
                  where: { id: { in: guildMemberIds } },
                  select: {
                      id: true,
                      name: true,
                      username: true,
                      image: true,
                      xp_points: true,
                      gameProgress: {
                          where: { status: "COMPLETED" },
                          select: {
                              quest_type: true,
                              is_platinum: true,
                              game: { select: { id: true, quest_type: true } },
                          },
                      },
                  },
                  orderBy: { xp_points: "desc" },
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
        // User's active main quest (independent of pool query)
        userId
            ? prisma.gameProgress.findFirst({
                  where: {
                      user_id: userId,
                      status: "ACTIVE",
                      ...buildProgressQuestTypeWhere("MAIN_QUEST"),
                  },
                  orderBy: { updated_at: "desc" },
                  select: {
                      game_id: true,
                      status: true,
                      progress_percentage: true,
                      game: { select: QUEST_GAME_SELECT },
                  },
              })
            : Promise.resolve(null),
        // User's active side quest (skipped in ONLY_MAIN guild mode)
        userId && !isOnlyMainMode
            ? prisma.gameProgress.findFirst({
                  where: {
                      user_id: userId,
                      status: "ACTIVE",
                      ...buildProgressQuestTypeWhere("SIDE_QUEST"),
                  },
                  orderBy: { updated_at: "desc" },
                  select: {
                      game_id: true,
                      status: true,
                      progress_percentage: true,
                      game: { select: QUEST_GAME_SELECT },
                  },
              })
            : Promise.resolve(null),
        // Logged-in user profile widget data
        userId
            ? prisma.user.findUnique({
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
                          select: {
                              is_platinum: true,
                              game: {
                                  select: {
                                      title: true,
                                      cover_url: true,
                                  },
                              },
                          },
                      },
                  },
              })
            : Promise.resolve(null),
    ]);

    // --- Block 2: Dependent Guild Pool Progress Alignment (Parallel) ---
    // Quando a guilda ativa possui um sorteio vigente, prioriza o progresso do usuário nesse jogo
    // (evitando que uma quest ACTIVE de outra guilda sobreponha o sorteio da guilda selecionada).
    const mainPoolWinnerId = latestMainPool?.winner_game_id ?? null;
    const sidePoolWinnerId = !isOnlyMainMode ? (latestSidePool?.winner_game_id ?? null) : null;

    const hasMatchingMainProgress =
        Boolean(mainPoolWinnerId) && userActiveMainProgress?.game_id === mainPoolWinnerId;
    const hasMatchingSideProgress =
        Boolean(sidePoolWinnerId) && userActiveSideProgress?.game_id === sidePoolWinnerId;

    const [guildMainPoolProgress, guildSidePoolProgress] = await Promise.all([
        userId && mainPoolWinnerId && !hasMatchingMainProgress
            ? prisma.gameProgress.findUnique({
                  where: {
                      user_id_game_id: { user_id: userId, game_id: mainPoolWinnerId },
                  },
                  select: {
                      game_id: true,
                      status: true,
                      progress_percentage: true,
                      game: { select: QUEST_GAME_SELECT },
                  },
              })
            : Promise.resolve(null),
        userId && sidePoolWinnerId && !hasMatchingSideProgress
            ? prisma.gameProgress.findUnique({
                  where: {
                      user_id_game_id: { user_id: userId, game_id: sidePoolWinnerId },
                  },
                  select: {
                      game_id: true,
                      status: true,
                      progress_percentage: true,
                      game: { select: QUEST_GAME_SELECT },
                  },
              })
            : Promise.resolve(null),
    ]);

    const mainQuestProgress = mainPoolWinnerId
        ? hasMatchingMainProgress
            ? userActiveMainProgress
            : guildMainPoolProgress
        : userActiveMainProgress;

    const sideQuestProgress = isOnlyMainMode
        ? null
        : sidePoolWinnerId
          ? hasMatchingSideProgress
              ? userActiveSideProgress
              : guildSidePoolProgress
          : userActiveSideProgress;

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

    // Build players stats (active members) and full guild leaderboard from the single consolidated query
    const playersStats: PlayerStats[] = guildMembersWithCompleted
        .filter((user) => activeMemberIdSet.has(user.id))
        .map((user) => {
            const goldMedals = user.gameProgress.filter(
                (p) => resolveProgressQuestType(p) === "MAIN_QUEST",
            ).length;
            const silverMedals = user.gameProgress.filter(
                (p) => resolveProgressQuestType(p) === "SIDE_QUEST",
            ).length;

            return {
                id: user.id,
                name: user.name || user.username || "Jogador",
                image: user.image || null,
                goldMedals,
                silverMedals,
            };
        });

    const lastCompleted = currentUserProfile?.gameProgress[0]?.game;

    const userWidgetData = currentUserProfile
        ? {
              name: currentUserProfile.name,
              image: currentUserProfile.image,
              level: calculateLevelFromXP(currentUserProfile.xp_points || 0).level,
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

    const allMembersStats = guildMembersWithCompleted.map((u) => {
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
            level: calculateLevelFromXP(u.xp_points || 0).level,
            xp_points: u.xp_points || 0,
            goldMedals: gold,
            silverMedals: silver,
            platinumCount: platinums,
        };
    });

    return (
        <div className="mx-auto w-full max-w-[1920px] space-y-6 px-2 py-3 sm:space-y-8 sm:px-6 sm:py-8 md:px-8 lg:px-12 lg:py-12">
            <h1 className="sr-only">Central da Guilda — Gamers Aposentados</h1>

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
            <div
                className={
                    isOnlyMainMode
                        ? "grid grid-cols-1 gap-8"
                        : "grid grid-cols-1 gap-8 xl:grid-cols-2"
                }
            >
                <ActiveQuestHero
                    activePool={latestMainPool}
                    progress={mainQuestProgress}
                />
                {!isOnlyMainMode && (
                    <SideQuestBar activePool={latestSidePool} progress={sideQuestProgress} />
                )}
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
