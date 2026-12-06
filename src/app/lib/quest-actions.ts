"use server";

import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

import { recalculateUserXPAndLevel } from "@/app/lib/xp-engine";
import { recalculateUserGuildsXPAndLevelCore as recalculateUserGuildsXPAndLevel } from "@/lib/guild-gamification-sync";
import { ensureUserContractProgress } from "@/services/notice-board-progression";
import {
    updateQuestProgressSchema,
    resolveProgressQuestType,
    buildProgressQuestTypeWhere,
} from "@/lib/quest-validation";

export async function updateQuestProgress(
    gameId: string,
    percentage: number,
): Promise<{ success: boolean; error?: string }> {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Unauthorized" };

    const validation = updateQuestProgressSchema.safeParse({ gameId, percentage });
    if (!validation.success) {
        return {
            success: false,
            error: validation.error.issues[0]?.message || "Dados de progresso inválidos.",
        };
    }

    const { gameId: validGameId, percentage: validPercentage } = validation.data;

    try {
        const result = await prisma.$transaction(async (tx) => {
            const isCompleted = validPercentage === 100;

            await tx.gameProgress.upsert({
                where: {
                    user_id_game_id: {
                        user_id: session.user.id,
                        game_id: validGameId,
                    },
                },
                update: {
                    progress_percentage: validPercentage,
                    ...(isCompleted
                        ? { status: "COMPLETED", end_date: new Date() }
                        : { status: "ACTIVE", end_date: null }),
                },
                create: {
                    user_id: session.user.id,
                    game_id: validGameId,
                    progress_percentage: validPercentage,
                    status: isCompleted ? "COMPLETED" : "ACTIVE",
                    start_date: new Date(),
                    end_date: isCompleted ? new Date() : null,
                },
            });

            return { success: true };
        });

        await recalculateUserXPAndLevel(session.user.id);
        await recalculateUserGuildsXPAndLevel(session.user.id);

        revalidatePath("/");
        revalidatePath("/quests");
        revalidatePath("/reviews");
        revalidatePath("/guild");
        revalidatePath("/profile");
        revalidatePath("/board");
        return result;
    } catch (e: unknown) {
        console.error("Error updating progress:", e);
        return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
}

export async function completeQuest(gameId: string): Promise<{ success: boolean; error?: string }> {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Unauthorized" };

    try {
        const result = await prisma.$transaction(async (tx) => {
            await tx.gameProgress.upsert({
                where: {
                    user_id_game_id: {
                        user_id: session.user.id,
                        game_id: gameId,
                    },
                },
                update: {
                    progress_percentage: 100,
                    status: "COMPLETED",
                    end_date: new Date(),
                },
                create: {
                    user_id: session.user.id,
                    game_id: gameId,
                    progress_percentage: 100,
                    status: "COMPLETED",
                    start_date: new Date(),
                    end_date: new Date(),
                },
            });

            return { success: true };
        });

        await recalculateUserXPAndLevel(session.user.id);
        await recalculateUserGuildsXPAndLevel(session.user.id);

        revalidatePath("/");
        revalidatePath("/quests");
        revalidatePath("/reviews");
        revalidatePath("/guild");
        revalidatePath("/profile");
        revalidatePath("/board");
        return result;
    } catch (e: unknown) {
        console.error("Error completing quest:", e);
        return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
}

import { isGuildMaster } from "@/lib/permissions";

export async function dropQuest(gameId: string): Promise<{ success: boolean; error?: string }> {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Unauthorized" };

    try {
        const result = await prisma.$transaction(async (tx) => {
            const user = await tx.user.findUnique({
                where: { id: session.user.id },
            });

            const existing = await tx.gameProgress.findUnique({
                where: {
                    user_id_game_id: {
                        user_id: session.user.id,
                        game_id: gameId,
                    },
                },
            });

            const progressPct = existing ? existing.progress_percentage : 0;

            if (existing) {
                if (existing.status === "DROPPED") {
                    return { success: true };
                }
                await tx.gameProgress.update({
                    where: { id: existing.id },
                    data: {
                        status: "DROPPED",
                        end_date: new Date(),
                    },
                });
            } else {
                await tx.gameProgress.create({
                    data: {
                        user_id: session.user.id,
                        game_id: gameId,
                        status: "DROPPED",
                        start_date: new Date(),
                        end_date: new Date(),
                    },
                });
            }

            // Se for MEMBER e abandonar com progresso menor que 20%, aplicar penalidade de 7 dias de cooldown para IA
            if (user && !isGuildMaster(user) && progressPct < 20) {
                const cooldownDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
                await tx.user.update({
                    where: { id: user.id },
                    data: {
                        ai_cooldown_until: cooldownDate,
                    },
                });
            }

            return { success: true };
        });

        await recalculateUserXPAndLevel(session.user.id);
        await recalculateUserGuildsXPAndLevel(session.user.id);

        revalidatePath("/");
        revalidatePath("/quests");
        revalidatePath("/reviews");
        revalidatePath("/guild");
        revalidatePath("/profile");
        revalidatePath("/board");
        return result;
    } catch (e: unknown) {
        console.error("Error dropping quest:", e);
        return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
}

// Verifica se podemos sortear de novo (Regra 2 da Pool: Só pode rolar se nenhum membro ativo tiver a quest aberta)
export async function getRandomizerStatus(
    questType: "MAIN_QUEST" | "SIDE_QUEST",
    targetGuildId?: string
) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return { locked: true, message: "Usuário não autenticado." };
        }

        let guildId = targetGuildId;
        if (!guildId) {
            try {
                const { getActiveGuild } = await import("@/app/lib/guild-actions");
                const activeGuild = await getActiveGuild();
                guildId = activeGuild?.id;
            } catch {
                // Fallback se executado fora do ciclo de requisição
            }
        }

        // Se o usuário não possui guilda ativa selecionada, não há guilda para travar
        if (!guildId) {
            return { locked: false };
        }

        const membership = await prisma.guildMember.findUnique({
            where: { guild_id_user_id: { guild_id: guildId, user_id: session.user.id } },
            select: { id: true },
        });
        if (!membership) {
            return { locked: true, message: "Acesso negado à guilda solicitada." };
        }

        const guildObj = await prisma.guild.findUnique({
            where: { id: guildId },
            select: { slug: true },
        });
        const isFounderGuild = Boolean(
            guildObj?.slug && ["fundadores", "aposentados"].includes(guildObj.slug),
        );

        // Acha qual é o jogo atual da quest type selecionada na guilda (pegamos da pool com vencedor mais recente)
        const lastPool = await prisma.pool.findFirst({
            where: {
                ...(isFounderGuild
                    ? { OR: [{ guild_id: guildId }, { guild_id: null }] }
                    : { guild_id: guildId }),
                type: questType,
                winner_game_id: { not: null },
            },
            orderBy: { created_at: "desc" },
        });

        if (!lastPool || !lastPool.winner_game_id) {
            return { locked: false };
        }

        const activeGameId = lastPool.winner_game_id;

        // Obter membros ativos da guilda
        const activeMembers = await prisma.guildMember.findMany({
            where: { guild_id: guildId, is_active: true },
            select: { user_id: true },
        });
        const activeUserIds = activeMembers.map((m) => m.user_id);

        // Se a guilda não possui membros ativos, o sorteador não é travado
        if (activeUserIds.length === 0) {
            return { locked: false };
        }

        // Verifica se algum membro ativo ainda está com esse jogo ACTIVE
        const activeProgresses = await prisma.gameProgress.findMany({
            where: {
                game_id: activeGameId,
                status: "ACTIVE",
                user_id: { in: activeUserIds },
            },
            include: { user: true },
        });

        if (activeProgresses.length > 0) {
            const usersPending = activeProgresses
                .map((p) => p.user.name || p.user.username || "Alguém")
                .join(" e ");

            return {
                locked: true,
                message: `O jogo atual da quest ainda está aberto para: ${usersPending}. Eles precisam Drop ou Completar antes de um novo sorteio.`,
            };
        }

        return { locked: false };
    } catch (e) {
        console.error("Erro ao validar status do Randomizer:", e);
        return { locked: true, message: "Erro de validação do banco." };
    }
}

