"use server";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { isRandomizerPlayer, RANDOMIZER_PLAYER_EMAILS } from "@/lib/randomizer-players";
import { isGuildMaster } from "@/lib/permissions";
import { generateContractsForGame } from "@/services/notice-board-service";
import { recalculateUserXPAndLevel } from "@/app/lib/xp-engine";
import {
    recalculateGuildsXPForUsersCore as recalculateGuildsXPForUsers,
    recalculateUserGuildsXPAndLevelCore as recalculateUserGuildsXPAndLevel,
} from "@/lib/guild-gamification-sync";
import { ensureUserContractProgress } from "@/services/notice-board-progression";
import { getActiveGuild } from "@/app/lib/guild-actions";

export { ensureUserContractProgress };

export async function generateNoticeBoardAction(gameId: string) {
    const session = await auth();

    if (!session?.user?.id || !session.user.email) {
        return { success: false, error: "Usuário não autenticado" };
    }

    let tokenReserved = false;

    try {
        const game = await prisma.game.findUnique({
            where: { id: gameId },
        });

        if (!game) {
            return { success: false, error: "Jogo não encontrado" };
        }

        // 1. VERIFICAÇÃO DE CACHE GLOBAL (Custo R$ 0,00 se o jogo já possui mural gerado no banco)
        const existingContracts = await prisma.campaignContract.findMany({
            where: { game_id: gameId },
            orderBy: { sequence_order: "asc" },
        });

        if (existingContracts.length > 0) {
            await ensureUserContractProgress(session.user.id, gameId);
            revalidatePath("/");
            revalidatePath("/board");
            return { success: true, cached: true };
        }

        // 2. VERIFICAÇÃO DE PERMISSÕES, TOKENS E COOLDOWN PARA MEMBROS (COM RESERVA ATÔMICA)
        const user = await prisma.user.findUnique({
            where: { id: session.user.id },
        });

        if (!user) {
            return { success: false, error: "Usuário não encontrado no sistema" };
        }

        const isGM = isGuildMaster(user);

        if (!isGM) {
            const now = new Date();
            const lastReset = user.last_token_reset ? new Date(user.last_token_reset) : now;

            // Reset mensal automático de tokens (somente se ainda não foi resetado neste mês)
            if (now.getMonth() !== lastReset.getMonth() || now.getFullYear() !== lastReset.getFullYear()) {
                await prisma.user.update({
                    where: { id: user.id },
                    data: {
                        notice_board_tokens: 2,
                        last_token_reset: now,
                    },
                });
            }

            // Reserva atômica de 1 token ANTES da chamada lenta de IA (impede saldo negativo em chamadas concorrentes)
            const reserved = await prisma.user.updateMany({
                where: {
                    id: user.id,
                    notice_board_tokens: { gt: 0 },
                    OR: [
                        { ai_cooldown_until: null },
                        { ai_cooldown_until: { lte: now } },
                    ],
                },
                data: {
                    notice_board_tokens: { decrement: 1 },
                },
            });

            if (reserved.count === 0) {
                const freshUser = await prisma.user.findUnique({
                    where: { id: user.id },
                    select: { ai_cooldown_until: true, notice_board_tokens: true },
                });

                if (freshUser?.ai_cooldown_until && new Date(freshUser.ai_cooldown_until) > now) {
                    const diffDays = Math.ceil(
                        (new Date(freshUser.ai_cooldown_until).getTime() - now.getTime()) /
                            (1000 * 60 * 60 * 24),
                    );
                    return {
                        success: false,
                        error: `Você está em cooldown por ter abandonado uma quest recentemente com pouco progresso. A geração por IA estará liberada em ${diffDays} dia(s). Você pode utilizar a Trilha Manual gratuitamente a qualquer momento!`,
                    };
                }

                return {
                    success: false,
                    error: "Você atingiu o limite de 2 gerações de Mural por IA este mês. Utilize a Trilha Manual ou aguarde a renovação mensal dos tokens!",
                };
            }

            tokenReserved = true;
        }

        // 3. GERAÇÃO DOS CONTRATOS VIA IA (OpenAI / DeepSeek / Gemini)
        const generatedContracts = await generateContractsForGame({
            title: game.title,
            quest_type: game.quest_type,
            platform: game.platform,
            hltb_time: game.hltb_time,
        });

        // Buscar usuários fundadores ou da guilda ativa
        const activeGuild = await getActiveGuild();
        const activeUsers = activeGuild && activeGuild.members.length > 0
            ? await prisma.user.findMany({ where: { id: { in: activeGuild.members.map((m) => m.userId) } } })
            : isGM
                ? await prisma.user.findMany({
                      where: { email: { in: RANDOMIZER_PLAYER_EMAILS } },
                  })
                : [user];

        await prisma.$transaction(async (tx) => {
            // Criar contratos
            const dbContracts = await tx.campaignContract.createManyAndReturn({
                data: generatedContracts.map((contract) => ({
                    game_id: gameId,
                    guild_id: activeGuild?.id || null,
                    sequence_order: contract.sequence_order,
                    title: contract.title,
                    objective: contract.objective,
                    daily_atomic_quest: "",
                    progress_percentage: contract.progress_percentage,
                })),
            });

            // Inicializar o progresso de contratos para os usuários participantes
            const progressData = [];
            for (const u of activeUsers) {
                for (const contract of dbContracts) {
                    progressData.push({
                        user_id: u.id,
                        contract_id: contract.id,
                        status: contract.sequence_order === 1 ? ("AVAILABLE" as const) : ("LOCKED" as const),
                    });
                }
            }

            if (progressData.length > 0) {
                await tx.campaignContractProgress.createMany({
                    data: progressData,
                    skipDuplicates: true,
                });
            }
        });

        revalidatePath("/");
        revalidatePath("/board");
        return { success: true };
    } catch (err: unknown) {
        // Estorno automático do token reservado se a IA falhar ou se houver colisão concorrente
        if (tokenReserved) {
            try {
                await prisma.user.update({
                    where: { id: session.user.id },
                    data: { notice_board_tokens: { increment: 1 } },
                });
            } catch (refundErr) {
                console.error("Erro ao estornar token do Notice Board:", refundErr);
            }
        }

        // Recuperação graciosa em caso de geração simultânea do mesmo jogo (P2002)
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
            await ensureUserContractProgress(session.user.id, gameId);
            revalidatePath("/");
            revalidatePath("/board");
            return { success: true, cached: true };
        }

        console.error("Erro ao gerar mural de contratos:", err);
        return {
            success: false,
            error: err instanceof Error ? err.message : "Erro desconhecido ao gerar contratos",
        };
    }
}

