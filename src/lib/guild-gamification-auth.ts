import { isGuildMaster } from "./permissions";
import {
    isGuildRewardUnlocked,
    resolveGuildCosmetic,
    type GuildRewardItem,
    type GuildRewardType,
} from "./constants/guild-rewards";

export interface GuildGamificationSessionLike {
    user?: {
        id?: string | null;
        role?: string | null;
        email?: string | null;
    } | null;
}

export interface BackfillUserRoleRow {
    id: string;
    role: string | null;
}

export interface GuildMembershipTarget {
    role: string;
    guild: {
        id: string;
        level: number;
    };
}

export interface EquipGuildCosmeticsInput {
    guildId?: string;
    banner?: string | null;
    emblem?: string | null;
    title?: string | null;
    mascot?: string | null;
}

export interface EquipGuildCosmeticsUpdateData {
    equipped_banner?: string | null;
    equipped_emblem?: string | null;
    equipped_title?: string | null;
    equipped_mascot?: string | null;
}

export interface BackfillGuildXPResult {
    success: boolean;
    count?: number;
    error?: string;
}

export interface EquipGuildCosmeticsResult {
    success: boolean;
    error?: string;
}

const BACKFILL_UNAUTHORIZED_ERROR =
    "Unauthorized: Apenas administradores podem executar o backfill de guildas.";
const BACKFILL_INTERNAL_ERROR = "Erro interno ao recalcular XP das guildas.";
const EQUIP_INTERNAL_ERROR = "Erro interno ao equipar cosméticos da guilda.";

export function findGuildRewardByIdentifier(
    type: GuildRewardType,
    rawValue: string
): GuildRewardItem | undefined {
    return resolveGuildCosmetic(type, rawValue) ?? undefined;
}

export async function executeBackfillGuildXP(deps: {
    getSession: () => Promise<GuildGamificationSessionLike | null>;
    findUserRole: (userId: string) => Promise<BackfillUserRoleRow | null>;
    recalculateAllGuilds: () => Promise<{ count: number }>;
    revalidatePaths?: () => void;
    logError?: (error: unknown) => void;
}): Promise<BackfillGuildXPResult> {
    const session = await deps.getSession();
    const userId = session?.user?.id;
    if (!userId) {
        return { success: false, error: BACKFILL_UNAUTHORIZED_ERROR };
    }

    try {
        const dbUser = await deps.findUserRole(userId);
        if (!dbUser || !isGuildMaster(dbUser)) {
            return { success: false, error: BACKFILL_UNAUTHORIZED_ERROR };
        }

        const { count } = await deps.recalculateAllGuilds();
        try {
            deps.revalidatePaths?.();
        } catch {
            // Ignored outside Next.js request context
        }
        return { success: true, count };
    } catch (error) {
        const logger = deps.logError ?? ((err: unknown) => console.error("[runBackfillGuildXP] Error:", err));
        logger(error);
        return { success: false, error: BACKFILL_INTERNAL_ERROR };
    }
}

