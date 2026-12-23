"use server";

import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { GuildRole, Prisma } from "@prisma/client";
import { getFounderGuildSlugs } from "@/lib/randomizer-players";
import { guildInviteRateLimiter, getClientIp } from "@/lib/rate-limiter";
import {
    ACTIVE_GUILD_COOKIE_NAME,
    clearActiveGuildCookieIfMatches,
    executeGetGuildByInviteCode,
    executeJoinGuildByInviteCode,
    generateSecureInviteCode,
    generateSlugSuffix,
    setActiveGuildCookie,
    validateGuildAvatarUrl,
    type PublicGuildInviteDTO,
} from "@/lib/guild-security";
import {
    attachLatestPoolsToRadarGuilds,
    loadOtherGuildsRadar,
    loadAllGuildsForSelector,
    type GuildRadarDTO,
    type GuildSelectorItemDTO,
} from "@/lib/guild-radar-auth";
import {
    buildGuildSettingsUpdateData,
    parseCreateGuildInput,
    parseGuildActiveStatus,
    parseGuildRole,
    parseUpdateGuildSettingsInput,
    resolveCreateGuildQuestFields,
} from "@/lib/guild-validation";
import {
    evaluateLeaveGuildGovernance,
    validateDeleteGuildGovernance,
    validateKickMemberGovernance,
    validatePromoteMemberGovernance,
    validateToggleActiveGovernance,
    validateTransferOwnershipGovernance,
} from "@/lib/guild-governance";
import {
    buildGuildBaseSlug,
    executeUpdateGuildSettingsWithRetry,
    formatInviteCodeConflictError,
    GUILD_MEMBER_NOT_FOUND_ERROR,
    GUILD_NOT_FOUND_ERROR,
    isPrismaErrorCode,
} from "@/lib/guild-concurrency";
import { computeGuildLevelAfterActiveToggle } from "@/lib/guild-gamification-utils";

export type { GuildRadarDTO, PublicGuildInviteDTO };

export interface GuildSummaryDTO {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    avatarUrl: string | null;
    bannerUrl: string | null;
    inviteCode: string;
    level: number;
    xpPoints: number;
    equippedTitle: string | null;
    equippedBanner: string | null;
    equippedEmblem: string | null;
    equippedMascot?: string | null;
    questMode: string;
    mainQuestNominations: number;
    sideQuestNominations: number;
    maxActiveQuests: number;
    memberCount: number;
    activeMemberCount: number;
    myRole: GuildRole;
    myIsActive: boolean;
    isOwner: boolean;
}

export interface ActiveGuildDetailsDTO extends GuildSummaryDTO {
    isProtectedFounderGuild: boolean;
    members: Array<{
        id: string;
        userId: string;
        name: string;
        username: string | null;
        image: string | null;
        role: GuildRole;
        isOwner: boolean;
        isActive: boolean;
        level: number;
        xpPoints: number;
        equippedTitle: string | null;
        joinedAt: Date;
    }>;
}

const ACTIVE_GUILD_INCLUDE = {
    members: {
        include: {
            user: {
                select: {
                    id: true,
                    name: true,
                    username: true,
                    image: true,
                    level: true,
                    xp_points: true,
                    equipped_title: true,
                },
            },
        },
        orderBy: [
            { role: "asc" as const }, // LEADER first
            { joined_at: "asc" as const },
        ],
    },
} satisfies Prisma.GuildInclude;

type ActiveGuildQueryPayload = Prisma.GuildGetPayload<{
    include: typeof ACTIVE_GUILD_INCLUDE;
}>;

/**
 * Retorna todas as guildas das quais o usuário logado participa.
 */
