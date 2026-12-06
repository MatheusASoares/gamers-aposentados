import { prisma } from "./prisma";
import { computeGuildGamificationData } from "./guild-gamification-utils";

export interface GuildXPRecalcResult {
  success: boolean;
  xpPoints: number;
  level: number;
  breakdown?: {
    gamesXP: number;
    coopSynergyXP: number;
    reviewsXP: number;
    contractsXP: number;
    coopGamesCount: number;
  };
  error?: string;
}

/**
 * Recalcula e persiste no banco o XP total e nível de uma guilda com base nas conquistas coletivas dos membros.
 */
export async function recalculateGuildXPAndLevelCore(
  guildId: string
): Promise<GuildXPRecalcResult> {
  try {
    const guild = await prisma.guild.findUnique({
      where: { id: guildId },
      include: {
        members: {
          include: {
            user: {
              include: {
                gameProgress: {
                  where: { status: "COMPLETED" },
                  include: { game: true },
                },
                reviews: true,
                contractProgresses: {
                  where: { status: "COMPLETED" },
                },
              },
            },
          },
        },
      },
    });

    if (!guild) {
      return { success: false, xpPoints: 0, level: 1, error: "Guilda não encontrada" };
    }

    const { totalGuildXP, newLevel, breakdown } = computeGuildGamificationData(guild);

    await prisma.guild.update({
      where: { id: guildId },
      data: {
        xp_points: totalGuildXP,
        level: newLevel,
      },
    });

    return {
      success: true,
      xpPoints: totalGuildXP,
      level: newLevel,
      breakdown,
    };
  } catch (error) {
    console.error("[recalculateGuildXPAndLevelCore] Error:", error);
    return {
      success: false,
      xpPoints: 0,
      level: 1,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Recalcula XP total e nível de TODAS as guildas vinculadas aos usuários informados.
 */
export async function recalculateGuildsXPForUsersCore(
  userIds: string[]
): Promise<{ guildIds: string[]; updatedCount: number }> {
  const uniqueUserIds = Array.from(new Set(userIds.filter((id) => Boolean(id))));
  if (uniqueUserIds.length === 0) {
    return { guildIds: [], updatedCount: 0 };
  }

  const memberships = await prisma.guildMember.findMany({
    where: { user_id: { in: uniqueUserIds } },
    select: { guild_id: true },
    distinct: ["guild_id"],
  });

  const guildIds = memberships.map((m) => m.guild_id);
  let updatedCount = 0;

  for (const guildId of guildIds) {
    try {
      const res = await recalculateGuildXPAndLevelCore(guildId);
      if (res.success) {
        updatedCount++;
      }
    } catch (error) {
      console.error(`[recalculateGuildsXPForUsersCore] Falha ao recalcular guilda ${guildId}:`, error);
    }
  }

  return { guildIds, updatedCount };
}

/**
 * Recalcula XP total e nível de TODAS as guildas em que o usuário é membro.
 */
export async function recalculateUserGuildsXPAndLevelCore(
  userId: string
): Promise<{ guildIds: string[]; updatedCount: number }> {
  return recalculateGuildsXPForUsersCore([userId]);
}

/**
 * Recalcula e atualiza XP total e nível de TODAS as guildas em lote (uso interno / CLI / admin backfill).
 */
export async function recalculateAllGuildsXPAndLevelCore(
  chunkSize = 50
): Promise<{ count: number }> {
  const guilds = await prisma.guild.findMany({
    include: {
      members: {
        include: {
          user: {
            include: {
              gameProgress: {
                where: { status: "COMPLETED" },
                include: { game: true },
              },
              reviews: true,
              contractProgresses: {
                where: { status: "COMPLETED" },
              },
            },
          },
        },
      },
    },
  });

  if (guilds.length === 0) {
    return { count: 0 };
  }

  const updates = guilds.map((guild) => {
    const { totalGuildXP, newLevel } = computeGuildGamificationData(guild);
    return {
      id: guild.id,
      xp_points: totalGuildXP,
      level: newLevel,
    };
  });

  for (let i = 0; i < updates.length; i += chunkSize) {
    const chunk = updates.slice(i, i + chunkSize);
    await prisma.$transaction(
      chunk.map((item) =>
        prisma.guild.update({
          where: { id: item.id },
          data: {
            xp_points: item.xp_points,
            level: item.level,
          },
        })
      )
    );
  }

  return { count: updates.length };
}
