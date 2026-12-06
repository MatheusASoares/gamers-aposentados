"use server";

import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { getActiveGuild } from "@/app/lib/guild-actions";
import { GUILD_REWARDS_CATALOG, isGuildRewardUnlocked } from "@/lib/constants/guild-rewards";
import { recalculateAllGuildsXPAndLevelCore } from "@/lib/guild-gamification-sync";
import { isRandomizerPlayer } from "@/lib/randomizer-players";

/**
 * Backfill script helper to recalculate XP & Levels for all guilds.
 * Protected: Requires active session from an authorized administrator.
 */
export async function runBackfillGuildXP(): Promise<{ success: boolean; count?: number; error?: string }> {
  const session = await auth();
  if (!session?.user?.id || !isRandomizerPlayer(session.user.email)) {
    return { success: false, error: "Unauthorized: Apenas administradores podem executar o backfill de guildas." };
  }

  try {
    const { count } = await recalculateAllGuildsXPAndLevelCore();
    try {
      revalidatePath("/guild");
      revalidatePath("/");
    } catch {
      // Ignored outside Next.js request context
    }
    return { success: true, count };
  } catch (error) {
    console.error("[runBackfillGuildXP] Error:", error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Action para Líderes equiparem Brasão, Banner ou Título desbloqueados na Sede da Guilda.
 */
export async function equipGuildCosmeticsAction({
  banner,
  emblem,
  title,
  mascot,
}: {
  banner?: string | null;
  emblem?: string | null;
  title?: string | null;
  mascot?: string | null;
}): Promise<{ success: boolean; error?: string }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { success: false, error: "Usuário não autenticado" };
  }

  try {
    const activeGuild = await getActiveGuild();
    if (!activeGuild) {
      return { success: false, error: "Nenhuma guilda ativa selecionada" };
    }

    const currentMember = activeGuild.members.find((m) => m.userId === userId);
    if (!currentMember || currentMember.role !== "LEADER") {
      return { success: false, error: "Apenas Líderes podem customizar a sede da guilda." };
    }

    const updateData: {
      equipped_banner?: string | null;
      equipped_emblem?: string | null;
      equipped_title?: string | null;
      equipped_mascot?: string | null;
    } = {};

    if (banner !== undefined) {
      if (banner !== null) {
        const reward = GUILD_REWARDS_CATALOG.find((r) => r.type === "BANNER" && (r.name === banner || r.assetUrl === banner));
        if (!reward) {
          return { success: false, error: "Banner inválido." };
        }
        if (!isGuildRewardUnlocked(reward.level, activeGuild.level)) {
          return { success: false, error: `Banner bloqueado. Requer Nível ${reward.level} de guilda.` };
        }
      }
      updateData.equipped_banner = banner;
    }

    if (emblem !== undefined) {
      if (emblem !== null) {
        const reward = GUILD_REWARDS_CATALOG.find((r) => r.type === "EMBLEM" && r.name === emblem);
        if (!reward) {
          return { success: false, error: "Brasão inválido." };
        }
        if (!isGuildRewardUnlocked(reward.level, activeGuild.level)) {
          return { success: false, error: `Brasão bloqueado. Requer Nível ${reward.level} de guilda.` };
        }
      }
      updateData.equipped_emblem = emblem;
    }

    if (title !== undefined) {
      if (title !== null && title !== "Guilda Recruta") {
        const reward = GUILD_REWARDS_CATALOG.find((r) => r.type === "TITLE" && r.name === title);
        if (!reward) {
          return { success: false, error: "Título inválido." };
        }
        if (!isGuildRewardUnlocked(reward.level, activeGuild.level)) {
          return { success: false, error: `Título bloqueado. Requer Nível ${reward.level} de guilda.` };
        }
      }
      updateData.equipped_title = title;
    }

    if (mascot !== undefined) {
      if (mascot !== null) {
        const reward = GUILD_REWARDS_CATALOG.find((r) => r.type === "MASCOT" && (r.name === mascot || r.assetUrl === mascot || r.id === mascot));
        if (!reward) {
          return { success: false, error: "Mascote inválido." };
        }
        if (!isGuildRewardUnlocked(reward.level, activeGuild.level)) {
          return { success: false, error: `Mascote bloqueado. Requer Nível ${reward.level} de guilda.` };
        }
      }
      updateData.equipped_mascot = mascot;
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.guild.update({
        where: { id: activeGuild.id },
        data: updateData,
      });
    }

    revalidatePath("/guild", "page");
    revalidatePath("/guild", "layout");
    revalidatePath("/(main)/guild", "page");
    revalidatePath("/(main)/guild", "layout");
    revalidatePath("/guild");
    revalidatePath("/");

    return { success: true };
  } catch (error) {
    console.error("[equipGuildCosmeticsAction] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erro ao equipar cosméticos da guilda",
    };
  }
}