export async function getUserGuilds(): Promise<GuildSummaryDTO[]> {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return [];

    try {
        const memberships = await prisma.guildMember.findMany({
            where: { user_id: userId },
            select: {
                role: true,
                is_active: true,
                guild: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                        description: true,
                        avatar_url: true,
                        banner_url: true,
                        invite_code: true,
                        owner_id: true,
                        level: true,
                        xp_points: true,
                        equipped_title: true,
                        equipped_banner: true,
                        equipped_emblem: true,
                        equipped_mascot: true,
                        quest_mode: true,
                        main_quest_nominations: true,
                        side_quest_nominations: true,
                        max_active_quests: true,
                    },
                },
            },
            orderBy: {
                joined_at: "asc",
            },
        });

        if (memberships.length === 0) return [];

        const guildIds = memberships.map((m) => m.guild.id);
        const memberCountRows = await prisma.guildMember.groupBy({
            by: ["guild_id", "is_active"],
            where: { guild_id: { in: guildIds } },
            _count: { _all: true },
        });

        const memberCountsByGuild = new Map<string, { total: number; active: number }>();
        for (const row of memberCountRows) {
            const current = memberCountsByGuild.get(row.guild_id) ?? { total: 0, active: 0 };
            current.total += row._count._all;
            if (row.is_active) {
                current.active += row._count._all;
            }
            memberCountsByGuild.set(row.guild_id, current);
        }

        return memberships.map((m) => {
            const counts = memberCountsByGuild.get(m.guild.id) ?? { total: 0, active: 0 };
            return {
                id: m.guild.id,
                name: m.guild.name,
                slug: m.guild.slug,
                description: m.guild.description,
                avatarUrl: m.guild.avatar_url,
                bannerUrl: m.guild.banner_url,
                inviteCode: m.guild.invite_code,
                level: m.guild.level,
                xpPoints: m.guild.xp_points,
                equippedTitle: m.guild.equipped_title,
                equippedBanner: m.guild.equipped_banner,
                equippedEmblem: m.guild.equipped_emblem,
                equippedMascot: m.guild.equipped_mascot || null,
                questMode: m.guild.quest_mode ?? "MAIN_AND_SIDE",
                mainQuestNominations: m.guild.main_quest_nominations ?? 2,
                sideQuestNominations: m.guild.side_quest_nominations ?? 3,
                maxActiveQuests: m.guild.max_active_quests ?? 2,
                memberCount: counts.total,
                activeMemberCount: counts.active,
                myRole: m.role,
                myIsActive: m.is_active,
                isOwner: m.guild.owner_id === userId,
            };
        });
    } catch (error) {
        console.error("Erro ao buscar guildas do usuário:", error);
        return [];
    }
}

/**
 * Retorna a guilda atualmente ativa para o usuário (baseada no cookie com fallback automático).
 */
export async function getActiveGuild(): Promise<ActiveGuildDetailsDTO | null> {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return null;

    try {
        const cookieStore = await cookies();
        const activeGuildId = cookieStore.get(ACTIVE_GUILD_COOKIE_NAME)?.value;

        // Se houver cookie, tenta carregar a guilda do cookie
        if (activeGuildId) {
            const guild = await prisma.guild.findUnique({
                where: { id: activeGuildId },
                include: ACTIVE_GUILD_INCLUDE,
            });

            // Verifica se o usuário de fato é membro da guilda do cookie
            const myMembership = guild?.members.find((m) => m.user_id === userId);
            if (guild && myMembership) {
                return mapToActiveGuildDetails(guild, userId);
            }
        }

        // Fallback 1: Verificar se é membro da "Guilda dos Fundadores"
        const founderGuild = await prisma.guild.findFirst({
            where: {
                slug: { in: getFounderGuildSlugs() },
                members: { some: { user_id: userId } },
            },
            include: ACTIVE_GUILD_INCLUDE,
        });

        if (founderGuild) {
            return mapToActiveGuildDetails(founderGuild, userId);
        }

        // Fallback 2: Pegar a primeira guilda que o usuário participa
        const anyMembership = await prisma.guildMember.findFirst({
            where: { user_id: userId },
            include: {
                guild: {
                    include: ACTIVE_GUILD_INCLUDE,
                },
            },
        });

        if (anyMembership?.guild) {
            return mapToActiveGuildDetails(anyMembership.guild, userId);
        }

        return null;
    } catch (error) {
        console.error("Erro ao buscar guilda ativa:", error);
        return null;
    }
}

/**
 * Alterna a guilda ativa do usuário gravando o cookie e revalidando a aplicação.
 */
export async function switchActiveGuild(guildId: string) {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
        return { success: false, error: "Não autenticado." };
    }

    try {
        // Valida se o usuário pertence à guilda
        const membership = await prisma.guildMember.findUnique({
            where: {
                guild_id_user_id: {
                    guild_id: guildId,
                    user_id: userId,
                },
            },
        });

        if (!membership) {
            return { success: false, error: "Você não é membro desta guilda." };
        }

        const cookieStore = await cookies();
        setActiveGuildCookie(cookieStore, guildId);

        revalidatePath("/", "layout");
        return { success: true };
    } catch (error) {
        console.error("Erro ao alternar guilda:", error);
        return { success: false, error: "Erro interno ao trocar de guilda." };
    }
}

/**
 * Cria uma nova guilda e define o criador como LÍDER.
 */