/**
 * Cria uma trilha manual/clássica de 4 capítulos para qualquer jogo sem nenhum consumo de IA ou tokens.
 */
export async function generateManualNoticeBoardAction(gameId: string) {
    const session = await auth();

    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    try {
        const game = await prisma.game.findUnique({
            where: { id: gameId },
        });

        if (!game) {
            return { success: false, error: "Jogo não encontrado" };
        }

        const existingContracts = await prisma.campaignContract.findMany({
            where: { game_id: gameId },
        });

        if (existingContracts.length > 0) {
            await ensureUserContractProgress(session.user.id, gameId);
            revalidatePath("/");
            revalidatePath("/board");
            return { success: true, cached: true };
        }

        const activeGuild = await getActiveGuild();

        const defaultMilestones = [
            { sequence_order: 1, title: "Capítulo 1: O Início da Jornada", objective: "Explorar a introdução do jogo e completar os primeiros 25% da campanha.", progress_percentage: 25 },
            { sequence_order: 2, title: "Capítulo 2: Enfrentando os Desafios", objective: "Avançar na história principal até atingir 50% de conclusão.", progress_percentage: 50 },
            { sequence_order: 3, title: "Capítulo 3: A Reta Final", objective: "Superar os grandes obstáculos e alcançar 75% da campanha.", progress_percentage: 75 },
            { sequence_order: 4, title: "Capítulo 4: O Clímax & Conclusão", objective: "Vencer o confronto final e concluir 100% da campanha principal.", progress_percentage: 100 },
        ];

        await prisma.$transaction(async (tx) => {
            const dbContracts = await tx.campaignContract.createManyAndReturn({
                data: defaultMilestones.map((m) => ({
                    game_id: gameId,
                    guild_id: activeGuild?.id || null,
                    sequence_order: m.sequence_order,
                    title: m.title,
                    objective: m.objective,
                    daily_atomic_quest: "",
                    progress_percentage: m.progress_percentage,
                })),
            });

            const progressData = dbContracts.map((contract) => ({
                user_id: session.user.id,
                contract_id: contract.id,
                status: contract.sequence_order === 1 ? ("AVAILABLE" as const) : ("LOCKED" as const),
            }));

            await tx.campaignContractProgress.createMany({
                data: progressData,
                skipDuplicates: true,
            });
        });

        revalidatePath("/");
        revalidatePath("/board");
        return { success: true };
    } catch (error) {
        console.error("Erro em generateManualNoticeBoardAction:", error);
        return { success: false, error: "Falha ao criar trilha manual." };
    }
}

