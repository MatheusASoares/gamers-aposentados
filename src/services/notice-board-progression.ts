import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { NoticeBoardDomainError } from "@/lib/notice-board-validation";
import {
    buildProgressQuestTypeWhere,
    resolveProgressQuestType,
} from "@/lib/quest-validation";

export type ContractWithUserProgress = Prisma.CampaignContractGetPayload<{
    include: { user_progresses: true };
}>;

/**
 * Garante que todos os contratos da campanha de um jogo possuam registros de progresso
 * para o usuário especificado e retorna a lista sincronizada em ordem sequencial.
 *
 * - Fast-path: uma única consulta quando não há contratos faltantes nem deadlock.
 * - Em progresso parcial ou ausência de contrato AVAILABLE, trava o usuário (FOR UPDATE),
 *   cria os faltantes com skipDuplicates e destrava o primeiro contrato não-concluído.
 * - Erros reais são logados e propagados (não engolidos silenciosamente).
 */
export async function ensureUserContractProgress(
    userId: string,
    gameId: string
): Promise<ContractWithUserProgress[]> {
    if (!userId || !gameId) return [];

    try {
        // 1. Leitura única (evita query duplicada no SSR de /board)
        const contracts = await prisma.campaignContract.findMany({
            where: { game_id: gameId },
            orderBy: { sequence_order: "asc" },
            include: {
                user_progresses: {
                    where: { user_id: userId },
                },
            },
        });

        if (contracts.length === 0) return [];

        const missingContracts = contracts.filter((c) => c.user_progresses.length === 0);
        const hasAvailable = contracts.some(
            (c) => c.user_progresses[0]?.status === "AVAILABLE"
        );
        const firstIncomplete = contracts.find(
            (c) => c.user_progresses[0]?.status !== "COMPLETED"
        );

        if (missingContracts.length === 0 && (hasAvailable || !firstIncomplete)) {
            return contracts;
        }

        // 2. Sincronização transacional com lock pessimista e recuperação de deadlock
        return await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

            const lockedContracts = await tx.campaignContract.findMany({
                where: { game_id: gameId },
                orderBy: { sequence_order: "asc" },
                include: {
                    user_progresses: {
                        where: { user_id: userId },
                    },
                },
            });

            if (lockedContracts.length === 0) return [];

            const lockedMissing = lockedContracts.filter(
                (c) => c.user_progresses.length === 0
            );
            const lockedHasAvailable = lockedContracts.some(
                (c) => c.user_progresses[0]?.status === "AVAILABLE"
            );
            const lockedFirstIncomplete = lockedContracts.find(
                (c) => c.user_progresses[0]?.status !== "COMPLETED"
            );

            if (lockedMissing.length > 0) {
                const unlockTargetId =
                    !lockedHasAvailable &&
                    lockedFirstIncomplete &&
                    lockedFirstIncomplete.user_progresses.length === 0
                        ? lockedFirstIncomplete.id
                        : null;

                await tx.campaignContractProgress.createMany({
                    data: lockedMissing.map((c) => ({
                        user_id: userId,
                        contract_id: c.id,
                        status:
                            c.id === unlockTargetId
                                ? ("AVAILABLE" as const)
                                : ("LOCKED" as const),
                    })),
                    skipDuplicates: true,
                });
            }

            if (
                !lockedHasAvailable &&
                lockedFirstIncomplete &&
                lockedFirstIncomplete.user_progresses.length > 0
            ) {
                await tx.campaignContractProgress.update({
                    where: { id: lockedFirstIncomplete.user_progresses[0].id },
                    data: { status: "AVAILABLE" },
                });
            }

            return await tx.campaignContract.findMany({
                where: { game_id: gameId },
                orderBy: { sequence_order: "asc" },
                include: {
                    user_progresses: {
                        where: { user_id: userId },
                    },
                },
            });
        });
    } catch (error) {
        console.error("Erro ao garantir progresso de contratos do usuário:", error);
        throw error;
    }
}