export async function createGuild(data: {
    name: string;
    description?: string;
    avatarUrl?: string;
    questMode?: "ONLY_MAIN" | "MAIN_AND_SIDE";
    mainQuestNominations?: number;
    sideQuestNominations?: number;
}) {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
        return { success: false, error: "Não autenticado." };
    }

    const parsedInput = parseCreateGuildInput(data);
    if (!parsedInput.ok) {
        return { success: false, error: parsedInput.error };
    }
    const trimmedName = parsedInput.data.name;

    const avatarValidation = validateGuildAvatarUrl(data.avatarUrl);
    if (!avatarValidation.ok) {
        return { success: false, error: avatarValidation.error };
    }

    try {
        const baseSlug =
            trimmedName
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "") || "guild";

        const MAX_ATTEMPTS = 5;
        let newGuild: { id: string; slug: string } | null = null;

        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
            let slug = attempt === 0 ? baseSlug : `${baseSlug}-${generateSlugSuffix()}`;
            if (attempt === 0) {
                const existingSlug = await prisma.guild.findUnique({ where: { slug }, select: { id: true } });
                if (existingSlug) {
                    slug = `${baseSlug}-${generateSlugSuffix()}`;
                }
            }

            let inviteCode = generateSecureInviteCode(baseSlug);
            for (let codeAttempt = 0; codeAttempt < 5; codeAttempt++) {
                const existingCode = await prisma.guild.findUnique({
                    where: { invite_code: inviteCode },
                    select: { id: true },
                });
                if (!existingCode) break;
                inviteCode = generateSecureInviteCode(baseSlug);
            }

            try {
                newGuild = await prisma.$transaction(async (tx) => {
                    return tx.guild.create({
                        data: {
                            name: trimmedName,
                            slug,
                            description: parsedInput.data.description ?? null,
                            avatar_url: avatarValidation.value,
                            invite_code: inviteCode,
                            owner_id: userId,
                            level: 1,
                            xp_points: 0,
                            equipped_title: "Guilda Recruta",
                            ...resolveCreateGuildQuestFields(parsedInput.data),
                            members: {
                                create: [
                                    {
                                        user_id: userId,
                                        role: "LEADER",
                                        is_active: true,
                                    },
                                ],
                            },
                        },
                        select: { id: true, slug: true },
                    });
                });
                break;
            } catch (err) {
                if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002" && attempt < MAX_ATTEMPTS - 1) {
                    continue;
                }
                throw err;
            }
        }

        if (!newGuild) {
            return { success: false, error: "Erro ao criar guilda. Tente novamente." };
        }

        const cookieStore = await cookies();
        setActiveGuildCookie(cookieStore, newGuild.id);

        revalidatePath("/", "layout");
        return { success: true, guildId: newGuild.id, slug: newGuild.slug };
    } catch (error) {
        console.error("Erro ao criar guilda:", error);
        return { success: false, error: "Erro ao criar guilda. Tente novamente." };
    }
}

/**
 * Adiciona o usuário logado a uma guilda usando o código de convite.
 */
export async function joinGuildByInviteCode(inviteCode: string) {
    return executeJoinGuildByInviteCode(inviteCode, {
        getSession: auth,
        getClientIp: () => getClientIp(),
        rateLimiter: guildInviteRateLimiter,
        findGuildByInviteCode: (cleanCode) =>
            prisma.guild.findUnique({
                where: { invite_code: cleanCode },
                select: {
                    id: true,
                    name: true,
                    members: {
                        select: { user_id: true },
                    },
                },
            }),
        createMembership: async (guildId, userId) => {
            await prisma.guildMember.create({
                data: {
                    guild_id: guildId,
                    user_id: userId,
                    role: "MEMBER",
                    is_active: true,
                },
            });
        },
        setCookie: async (guildId) => {
            const cookieStore = await cookies();
            setActiveGuildCookie(cookieStore, guildId);
        },
        revalidatePaths: () => {
            revalidatePath("/", "layout");
        },
    });
}

/**
 * Altera o status de participação ativa de um membro no Randomizer (Apenas Líderes).
 */