export async function clearNoticeBoardAction(gameId: string) {
    const session = await auth();

    if (!session?.user?.id || !session.user.email) {
        return { success: false, error: "Usuário não autenticado" };
    }

    if (!isRandomizerPlayer(session.user.email)) {
        return { success: false, error: "Acesso negado: apenas jogadores autorizados podem limpar o Notice Board" };
    }

    try {
        const affectedProgresses = await prisma.campaignContractProgress.findMany({
            where: {
                status: "COMPLETED",
                contract: { game_id: gameId },
            },
            select: { user_id: true },
            distinct: ["user_id"],
        });
        const affectedUserIds = affectedProgresses.map((p) => p.user_id);

        const activeGuild = await getActiveGuild();
        const targetActiveUserIds =
            activeGuild && activeGuild.members.length > 0
                ? activeGuild.members.map((m) => m.userId)
                : [session.user.id];

        await prisma.$transaction(async (tx) => {
            await tx.campaignContract.deleteMany({
                where: { game_id: gameId },
            });

            // Reset progress_percentage to 0 only for ACTIVE quests of the active guild members
            await tx.gameProgress.updateMany({
                where: {
                    game_id: gameId,
                    status: "ACTIVE",
                    user_id: { in: targetActiveUserIds },
                },
                data: { progress_percentage: 0 },
            });
        });

        if (affectedUserIds.length > 0) {
            await recalculateGuildsXPForUsers(affectedUserIds);
        }

        revalidatePath("/");
        revalidatePath("/board");
        revalidatePath("/quests");
        revalidatePath("/profile");
        revalidatePath("/guild");
        return { success: true };
    } catch (error) {
        console.error("Erro em clearNoticeBoardAction:", error);
        const errorMessage = error instanceof Error ? error.message : "Desconhecido";
        return { success: false, error: "Falha ao limpar contratos: " + errorMessage };
    }
}


export async function completeContractAction(contractProgressId: string) {
    const session = await auth();

    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    const userId = session.user.id;

    try {
        const result = await prisma.$transaction(async (tx) => {
            // 1. Localizar o progresso do contrato do usuário
            const currentProgress = await tx.campaignContractProgress.findUnique({
                where: { id: contractProgressId },
                include: {
                    contract: true,
                },
            });

            if (!currentProgress) {
                throw new Error("Contrato não encontrado");
            }

            if (currentProgress.user_id !== userId) {
                throw new Error("Acesso negado: progresso de contrato pertence a outro usuário");
            }

            if (currentProgress.status !== "AVAILABLE") {
                throw new Error("Este contrato não está disponível para ser completado");
            }

            // 2. Marcar como completo
            await tx.campaignContractProgress.update({
                where: { id: contractProgressId },
                data: { status: "COMPLETED" },
            });

            const gameId = currentProgress.contract.game_id;
            const completedPercentage = currentProgress.contract.progress_percentage;

            // 3. Atualizar a porcentagem de progresso do jogo do usuário (GameProgress)
            const gameProgress = await tx.gameProgress.findUnique({
                where: {
                    user_id_game_id: {
                        user_id: userId,
                        game_id: gameId,
                    },
                },
            });

            let isGameFinished = false;
            if (gameProgress) {
                isGameFinished = completedPercentage === 100;
                await tx.gameProgress.update({
                    where: { id: gameProgress.id },
                    data: {
                        progress_percentage: completedPercentage,
                        status: isGameFinished ? "COMPLETED" : undefined,
                        end_date: isGameFinished ? new Date() : undefined,
                    },
                });
            }

            // 4. Destravar o próximo contrato na sequência se existir
            const nextContract = await tx.campaignContract.findFirst({
                where: {
                    game_id: gameId,
                    sequence_order: currentProgress.contract.sequence_order + 1,
                },
            });

            if (nextContract) {
                await tx.campaignContractProgress.upsert({
                    where: {
                        user_id_contract_id: {
                            user_id: userId,
                            contract_id: nextContract.id,
                        },
                    },
                    update: { status: "AVAILABLE" },
                    create: {
                        user_id: userId,
                        contract_id: nextContract.id,
                        status: "AVAILABLE",
                    },
                });
            }

            return { success: true, isGameFinished };
        });

        if (result.isGameFinished) {
            await recalculateUserXPAndLevel(userId);
        }
        await recalculateUserGuildsXPAndLevel(userId);

        revalidatePath("/");
        revalidatePath("/board");
        revalidatePath("/quests");
        revalidatePath("/profile");
        revalidatePath("/guild");
        return { success: true };
    } catch (error) {
        console.error("Erro em completeContractAction:", error);
        const errorMessage = error instanceof Error ? error.message : "Desconhecido";
        return { success: false, error: "Falha ao completar contrato: " + errorMessage };
    }
}

