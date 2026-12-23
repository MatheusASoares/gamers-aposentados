"use server";

import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { getActiveGuild } from "@/app/lib/guild-actions";
import { recalculateAllGuildsXPAndLevelCore } from "@/lib/guild-gamification-sync";
import {
  executeBackfillGuildXP,
  executeEquipGuildCosmetics,
  type EquipGuildCosmeticsInput,
} from "@/lib/guild-gamification-auth";

/**
 * Backfill script helper to recalculate XP & Levels for all guilds.
 * Protected: Requires active session with database-backed GUILD_MASTER role.
 */
export async function runBackfillGuildXP(): Promise<{ success: boolean; count?: number; error?: string }> {
  return executeBackfillGuildXP({
    getSession: () => auth(),
    findUserRole: (userId) =>
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, role: true },
      }),
    recalculateAllGuilds: () => recalculateAllGuildsXPAndLevelCore(),
    revalidatePaths: () => {
      revalidatePath("/guild");
      revalidatePath("/");
    },
  });
}

/**
 * Action para Líderes equiparem Brasão, Banner, Título ou Mascote desbloqueados na Sede da Guilda.
 */
export async function equipGuildCosmeticsAction(
  input: EquipGuildCosmeticsInput
): Promise<{ success: boolean; error?: string }> {
  return executeEquipGuildCosmetics(input, {
    getSession: () => auth(),
    getFallbackActiveGuildId: async () => (await getActiveGuild())?.id ?? null,
    findGuildMembership: (guildId, userId) =>
      prisma.guildMember.findUnique({
        where: {
          guild_id_user_id: {
            guild_id: guildId,
            user_id: userId,
          },
        },
        select: {
          role: true,
          guild: {
            select: {
              id: true,
              level: true,
            },
          },
        },
      }),
    updateGuildCosmetics: async (guildId, data) => {
      await prisma.guild.update({
        where: { id: guildId },
        data,
      });
    },
    revalidatePaths: () => {
      revalidatePath("/guild");
      revalidatePath("/");
    },
  });
}