export async function toggleMemberActiveStatus(guildId: string, targetUserId: string, isActive: boolean) {
    const session = await auth();
    const currentUserId = session?.user?.id;
    if (!currentUserId) return { success: false, error: "Não autenticado." };

    const parsedActive = parseGuildActiveStatus(isActive);
    if (!parsedActive.ok) {
        return { success: false, error: parsedActive.error };
    }

    try {
        const txResult = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;

            const guild = await tx.guild.findUnique({
                where: { id: guildId },
                select: {
                    id: true,
                    xp_points: true,
                    level: true,
                    members: {
                        select: { user_id: true, role: true, is_active: true },
                    },
                },
            });

            if (!guild) {
                return { success: false as const, error: GUILD_NOT_FOUND_ERROR };
            }

            const myMembership = guild.members.find((m) => m.user_id === currentUserId);
            const governance = validateToggleActiveGovernance({
                actorRole: myMembership?.role,
                targetUserId,
                nextIsActive: parsedActive.data,
                members: guild.members.map((m) => ({
                    userId: m.user_id,
                    role: m.role,
                    isActive: m.is_active,
                })),
            });

            if (!governance.ok) {
                return { success: false as const, error: governance.error };
            }

            await tx.guildMember.update({
                where: {
                    guild_id_user_id: {
                        guild_id: guildId,
                        user_id: targetUserId,
                    },
                },
                data: {
                    is_active: parsedActive.data,
                },
            });

            const { nextLevel } = computeGuildLevelAfterActiveToggle({
                xpPoints: guild.xp_points,
                members: guild.members.map((m) => ({
                    userId: m.user_id,
                    isActive: m.is_active,
                })),
                targetUserId,
                nextIsActive: parsedActive.data,
            });

            if (nextLevel !== guild.level) {
                await tx.guild.update({
                    where: { id: guildId },
                    data: { level: nextLevel },
                });
            }

            return { success: true as const };
        });

        if (!txResult.success) {
            return txResult;
        }

        revalidatePath("/guild");
        revalidatePath("/");
        revalidatePath("/randomizer");
        return { success: true };
    } catch (error) {
        if (isPrismaErrorCode(error, "P2025")) {
            return { success: false, error: GUILD_MEMBER_NOT_FOUND_ERROR };
        }
        console.error("Erro ao alterar status do membro:", error);
        return { success: false, error: "Erro ao atualizar status do membro." };
    }
}

/**
 * Atualiza as configurações e informações da guilda (Apenas Líderes).
 */
export async function updateGuildSettings(
    guildId: string,
    data: {
        name?: string;
        description?: string;
        inviteCode?: string;
        questMode?: "ONLY_MAIN" | "MAIN_AND_SIDE";
        mainQuestNominations?: number;
        sideQuestNominations?: number;
    }
) {
    const session = await auth();
    const currentUserId = session?.user?.id;
    if (!currentUserId) return { success: false, error: "Não autenticado." };

    const parsedInput = parseUpdateGuildSettingsInput(data);
    if (!parsedInput.ok) {
        return { success: false, error: parsedInput.error };
    }

    try {
        const baseUpdateData: {
            name?: string;
            description?: string | null;
            slug?: string;
            invite_code?: string;
            quest_mode?: string;
            main_quest_nominations?: number;
            side_quest_nominations?: number;
            max_active_quests?: number;
        } = buildGuildSettingsUpdateData(parsedInput.data);

        const baseSlug =
            parsedInput.data.name !== undefined
                ? buildGuildBaseSlug(parsedInput.data.name)
                : null;
        const cleanCode = parsedInput.data.inviteCode;

        const result = await executeUpdateGuildSettingsWithRetry({
            baseSlug,
            inviteCode: cleanCode,
            generateSuffix: generateSlugSuffix,
            isInviteCodeTaken: async (code) => {
                const existing = await prisma.guild.findFirst({
                    where: { invite_code: code, id: { not: guildId } },
                    select: { id: true },
                });
                return Boolean(existing);
            },
            runAttempt: async (attempt, candidateSlug) =>
                prisma.$transaction(async (tx) => {
                    await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;

                    const guild = await tx.guild.findUnique({
                        where: { id: guildId },
                        select: { id: true },
                    });
                    if (!guild) {
                        return { status: "error" as const, error: GUILD_NOT_FOUND_ERROR };
                    }

                    const myMembership = await tx.guildMember.findUnique({
                        where: {
                            guild_id_user_id: {
                                guild_id: guildId,
                                user_id: currentUserId,
                            },
                        },
                        select: { role: true },
                    });

                    if (!myMembership || myMembership.role !== "LEADER") {
                        return {
                            status: "error" as const,
                            error: "Apenas líderes podem editar a guilda.",
                        };
                    }

                    const updateData = { ...baseUpdateData };

                    if (candidateSlug !== undefined && baseSlug !== null) {
                        if (attempt === 0) {
                            const existingSlug = await tx.guild.findFirst({
                                where: { slug: candidateSlug, id: { not: guildId } },
                                select: { id: true },
                            });
                            updateData.slug = existingSlug
                                ? `${baseSlug}-${generateSlugSuffix()}`
                                : candidateSlug;
                        } else {
                            updateData.slug = candidateSlug;
                        }
                    }

                    if (cleanCode !== undefined) {
                        const existingCode = await tx.guild.findFirst({
                            where: { invite_code: cleanCode, id: { not: guildId } },
                            select: { id: true },
                        });
                        if (existingCode) {
                            return {
                                status: "error" as const,
                                error: formatInviteCodeConflictError(cleanCode),
                            };
                        }
                        updateData.invite_code = cleanCode;
                    }

                    if (Object.keys(updateData).length > 0) {
                        await tx.guild.update({
                            where: { id: guildId },
                            data: updateData,
                        });
                    }

                    return { status: "ok" as const };
                }),
        });

        if (!result.success) {
            return result;
        }

        revalidatePath("/guild");
        revalidatePath("/", "layout");
        revalidatePath("/randomizer");
        return { success: true };
    } catch (error) {
        console.error("Erro ao atualizar guilda:", error);
        return { success: false, error: "Erro ao atualizar dados da guilda." };
    }
}