export async function uncompleteContractAction(contractProgressId: string) {
    const session = await auth();

    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    const userId = session.user.id;

    try {
        const result = await prisma.$transaction(async (tx) => {
            // 1. Localizar o progresso do contrato do usuário
            const currentProgress = await tx.campaignContractProgress.findUnique({
                where: { id: contractProgressId },
                include: {
                    contract: true,
                },
            });

            if (!currentProgress) {
                throw new Error("Contrato não encontrado");
            }

            if (currentProgress.user_id !== userId) {
                throw new Error("Acesso negado: progresso de contrato pertence a outro usuário");
            }

            if (currentProgress.status !== "COMPLETED") {
                throw new Error("Este contrato não está concluído para ser desfeito");
            }

            const gameId = currentProgress.contract.game_id;
            const currentOrder = currentProgress.contract.sequence_order;

            // Trava LIFO: impedir desfazer contrato anterior enquanto houver posteriores concluídos
            const laterCompleted = await tx.campaignContractProgress.findFirst({
                where: {
                    user_id: userId,
                    status: "COMPLETED",
                    contract: {
                        game_id: gameId,
                        sequence_order: { gt: currentOrder },
                    },
                },
                include: {
                    contract: { select: { sequence_order: true } },
                },
                orderBy: {
                    contract: { sequence_order: "desc" },
                },
            });

            if (laterCompleted) {
                throw new Error(
                    `Não é possível desfazer este contrato enquanto contratos posteriores (#${laterCompleted.contract.sequence_order}) estiverem concluídos. Desfaça os contratos posteriores primeiro.`,
                );
            }

            // 2. Colocar o contrato atual de volta como "AVAILABLE"
            await tx.campaignContractProgress.update({
                where: { id: contractProgressId },
                data: { status: "AVAILABLE" },
            });

            // 3. Buscar outros contratos COMPLETED deste jogo para este usuário
            const otherCompletedProgresses = await tx.campaignContractProgress.findMany({
                where: {
                    user_id: userId,
                    status: "COMPLETED",
                    contract: {
                        game_id: gameId,
                    },
                },
                include: {
                    contract: true,
                },
                orderBy: {
                    contract: {
                        sequence_order: "desc",
                    },
                },
            });

            // Calcular nova porcentagem baseada no maior contrato ainda concluído
            const newPercentage = otherCompletedProgresses.length > 0
                ? otherCompletedProgresses[0].contract.progress_percentage
                : 0;

            // 4. Atualizar o progresso do jogo (GameProgress)
            const gameProgress = await tx.gameProgress.findUnique({
                where: {
                    user_id_game_id: {
                        user_id: userId,
                        game_id: gameId,
                    },
                },
            });

            let isStillFinished = false;
            if (gameProgress) {
                isStillFinished = newPercentage === 100;
                await tx.gameProgress.update({
                    where: { id: gameProgress.id },
                    data: {
                        progress_percentage: newPercentage,
                        status: isStillFinished ? "COMPLETED" : "ACTIVE",
                        end_date: isStillFinished ? gameProgress.end_date : null,
                    },
                });
            }

            // 5. Bloquear (LOCKED) o próximo contrato se ele estiver como "AVAILABLE" e não concluído
            const nextContract = await tx.campaignContract.findFirst({
                where: {
                    game_id: gameId,
                    sequence_order: currentOrder + 1,
                },
            });

            if (nextContract) {
                const nextProgress = await tx.campaignContractProgress.findUnique({
                    where: {
                        user_id_contract_id: {
                            user_id: userId,
                            contract_id: nextContract.id,
                        },
                    },
                });

                if (nextProgress && nextProgress.status === "AVAILABLE") {
                    await tx.campaignContractProgress.update({
                        where: { id: nextProgress.id },
                        data: { status: "LOCKED" },
                    });
                }
            }

            const wasCompleted = gameProgress?.status === "COMPLETED";
            return { success: true, isStillFinished, wasCompleted };
        });

        if (result.wasCompleted && !result.isStillFinished) {
            await recalculateUserXPAndLevel(userId);
        }
        await recalculateUserGuildsXPAndLevel(userId);

        revalidatePath("/");
        revalidatePath("/board");
        revalidatePath("/quests");
        revalidatePath("/profile");
        revalidatePath("/guild");
        return { success: true };
    } catch (error) {
        console.error("Erro em uncompleteContractAction:", error);
        const errorMessage = error instanceof Error ? error.message : "Desconhecido";
        return { success: false, error: "Falha ao desfazer compleção: " + errorMessage };
    }
}