export async function joinQuest(gameId: string): Promise<{ success: boolean; error?: string }> {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Unauthorized" };

    try {
        const result = await prisma.$transaction(async (tx) => {
            const existing = await tx.gameProgress.findUnique({
                where: {
                    user_id_game_id: {
                        user_id: session.user.id,
                        game_id: gameId,
                    },
                },
            });

            if (existing) {
                // Clique duplo concorrente: se já for active, considera sucesso sem duplicar
                if (existing.status === "ACTIVE") {
                    return { success: true };
                }

                // Regra 2: "Se o jogo for completed por 1 player ele nao pode participar de quest novamente"
                if (existing.status === "COMPLETED") {
                    return { success: false, error: "Este jogo já foi concluído e não pode ser jogado novamente." };
                }

                // Se o jogo está no status inicial de sugestão/sorteio (SUGGESTED), permite iniciar diretamente!
                if (existing.status === "SUGGESTED") {
                    await tx.gameProgress.update({
                        where: { id: existing.id },
                        data: {
                            status: "ACTIVE",
                            progress_percentage: 0,
                            start_date: new Date(),
                            end_date: null,
                        },
                    });
                    return { success: true };
                }

                // Regra 2.1: "se ele for dropped por todos os membros ativos da guilda, pode participar novamente"
                let targetUserIds: string[] = [];
                try {
                    const { getActiveGuild } = await import("@/app/lib/guild-actions");
                    const activeGuild = await getActiveGuild();
                    if (activeGuild?.id) {
                        const activeMembers = await tx.guildMember.findMany({
                            where: { guild_id: activeGuild.id, is_active: true },
                            select: { user_id: true },
                        });
                        targetUserIds = activeMembers.map((m) => m.user_id);
                    }
                } catch {
                    // Fallback
                }

                if (targetUserIds.length === 0) {
                    targetUserIds = [session.user.id];
                }

                const allProgresses = await tx.gameProgress.findMany({
                    where: {
                        game_id: gameId,
                        user_id: { in: targetUserIds },
                    },
                });

                const droppedCount = allProgresses.filter((p) => p.status === "DROPPED").length;
                if (droppedCount >= targetUserIds.length) {
                    await tx.gameProgress.update({
                        where: { id: existing.id },
                        data: {
                            status: "ACTIVE",
                            progress_percentage: 0,
                            start_date: new Date(),
                            end_date: null,
                        },
                    });
                    return { success: true };
                } else {
                    return {
                        success: false,
                        error: "Este jogo não pode ser iniciado porque não foi abandonado (dropped) por todos os membros ativos da guilda.",
                    };
                }
            }

            await tx.gameProgress.create({
                data: {
                    user_id: session.user.id,
                    game_id: gameId,
                    status: "ACTIVE",
                    progress_percentage: 0,
                    start_date: new Date(),
                },
            });
            return { success: true };
        });

        revalidatePath("/");
        return result;
    } catch (e: unknown) {
        console.error("Error joining quest:", e);
        return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
}

export async function resumeDroppedQuest(gameId: string): Promise<{ success: boolean; error?: string }> {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Unauthorized" };

    try {
        const result = await prisma.$transaction(async (tx) => {
            const game = await tx.game.findUnique({
                where: { id: gameId },
            });
            if (!game) {
                return { success: false, error: "Jogo não encontrado." };
            }

            const existing = await tx.gameProgress.findUnique({
                where: {
                    user_id_game_id: {
                        user_id: session.user.id,
                        game_id: gameId,
                    },
                },
            });

            if (!existing) {
                return { success: false, error: "Registro de progresso não encontrado para este jogo." };
            }

            if (existing.status === "ACTIVE") {
                return { success: true };
            }

            if (existing.status === "COMPLETED") {
                return { success: false, error: "Este jogo já foi concluído e não pode ser retomado." };
            }

            if (existing.status !== "DROPPED") {
                return { success: false, error: "Apenas jogos abandonados (dropped) podem ser retomados." };
            }

            const effectiveQuestType = resolveProgressQuestType({
                quest_type: existing.quest_type,
                game,
            });

            // Verificar se o usuário já possui outro jogo ACTIVE na mesma categoria (MAIN_QUEST ou SIDE_QUEST)
            const activeQuestsInCategory = await tx.gameProgress.findMany({
                where: {
                    user_id: session.user.id,
                    status: "ACTIVE",
                    ...buildProgressQuestTypeWhere(effectiveQuestType),
                },
                include: { game: true },
            });

            if (activeQuestsInCategory.length > 0) {
                const activeTitle = activeQuestsInCategory[0].game.title;
                const categoryLabel = effectiveQuestType === "MAIN_QUEST" ? "Main Quest" : "Side Quest";
                return {
                    success: false,
                    error: `Você já possui a ${categoryLabel} "${activeTitle}" ativa. Conclua ou pause antes de retomar outra.`,
                };
            }

            // Atualiza o progresso para ACTIVE, limpando end_date e mantendo progress_percentage
            await tx.gameProgress.update({
                where: { id: existing.id },
                data: {
                    status: "ACTIVE",
                    end_date: null,
                    start_date: new Date(),
                },
            });

            return { success: true };
        });

        if (result.success) {
            await ensureUserContractProgress(session.user.id, gameId);
            revalidatePath("/");
            revalidatePath("/quests");
            revalidatePath("/board");
            revalidatePath("/reviews");
        }

        return result;
    } catch (e: unknown) {
        console.error("Error resuming quest:", e);
        return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
}