/**
 * Promove ou rebaixa o papel de um membro da guilda (Apenas Líderes).
 */
export async function promoteMember(guildId: string, targetUserId: string, newRole: GuildRole) {
    const session = await auth();
    const currentUserId = session?.user?.id;
    if (!currentUserId) return { success: false, error: "Não autenticado." };

    const parsedRole = parseGuildRole(newRole);
    if (!parsedRole.ok) {
        return { success: false, error: parsedRole.error };
    }

    try {
        const txResult = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;

            const guild = await tx.guild.findUnique({
                where: { id: guildId },
                select: {
                    owner_id: true,
                    members: {
                        select: { user_id: true, role: true, is_active: true },
                    },
                },
            });

            if (!guild) {
                return { success: false as const, error: GUILD_NOT_FOUND_ERROR };
            }

            if (guild.owner_id === targetUserId) {
                return {
                    success: false as const,
                    error: "Não é possível alterar o cargo do fundador da guilda.",
                };
            }

            const myMembership = guild.members.find((m) => m.user_id === currentUserId);
            const governance = validatePromoteMemberGovernance({
                ownerId: guild.owner_id,
                actorUserId: currentUserId,
                actorRole: myMembership?.role,
                targetUserId,
                newRole: parsedRole.data,
                members: guild.members.map((m) => ({
                    userId: m.user_id,
                    role: m.role,
                    isActive: m.is_active,
                })),
            });

            if (!governance.ok) {
                return { success: false as const, error: governance.error };
            }

            await tx.guildMember.update({
                where: {
                    guild_id_user_id: {
                        guild_id: guildId,
                        user_id: targetUserId,
                    },
                },
                data: { role: parsedRole.data },
            });

            return { success: true as const };
        });

        if (!txResult.success) {
            return txResult;
        }

        revalidatePath("/guild");
        return { success: true };
    } catch (error) {
        if (isPrismaErrorCode(error, "P2025")) {
            return { success: false, error: GUILD_MEMBER_NOT_FOUND_ERROR };
        }
        console.error("Erro ao alterar cargo do membro:", error);
        return { success: false, error: "Erro ao alterar cargo." };
    }
}

/**
 * Remove um membro da guilda (Apenas Líderes).
 */
export async function kickMember(guildId: string, targetUserId: string) {
    const session = await auth();
    const currentUserId = session?.user?.id;
    if (!currentUserId) return { success: false, error: "Não autenticado." };

    try {
        const txResult = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;

            const guild = await tx.guild.findUnique({
                where: { id: guildId },
                select: {
                    owner_id: true,
                    members: {
                        select: { user_id: true, role: true, is_active: true },
                    },
                },
            });

            if (!guild) {
                return { success: false as const, error: GUILD_NOT_FOUND_ERROR };
            }

            const myMembership = guild.members.find((m) => m.user_id === currentUserId);
            const governance = validateKickMemberGovernance({
                ownerId: guild.owner_id,
                actorUserId: currentUserId,
                actorRole: myMembership?.role,
                targetUserId,
                members: guild.members.map((m) => ({
                    userId: m.user_id,
                    role: m.role,
                    isActive: m.is_active,
                })),
            });

            if (!governance.ok) {
                return { success: false as const, error: governance.error };
            }

            await tx.guildMember.delete({
                where: {
                    guild_id_user_id: {
                        guild_id: guildId,
                        user_id: targetUserId,
                    },
                },
            });

            return { success: true as const };
        });

        if (!txResult.success) {
            return txResult;
        }

        revalidatePath("/guild");
        revalidatePath("/");
        revalidatePath("/randomizer");
        return { success: true };
    } catch (error) {
        if (isPrismaErrorCode(error, "P2025")) {
            return { success: false, error: GUILD_MEMBER_NOT_FOUND_ERROR };
        }
        console.error("Erro ao expulsar membro:", error);
        return { success: false, error: "Erro ao expulsar membro." };
    }
}