export async function executeEquipGuildCosmetics(
    input: EquipGuildCosmeticsInput,
    deps: {
        getSession: () => Promise<GuildGamificationSessionLike | null>;
        getFallbackActiveGuildId: () => Promise<string | null>;
        findGuildMembership: (guildId: string, userId: string) => Promise<GuildMembershipTarget | null>;
        updateGuildCosmetics: (guildId: string, data: EquipGuildCosmeticsUpdateData) => Promise<void>;
        revalidatePaths?: () => void;
        logError?: (error: unknown) => void;
    }
): Promise<EquipGuildCosmeticsResult> {
    const session = await deps.getSession();
    const userId = session?.user?.id;
    if (!userId) {
        return { success: false, error: "Usuário não autenticado" };
    }

    try {
        let targetGuildId: string;
        if (input.guildId !== undefined) {
            if (typeof input.guildId !== "string" || input.guildId.trim().length === 0) {
                return { success: false, error: "Guilda inválida." };
            }
            targetGuildId = input.guildId.trim();
        } else {
            const fallbackGuildId = await deps.getFallbackActiveGuildId();
            if (!fallbackGuildId) {
                return { success: false, error: "Nenhuma guilda ativa selecionada" };
            }
            targetGuildId = fallbackGuildId;
        }

        const membership = await deps.findGuildMembership(targetGuildId, userId);
        if (!membership || membership.role !== "LEADER") {
            return { success: false, error: "Apenas Líderes podem customizar a sede da guilda." };
        }

        const targetGuild = membership.guild;
        const updateData: EquipGuildCosmeticsUpdateData = {};

        if (input.banner !== undefined) {
            if (input.banner === null) {
                updateData.equipped_banner = null;
            } else {
                if (typeof input.banner !== "string" || input.banner.trim().length === 0) {
                    return { success: false, error: "Banner inválido." };
                }
                const reward = findGuildRewardByIdentifier("BANNER", input.banner.trim());
                if (!reward) {
                    return { success: false, error: "Banner inválido." };
                }
                if (!isGuildRewardUnlocked(reward.level, targetGuild.level)) {
                    return {
                        success: false,
                        error: `Banner bloqueado. Requer Nível ${reward.level} de guilda.`,
                    };
                }
                updateData.equipped_banner = reward.name;
            }
        }

        if (input.emblem !== undefined) {
            if (input.emblem === null) {
                updateData.equipped_emblem = null;
            } else {
                if (typeof input.emblem !== "string" || input.emblem.trim().length === 0) {
                    return { success: false, error: "Brasão inválido." };
                }
                const reward = findGuildRewardByIdentifier("EMBLEM", input.emblem.trim());
                if (!reward) {
                    return { success: false, error: "Brasão inválido." };
                }
                if (!isGuildRewardUnlocked(reward.level, targetGuild.level)) {
                    return {
                        success: false,
                        error: `Brasão bloqueado. Requer Nível ${reward.level} de guilda.`,
                    };
                }
                updateData.equipped_emblem = reward.name;
            }
        }

        if (input.title !== undefined) {
            if (input.title === null || input.title === "Guilda Recruta") {
                updateData.equipped_title = input.title;
            } else {
                if (typeof input.title !== "string" || input.title.trim().length === 0) {
                    return { success: false, error: "Título inválido." };
                }
                const reward = findGuildRewardByIdentifier("TITLE", input.title.trim());
                if (!reward) {
                    return { success: false, error: "Título inválido." };
                }
                if (!isGuildRewardUnlocked(reward.level, targetGuild.level)) {
                    return {
                        success: false,
                        error: `Título bloqueado. Requer Nível ${reward.level} de guilda.`,
                    };
                }
                updateData.equipped_title = reward.name;
            }
        }

        if (input.mascot !== undefined) {
            if (input.mascot === null) {
                updateData.equipped_mascot = null;
            } else {
                if (typeof input.mascot !== "string" || input.mascot.trim().length === 0) {
                    return { success: false, error: "Mascote inválido." };
                }
                const reward = findGuildRewardByIdentifier("MASCOT", input.mascot.trim());
                if (!reward) {
                    return { success: false, error: "Mascote inválido." };
                }
                if (!isGuildRewardUnlocked(reward.level, targetGuild.level)) {
                    return {
                        success: false,
                        error: `Mascote bloqueado. Requer Nível ${reward.level} de guilda.`,
                    };
                }
                updateData.equipped_mascot = reward.name;
            }
        }

        if (Object.keys(updateData).length > 0) {
            await deps.updateGuildCosmetics(targetGuild.id, updateData);
        }

        try {
            deps.revalidatePaths?.();
        } catch {
            // Ignored outside Next.js request context
        }

        return { success: true };
    } catch (error) {
        const logger =
            deps.logError ?? ((err: unknown) => console.error("[equipGuildCosmeticsAction] Error:", err));
        logger(error);
        return { success: false, error: EQUIP_INTERNAL_ERROR };
    }
}