export async function completeContractForUser(params: {
    userId: string;
    contractProgressId: string;
}): Promise<{ isGameFinished: boolean }> {
    const { userId, contractProgressId } = params;

    return await prisma.$transaction(async (tx) => {
        // Lock pessimista por usuário para serializar conclusões/reversões concorrentes
        await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

        const currentProgress = await tx.campaignContractProgress.findUnique({
            where: { id: contractProgressId },
            select: {
                id: true,
                user_id: true,
                status: true,
                contract: {
                    select: {
                        id: true,
                        game_id: true,
                        sequence_order: true,
                        progress_percentage: true,
                    },
                },
            },
        });

        if (!currentProgress) {
            throw new NoticeBoardDomainError("Contrato não encontrado");
        }

        if (currentProgress.user_id !== userId) {
            throw new NoticeBoardDomainError(
                "Acesso negado: progresso de contrato pertence a outro usuário"
            );
        }

        if (currentProgress.status !== "AVAILABLE") {
            throw new NoticeBoardDomainError(
                "Este contrato não está disponível para ser completado"
            );
        }

        const gameId = currentProgress.contract.game_id;
        const completedPercentage = currentProgress.contract.progress_percentage;

        // A1-1 (A): exige GameProgress ativo (status === "ACTIVE")
        const gameProgress = await tx.gameProgress.findUnique({
            where: {
                user_id_game_id: {
                    user_id: userId,
                    game_id: gameId,
                },
            },
            select: {
                id: true,
                status: true,
            },
        });

        if (!gameProgress) {
            throw new NoticeBoardDomainError(
                "Você precisa iniciar ou entrar nesta quest antes de concluir contratos no mural."
            );
        }

        if (gameProgress.status === "DROPPED") {
            throw new NoticeBoardDomainError(
                "Não é possível concluir contratos de uma quest abandonada (DROPPED). Retome a quest primeiro."
            );
        }

        if (gameProgress.status === "COMPLETED") {
            throw new NoticeBoardDomainError(
                "Esta quest já está marcada como concluída."
            );
        }

        if (gameProgress.status !== "ACTIVE") {
            throw new NoticeBoardDomainError(
                "Apenas quests ativas podem ter contratos concluídos. Inicie a quest primeiro."
            );
        }

        // Guarda condicional no update do contrato
        const updatedContract = await tx.campaignContractProgress.updateMany({
            where: {
                id: contractProgressId,
                user_id: userId,
                status: "AVAILABLE",
            },
            data: { status: "COMPLETED" },
        });

        if (updatedContract.count !== 1) {
            throw new NoticeBoardDomainError(
                "Este contrato não está disponível para ser completado"
            );
        }

        const isGameFinished = completedPercentage === 100;
        await tx.gameProgress.update({
            where: { id: gameProgress.id },
            data: {
                progress_percentage: completedPercentage,
                status: isGameFinished ? "COMPLETED" : undefined,
                end_date: isGameFinished ? new Date() : undefined,
            },
        });

        // Destravar próximo contrato sem sobrescrever contratos já COMPLETED
        const nextContract = await tx.campaignContract.findFirst({
            where: {
                game_id: gameId,
                sequence_order: currentProgress.contract.sequence_order + 1,
            },
            select: { id: true },
        });

        if (nextContract) {
            const nextProgress = await tx.campaignContractProgress.findUnique({
                where: {
                    user_id_contract_id: {
                        user_id: userId,
                        contract_id: nextContract.id,
                    },
                },
                select: {
                    id: true,
                    status: true,
                },
            });

            if (!nextProgress) {
                await tx.campaignContractProgress.create({
                    data: {
                        user_id: userId,
                        contract_id: nextContract.id,
                        status: "AVAILABLE",
                    },
                });
            } else if (nextProgress.status === "LOCKED") {
                await tx.campaignContractProgress.update({
                    where: { id: nextProgress.id },
                    data: { status: "AVAILABLE" },
                });
            }
        }

        return { isGameFinished };
    });
}