/**
 * Sai da guilda ativa.
 */
export async function leaveGuild(guildId: string) {
    const session = await auth();
    const currentUserId = session?.user?.id;
    if (!currentUserId) return { success: false, error: "Não autenticado." };

    try {
        const txResult = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;

            const guild = await tx.guild.findUnique({
                where: { id: guildId },
                include: { members: true },
            });

            if (!guild) {
                return { success: false as const, error: "Guilda não encontrada." };
            }

            if (guild.owner_id === currentUserId) {
                if (guild.members.length > 1) {
                    return {
                        success: false as const,
                        error: "Como fundador, transfira a posse para outro membro no Quartel de Membros antes de sair.",
                    };
                }
                return {
                    success: false as const,
                    error: "Você é o único membro desta guilda. Exclua a guilda nas configurações ou convide outro membro para transferir a posse.",
                };
            }

            const governance = evaluateLeaveGuildGovernance({
                ownerId: guild.owner_id,
                actorUserId: currentUserId,
                members: guild.members.map((m) => ({
                    userId: m.user_id,
                    role: m.role,
                    isActive: m.is_active,
                })),
            });

            if (!governance.ok) {
                return { success: false as const, error: governance.error };
            }

            await tx.guildMember.delete({
                where: {
                    guild_id_user_id: {
                        guild_id: guildId,
                        user_id: currentUserId,
                    },
                },
            });

            if (governance.reactivateUserId) {
                await tx.guildMember.update({
                    where: {
                        guild_id_user_id: {
                            guild_id: guildId,
                            user_id: governance.reactivateUserId,
                        },
                    },
                    data: { is_active: true },
                });
            }

            return { success: true as const };
        });

        if (!txResult.success) {
            return txResult;
        }

        // Limpa cookie apenas se corresponder à guilda saída
        const cookieStore = await cookies();
        clearActiveGuildCookieIfMatches(cookieStore, guildId);

        revalidatePath("/", "layout");
        return { success: true };
    } catch (error) {
        console.error("Erro ao sair da guilda:", error);
        return { success: false, error: "Erro ao sair da guilda." };
    }
}

/**
 * Busca informações públicas de uma guilda pelo código de convite para a tela /invite/[code].
 */
export async function getGuildByInviteCode(inviteCode: string): Promise<PublicGuildInviteDTO | null> {
    return executeGetGuildByInviteCode(inviteCode, {
        getClientIp: () => getClientIp(),
        rateLimiter: guildInviteRateLimiter,
        findGuildByInviteCode: (cleanCode) =>
            prisma.guild.findUnique({
                where: { invite_code: cleanCode },
                select: {
                    name: true,
                    description: true,
                    invite_code: true,
                    level: true,
                    equipped_title: true,
                    equipped_banner: true,
                    equipped_emblem: true,
                    _count: {
                        select: { members: true, pools: true },
                    },
                },
            }),
    });
}

/**
 * Retorna estatísticas consolidadas da guilda (Total de jogos zerados pelos membros, potes, horas).
 */
export async function getGuildStats(guildId: string) {
    try {
        const session = await auth();
        if (!session?.user?.id) return null;

        const membership = await prisma.guildMember.findUnique({
            where: {
                guild_id_user_id: {
                    guild_id: guildId,
                    user_id: session.user.id,
                },
            },
            select: { id: true },
        });
        if (!membership) return null;

        const guild = await prisma.guild.findUnique({
            where: { id: guildId },
            select: {
                members: { select: { user_id: true } },
                _count: {
                    select: {
                        pools: {
                            where: { status: "CLOSED", winner_game_id: { not: null } },
                        },
                    },
                },
            },
        });

        if (!guild) return null;

        const memberUserIds = guild.members.map((m) => m.user_id);

        // Contar progressos concluídos (status === 'COMPLETED' ou progress_percentage === 100) pelos membros da guilda
        const completedProgresses =
            memberUserIds.length > 0
                ? await prisma.gameProgress.findMany({
                      where: {
                          user_id: { in: memberUserIds },
                          OR: [{ status: "COMPLETED" }, { progress_percentage: 100 }],
                      },
                      select: {
                          game_id: true,
                          user_id: true,
                          is_platinum: true,
                      },
                  })
                : [];

        const totalPlatinums = completedProgresses.filter((p) => p.is_platinum).length;

        // Contar jogos zerados em conjunto (concluídos por 2 ou mais membros da guilda)
        const gameCompletionsByUser = new Map<string, Set<string>>();
        for (const p of completedProgresses) {
            if (!gameCompletionsByUser.has(p.game_id)) {
                gameCompletionsByUser.set(p.game_id, new Set());
            }
            gameCompletionsByUser.get(p.game_id)!.add(p.user_id);
        }

        const coopThreshold = Math.min(2, Math.max(1, memberUserIds.length));
        let coopCompletedGames = 0;
        for (const userSet of gameCompletionsByUser.values()) {
            if (userSet.size >= coopThreshold) {
                coopCompletedGames++;
            }
        }

        return {
            totalCompletedGames: coopCompletedGames,
            totalPools: guild._count.pools,
            totalPlatinums,
            /** @deprecated Use totalPlatinums. Mantido por compatibilidade com M5. */
            totalHoursPlayed: totalPlatinums,
            totalMembers: guild.members.length,
        };
    } catch (error) {
        console.error("Erro ao buscar estatísticas da guilda:", error);
        return {
            totalCompletedGames: 0,
            totalPools: 0,
            totalPlatinums: 0,
            /** @deprecated Use totalPlatinums. Mantido por compatibilidade com M5. */
            totalHoursPlayed: 0,
            totalMembers: 0,
        };
    }
}

function mapToActiveGuildDetails(guild: ActiveGuildQueryPayload, currentUserId: string): ActiveGuildDetailsDTO {
    const myMembership = guild.members.find((m) => m.user_id === currentUserId);
    return {
        id: guild.id,
        name: guild.name,
        slug: guild.slug,
        description: guild.description,
        avatarUrl: guild.avatar_url,
        bannerUrl: guild.banner_url,
        inviteCode: guild.invite_code,
        level: guild.level,
        xpPoints: guild.xp_points,
        equippedTitle: guild.equipped_title,
        equippedBanner: guild.equipped_banner,
        equippedEmblem: guild.equipped_emblem,
        equippedMascot: guild.equipped_mascot || null,
        questMode: guild.quest_mode ?? "MAIN_AND_SIDE",
        mainQuestNominations: guild.main_quest_nominations ?? 2,
        sideQuestNominations: guild.side_quest_nominations ?? 3,
        maxActiveQuests: guild.max_active_quests ?? 2,
        memberCount: guild.members.length,
        activeMemberCount: guild.members.filter((m) => m.is_active).length,
        myRole: myMembership?.role || "MEMBER",
        myIsActive: myMembership?.is_active ?? true,
        isOwner: guild.owner_id === currentUserId,
        isProtectedFounderGuild: getFounderGuildSlugs().includes(guild.slug.toLowerCase()),
        members: guild.members.map((m) => ({
            id: m.id,
            userId: m.user_id,
            name: m.user.name || m.user.username || "Gamer",
            username: m.user.username,
            image: m.user.image,
            role: m.role,
            isOwner: m.user_id === guild.owner_id,
            isActive: m.is_active,
            level: m.user.level || 1,
            xpPoints: m.user.xp_points || 0,
            equippedTitle: m.user.equipped_title,
            joinedAt: m.joined_at,
        })),
    };
}



/**
 * Retorna as outras guildas e seus jogos ativos para exibição no Radar da Comunidade.
 * Exige sessão autenticada e omite IDs internos de GuildMember/User no DTO.
 */
export async function getOtherGuildsRadar(currentGuildId?: string): Promise<GuildRadarDTO[]> {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return [];
        }

        return await loadOtherGuildsRadar(
            {
                getSession: async () => session,
                findGuilds: async (where) => {
                    const guilds = await prisma.guild.findMany({
                        where,
                        select: {
                            id: true,
                            name: true,
                            slug: true,
                            level: true,
                            equipped_emblem: true,
                            quest_mode: true,
                            members: {
                                where: { is_active: true },
                                select: {
                                    user: {
                                        select: {
                                            name: true,
                                            username: true,
                                            image: true,
                                            level: true,
                                        },
                                    },
                                },
                                orderBy: [
                                    { role: "asc" },
                                    { joined_at: "asc" },
                                ],
                            },
                        },
                        orderBy: {
                            level: "desc",
                        },
                    });

                    if (guilds.length === 0) return [];

                    const guildIds = guilds.map((g) => g.id);
                    const latestPools = await prisma.pool.findMany({
                        where: {
                            guild_id: { in: guildIds },
                            winner_game_id: { not: null },
                        },
                        distinct: ["guild_id", "type"],
                        orderBy: [
                            { guild_id: "asc" },
                            { type: "asc" },
                            { created_at: "desc" },
                        ],
                        select: {
                            id: true,
                            guild_id: true,
                            type: true,
                            winner_game: {
                                select: {
                                    id: true,
                                    title: true,
                                    cover_url: true,
                                },
                            },
                        },
                    });

                    return attachLatestPoolsToRadarGuilds(guilds, latestPools);
                },
            },
            currentGuildId
        );
    } catch (error) {
        console.error("Erro ao buscar radar de outras guildas:", error);
        return [];
    }
}