export async function uncompleteContractForUser(params: {
    userId: string;
    contractProgressId: string;
    maxActiveQuests?: number;
}): Promise<{ isStillFinished: boolean; wasCompleted: boolean }> {
    const { userId, contractProgressId, maxActiveQuests } = params;

    return await prisma.$transaction(async (tx) => {
        // Lock pessimista por usuário para proteger a trava LIFO e os slots ativos
        await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

        const currentProgress = await tx.campaignContractProgress.findUnique({
            where: { id: contractProgressId },
            select: {
                id: true,
                user_id: true,
                status: true,
                contract: {
                    select: {
                        id: true,
                        game_id: true,
                        sequence_order: true,
                        progress_percentage: true,
                    },
                },
            },
        });

        if (!currentProgress) {
            throw new NoticeBoardDomainError("Contrato não encontrado");
        }

        if (currentProgress.user_id !== userId) {
            throw new NoticeBoardDomainError(
                "Acesso negado: progresso de contrato pertence a outro usuário"
            );
        }

        if (currentProgress.status !== "COMPLETED") {
            throw new NoticeBoardDomainError(
                "Este contrato não está concluído para ser desfeito"
            );
        }

        const gameId = currentProgress.contract.game_id;
        const currentOrder = currentProgress.contract.sequence_order;

        const gameProgress = await tx.gameProgress.findUnique({
            where: {
                user_id_game_id: {
                    user_id: userId,
                    game_id: gameId,
                },
            },
            select: {
                id: true,
                status: true,
                quest_type: true,
                end_date: true,
                game: {
                    select: {
                        quest_type: true,
                    },
                },
            },
        });

        if (!gameProgress) {
            throw new NoticeBoardDomainError(
                "Registro de progresso da quest não encontrado para desfazer este contrato."
            );
        }

        if (gameProgress.status === "DROPPED") {
            throw new NoticeBoardDomainError(
                "Não é possível desfazer contratos de uma quest abandonada (DROPPED). Retome a quest primeiro."
            );
        }

        if (gameProgress.status !== "ACTIVE" && gameProgress.status !== "COMPLETED") {
            throw new NoticeBoardDomainError(
                "Não é possível desfazer contratos para o status atual desta quest."
            );
        }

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
            select: {
                contract: {
                    select: {
                        sequence_order: true,
                    },
                },
            },
            orderBy: {
                contract: { sequence_order: "desc" },
            },
        });

        if (laterCompleted) {
            throw new NoticeBoardDomainError(
                `Não é possível desfazer este contrato enquanto contratos posteriores (#${laterCompleted.contract.sequence_order}) estiverem concluídos. Desfaça os contratos posteriores primeiro.`
            );
        }

        const highestRemainingCompleted = await tx.campaignContractProgress.findFirst({
            where: {
                id: { not: contractProgressId },
                user_id: userId,
                status: "COMPLETED",
                contract: {
                    game_id: gameId,
                },
            },
            select: {
                contract: {
                    select: {
                        progress_percentage: true,
                    },
                },
            },
            orderBy: {
                contract: {
                    sequence_order: "desc",
                },
            },
        });

        const newPercentage =
            highestRemainingCompleted?.contract.progress_percentage ?? 0;
        const wasCompleted = gameProgress.status === "COMPLETED";
        const isStillFinished = newPercentage === 100;

        // A1-2 (A): ao reverter COMPLETED -> ACTIVE, validar slot da categoria e teto max_active_quests
        if (wasCompleted && !isStillFinished) {
            const effectiveQuestType = resolveProgressQuestType({
                quest_type: gameProgress.quest_type,
                game: gameProgress.game,
            });

            const activeInSameCategory = await tx.gameProgress.findFirst({
                where: {
                    user_id: userId,
                    status: "ACTIVE",
                    game_id: { not: gameId },
                    ...buildProgressQuestTypeWhere(effectiveQuestType),
                },
                select: {
                    game: {
                        select: {
                            title: true,
                        },
                    },
                },
            });

            if (activeInSameCategory) {
                const categoryLabel =
                    effectiveQuestType === "MAIN_QUEST" ? "Main Quest" : "Side Quest";
                throw new NoticeBoardDomainError(
                    `Não é possível reverter esta quest para ativa porque você já possui a ${categoryLabel} "${activeInSameCategory.game.title}" ocupando o slot.`
                );
            }

            const effectiveMaxActive = Math.max(1, maxActiveQuests ?? 2);
            const activeTotalCount = await tx.gameProgress.count({
                where: {
                    user_id: userId,
                    status: "ACTIVE",
                    game_id: { not: gameId },
                },
            });

            if (activeTotalCount >= effectiveMaxActive) {
                throw new NoticeBoardDomainError(
                    `Não é possível reverter esta quest para ativa porque você já atingiu o limite de ${effectiveMaxActive} quest(s) ativa(s) da sua guilda.`
                );
            }
        }

        // Guarda condicional no update do contrato
        const revertedContract = await tx.campaignContractProgress.updateMany({
            where: {
                id: contractProgressId,
                user_id: userId,
                status: "COMPLETED",
            },
            data: { status: "AVAILABLE" },
        });

        if (revertedContract.count !== 1) {
            throw new NoticeBoardDomainError(
                "Este contrato não está concluído para ser desfeito"
            );
        }

        await tx.gameProgress.update({
            where: { id: gameProgress.id },
            data: {
                progress_percentage: newPercentage,
                status: isStillFinished ? "COMPLETED" : "ACTIVE",
                end_date: isStillFinished ? gameProgress.end_date : null,
            },
        });

        // Bloquear (LOCKED) o próximo contrato se ele estiver AVAILABLE
        const nextContract = await tx.campaignContract.findFirst({
            where: {
                game_id: gameId,
                sequence_order: currentOrder + 1,
            },
            select: { id: true },
        });

        if (nextContract) {
            await tx.campaignContractProgress.updateMany({
                where: {
                    user_id: userId,
                    contract_id: nextContract.id,
                    status: "AVAILABLE",
                },
                data: { status: "LOCKED" },
            });
        }

        return { isStillFinished, wasCompleted };
    });
}