/**
 * Retorna uma lista leve de todas as guildas para o seletor no histórico de quests.
 * Exige sessão autenticada.
 */
export async function getAllGuildsForSelector(): Promise<GuildSelectorItemDTO[]> {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return [];
        }

        return await loadAllGuildsForSelector({
            getSession: async () => session,
            findGuilds: () =>
                prisma.guild.findMany({
                    select: { id: true, name: true, slug: true, level: true },
                    orderBy: { name: "asc" },
                }),
        });
    } catch {
        return [];
    }
}

/**
 * Transfere a posse da guilda para outro membro atual (Exclusivo do Fundador).
 * O novo dono é promovido a LEADER e o ex-fundador permanece como co-líder (LEADER).
 */
export async function transferGuildOwnership(guildId: string, newOwnerUserId: string) {
    const session = await auth();
    const currentUserId = session?.user?.id;
    if (!currentUserId) return { success: false, error: "Não autenticado." };

    if (!guildId?.trim() || !newOwnerUserId?.trim()) {
        return { success: false, error: "Parâmetros inválidos para transferência de posse." };
    }

    try {
        const txResult = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;

            const guild = await tx.guild.findUnique({
                where: { id: guildId },
                select: {
                    id: true,
                    owner_id: true,
                    members: {
                        select: { user_id: true, role: true, is_active: true },
                    },
                },
            });

            if (!guild) {
                return { success: false as const, error: "Guilda não encontrada." };
            }

            const governance = validateTransferOwnershipGovernance({
                ownerId: guild.owner_id,
                actorUserId: currentUserId,
                newOwnerUserId,
                members: guild.members.map((m) => ({
                    userId: m.user_id,
                    role: m.role,
                    isActive: m.is_active,
                })),
            });

            if (!governance.ok) {
                return { success: false as const, error: governance.error };
            }

            await tx.guild.update({
                where: { id: guildId },
                data: { owner_id: newOwnerUserId },
            });

            await tx.guildMember.update({
                where: {
                    guild_id_user_id: {
                        guild_id: guildId,
                        user_id: newOwnerUserId,
                    },
                },
                data: { role: "LEADER" },
            });

            return { success: true as const };
        });

        if (!txResult.success) {
            return txResult;
        }

        revalidatePath("/guild");
        revalidatePath("/", "layout");
        return { success: true };
    } catch (error) {
        console.error("Erro ao transferir posse da guilda:", error);
        return { success: false, error: "Erro ao transferir posse da guilda." };
    }
}

/**
 * Exclui permanentemente a guilda quando o fundador for o único membro (e não for protegida).
 */
export async function deleteGuild(guildId: string) {
    const session = await auth();
    const currentUserId = session?.user?.id;
    if (!currentUserId) return { success: false, error: "Não autenticado." };

    if (!guildId?.trim()) {
        return { success: false, error: "ID da guilda inválido." };
    }

    try {
        const txResult = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;

            const guild = await tx.guild.findUnique({
                where: { id: guildId },
                select: {
                    id: true,
                    slug: true,
                    owner_id: true,
                    members: {
                        select: { user_id: true, role: true, is_active: true },
                    },
                },
            });

            if (!guild) {
                return { success: false as const, error: "Guilda não encontrada." };
            }

            const governance = validateDeleteGuildGovernance({
                ownerId: guild.owner_id,
                actorUserId: currentUserId,
                guildSlug: guild.slug,
                protectedSlugs: getFounderGuildSlugs(),
                members: guild.members.map((m) => ({
                    userId: m.user_id,
                    role: m.role,
                    isActive: m.is_active,
                })),
            });

            if (!governance.ok) {
                return { success: false as const, error: governance.error };
            }

            await tx.guild.delete({
                where: { id: guildId },
            });

            return { success: true as const };
        });

        if (!txResult.success) {
            return txResult;
        }

        const cookieStore = await cookies();
        clearActiveGuildCookieIfMatches(cookieStore, guildId);

        revalidatePath("/", "layout");
        revalidatePath("/guild");
        revalidatePath("/randomizer");
        return { success: true };
    } catch (error) {
        console.error("Erro ao excluir guilda:", error);
        return { success: false, error: "Erro ao excluir guilda." };
    }
}
