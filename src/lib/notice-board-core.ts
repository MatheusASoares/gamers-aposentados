import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isGuildMaster } from "@/lib/permissions";
import { ensureUserContractProgress } from "@/services/notice-board-progression";
import {
    NoticeBoardDomainError,
    canUserClearNoticeBoard,
    getSafeNoticeBoardErrorMessage,
    parseNoticeBoardGameId,
    type GeneratedContract,
    type NoticeBoardActionResult,
} from "@/lib/notice-board-validation";

export type { NoticeBoardActionResult };

export interface NoticeBoardActiveGuildContext {
    id: string;
    myRole: "LEADER" | "MEMBER";
    myIsActive: boolean;
    members: Array<{ userId: string }>;
}

export type NoticeBoardContractGenerator = (game: {
    title: string;
    quest_type: string;
    platform?: string | null;
    hltb_time?: number | null;
}) => Promise<GeneratedContract[]>;

const inFlightGameLocks = new Map<string, Promise<void>>();

/**
 * In-process per-gameId mutex to coalesce concurrent requests inside the same Node instance
 * before opening competing transactions. Cross-instance safety is enforced by pg_advisory_xact_lock.
 */
export async function withInFlightGameLock<T>(gameId: string, fn: () => Promise<T>): Promise<T> {
    const previous = inFlightGameLocks.get(gameId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
        release = resolve;
    });
    const chained = previous.then(() => gate);
    inFlightGameLocks.set(gameId, chained);

    await previous;
    try {
        return await fn();
    } finally {
        release();
        if (inFlightGameLocks.get(gameId) === chained) {
            inFlightGameLocks.delete(gameId);
        }
    }
}

export function isPrismaP2002(err: unknown): boolean {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        return true;
    }
    return (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: unknown }).code === "P2002"
    );
}

/**
 * Checks whether the user has a legitimate link to the game for generating contracts:
 * - Own non-DROPPED GameProgress for the game, OR
 * - Active member of activeGuild where the game is a pool winner or pool entry of that guild.
 */
export async function verifyLegitimateGameLinkCore(
    userId: string,
    gameId: string,
    activeGuild: NoticeBoardActiveGuildContext | null,
): Promise<boolean> {
    const ownProgress = await prisma.gameProgress.findUnique({
        where: {
            user_id_game_id: {
                user_id: userId,
                game_id: gameId,
            },
        },
        select: { id: true, status: true },
    });

    if (ownProgress && ownProgress.status !== "DROPPED") {
        return true;
    }

    if (activeGuild && activeGuild.myIsActive) {
        const guildPool = await prisma.pool.findFirst({
            where: {
                guild_id: activeGuild.id,
                OR: [{ winner_game_id: gameId }, { entries: { some: { game_id: gameId } } }],
            },
            select: { id: true },
        });
        if (guildPool) {
            return true;
        }
    }

    return false;
}

/**
 * Checks whether the game is linked to the active guild for LEADER clear permission (C1-1 A).
 */
export async function verifyGuildGameLinkForClearCore(
    gameId: string,
    activeGuild: NoticeBoardActiveGuildContext | null,
): Promise<boolean> {
    if (!activeGuild) {
        return false;
    }

    const activeGuildMemberIds = activeGuild.members.map((m) => m.userId);

    const [guildPool, memberProgress, guildContract] = await Promise.all([
        prisma.pool.findFirst({
            where: {
                guild_id: activeGuild.id,
                OR: [{ winner_game_id: gameId }, { entries: { some: { game_id: gameId } } }],
            },
            select: { id: true },
        }),
        activeGuildMemberIds.length > 0
            ? prisma.gameProgress.findFirst({
                  where: {
                      game_id: gameId,
                      user_id: { in: activeGuildMemberIds },
                  },
                  select: { id: true },
              })
            : null,
        prisma.campaignContract.findFirst({
            where: {
                game_id: gameId,
                guild_id: activeGuild.id,
            },
            select: { id: true },
        }),
    ]);

    return Boolean(guildPool || memberProgress || guildContract);
}

export async function generateNoticeBoardCore(params: {
    userId: string;
    gameId: string;
    activeGuild: NoticeBoardActiveGuildContext | null;
    generateContracts: NoticeBoardContractGenerator;
    now?: Date;
}): Promise<NoticeBoardActionResult> {
    const parsedGameId = parseNoticeBoardGameId(params.gameId);
    if (!parsedGameId.success) {
        return { success: false, error: parsedGameId.error };
    }
    const validGameId = parsedGameId.data;
    const { userId, activeGuild } = params;

    try {
        // 1. Carregar usuário e jogo ANTES de reserva de token ou chamada de IA
        const [user, game] = await Promise.all([
            prisma.user.findUnique({
                where: { id: userId },
                select: {
                    id: true,
                    role: true,
                    notice_board_tokens: true,
                    last_token_reset: true,
                    ai_cooldown_until: true,
                },
            }),
            prisma.game.findUnique({
                where: { id: validGameId },
                select: {
                    id: true,
                    title: true,
                    quest_type: true,
                    platform: true,
                    hltb_time: true,
                },
            }),
        ]);

        if (!user) {
            return { success: false, error: "Usuário não encontrado no sistema" };
        }

        if (!game) {
            return { success: false, error: "Jogo não encontrado" };
        }

        const hasLink = await verifyLegitimateGameLinkCore(user.id, validGameId, activeGuild);
        if (!hasLink) {
            return {
                success: false,
                error: "Acesso negado: você não possui vínculo ativo com este jogo para gerar contratos.",
            };
        }

        // 2. Fast-path de cache global (custo zero se o jogo já possui mural gerado)
        const existingCount = await prisma.campaignContract.count({
            where: { game_id: validGameId },
        });

        if (existingCount > 0) {
            await ensureUserContractProgress(user.id, validGameId);
            return { success: true, cached: true };
        }

        const isGM = isGuildMaster(user);

        // 3. Mutex local + advisory lock transacional por gameId (impede dupla chamada paga concorrente)
        return await withInFlightGameLock(validGameId, async () => {
            let tokenReserved = false;

            try {
                const txResult = await prisma.$transaction(
                    async (tx) => {
                        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('notice_board_gen'), hashtext(${validGameId}))`;

                        const lockedCount = await tx.campaignContract.count({
                            where: { game_id: validGameId },
                        });

                        if (lockedCount > 0) {
                            return { cached: true as const };
                        }

                        if (!isGM) {
                            const now = params.now ?? new Date();
                            const startOfCurrentMonth = new Date(
                                Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0),
                            );

                            // Reset mensal atômico (executa via prisma top-level para não segurar lock em users durante a IA)
                            await prisma.user.updateMany({
                                where: {
                                    id: user.id,
                                    last_token_reset: { lt: startOfCurrentMonth },
                                },
                                data: {
                                    notice_board_tokens: 2,
                                    last_token_reset: now,
                                },
                            });

                            // Reserva atômica de 1 token ANTES da chamada lenta de IA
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
                                    select: {
                                        ai_cooldown_until: true,
                                        notice_board_tokens: true,
                                    },
                                });

                                if (
                                    freshUser?.ai_cooldown_until &&
                                    new Date(freshUser.ai_cooldown_until) > now
                                ) {
                                    const diffDays = Math.ceil(
                                        (new Date(freshUser.ai_cooldown_until).getTime() -
                                            now.getTime()) /
                                            (1000 * 60 * 60 * 24),
                                    );
                                    throw new NoticeBoardDomainError(
                                        `Você está em cooldown por ter abandonado uma quest recentemente com pouco progresso. A geração por IA estará liberada em ${diffDays} dia(s). Você pode utilizar a Trilha Manual gratuitamente a qualquer momento!`,
                                    );
                                }

                                throw new NoticeBoardDomainError(
                                    "Você atingiu o limite de 2 gerações de Mural por IA este mês. Utilize a Trilha Manual ou aguarde a renovação mensal dos tokens!",
                                );
                            }

                            tokenReserved = true;
                        }

                        const generatedContracts = await params.generateContracts({
                            title: game.title,
                            quest_type: game.quest_type,
                            platform: game.platform,
                            hltb_time: game.hltb_time,
                        });

                        const participantUserIds =
                            activeGuild && activeGuild.members.length > 0
                                ? Array.from(
                                      new Set([
                                          user.id,
                                          ...activeGuild.members.map((m) => m.userId),
                                      ]),
                                  )
                                : [user.id];

                        const dbContracts = await tx.campaignContract.createManyAndReturn({
                            data: generatedContracts.map((contract) => ({
                                game_id: validGameId,
                                guild_id: activeGuild?.id || null,
                                sequence_order: contract.sequence_order,
                                title: contract.title,
                                objective: contract.objective,
                                daily_atomic_quest: "", // Legado reservado (B1-1 A)
                                progress_percentage: contract.progress_percentage,
                            })),
                            select: {
                                id: true,
                                sequence_order: true,
                            },
                        });

                        const progressData = [];
                        for (const participantId of participantUserIds) {
                            for (const contract of dbContracts) {
                                progressData.push({
                                    user_id: participantId,
                                    contract_id: contract.id,
                                    status:
                                        contract.sequence_order === 1
                                            ? ("AVAILABLE" as const)
                                            : ("LOCKED" as const),
                                });
                            }
                        }

                        if (progressData.length > 0) {
                            await tx.campaignContractProgress.createMany({
                                data: progressData,
                                skipDuplicates: true,
                            });
                        }

                        return { cached: false as const };
                    },
                    { maxWait: 15_000, timeout: 60_000 },
                );

                if (txResult.cached) {
                    await ensureUserContractProgress(user.id, validGameId);
                    return { success: true, cached: true };
                }

                return { success: true };
            } catch (err: unknown) {
                if (tokenReserved) {
                    try {
                        await prisma.user.update({
                            where: { id: user.id },
                            data: { notice_board_tokens: { increment: 1 } },
                        });
                    } catch (refundErr) {
                        console.error("Erro ao estornar token do Notice Board:", refundErr);
                    }
                }

                // P2002: confirmar se contratos realmente foram persistidos antes de retornar cached: true
                if (isPrismaP2002(err)) {
                    const persistedCount = await prisma.campaignContract.count({
                        where: { game_id: validGameId },
                    });

                    if (persistedCount > 0) {
                        await ensureUserContractProgress(user.id, validGameId);
                        return { success: true, cached: true };
                    }

                    console.error("Colisão P2002 intra-batch ao salvar contratos:", err);
                    return {
                        success: false,
                        error: "Falha ao salvar os contratos gerados. Seu token foi estornado; tente novamente.",
                    };
                }

                console.error("Erro ao gerar mural de contratos:", err);
                return {
                    success: false,
                    error: getSafeNoticeBoardErrorMessage(
                        err,
                        "Erro ao gerar mural de contratos. Tente novamente.",
                    ),
                };
            }
        });
    } catch (err: unknown) {
        console.error("Erro ao preparar geração de mural de contratos:", err);
        return {
            success: false,
            error: getSafeNoticeBoardErrorMessage(
                err,
                "Erro ao gerar mural de contratos. Tente novamente.",
            ),
        };
    }
}

/**
 * Cria uma trilha manual/clássica de 4 capítulos para qualquer jogo sem nenhum consumo de IA ou tokens.
 */
export async function generateManualNoticeBoardCore(params: {
    userId: string;
    gameId: string;
    activeGuild: NoticeBoardActiveGuildContext | null;
}): Promise<NoticeBoardActionResult> {
    const parsedGameId = parseNoticeBoardGameId(params.gameId);
    if (!parsedGameId.success) {
        return { success: false, error: parsedGameId.error };
    }
    const validGameId = parsedGameId.data;
    const { userId, activeGuild } = params;

    try {
        const game = await prisma.game.findUnique({
            where: { id: validGameId },
            select: { id: true },
        });

        if (!game) {
            return { success: false, error: "Jogo não encontrado" };
        }

        const hasLink = await verifyLegitimateGameLinkCore(userId, validGameId, activeGuild);
        if (!hasLink) {
            return {
                success: false,
                error: "Acesso negado: você não possui vínculo ativo com este jogo para gerar contratos.",
            };
        }

        const existingCount = await prisma.campaignContract.count({
            where: { game_id: validGameId },
        });

        if (existingCount > 0) {
            await ensureUserContractProgress(userId, validGameId);
            return { success: true, cached: true };
        }

        const defaultMilestones = [
            {
                sequence_order: 1,
                title: "Capítulo 1: O Início da Jornada",
                objective:
                    "Explorar a introdução do jogo e completar os primeiros 25% da campanha.",
                progress_percentage: 25,
            },
            {
                sequence_order: 2,
                title: "Capítulo 2: Enfrentando os Desafios",
                objective: "Avançar na história principal até atingir 50% de conclusão.",
                progress_percentage: 50,
            },
            {
                sequence_order: 3,
                title: "Capítulo 3: A Reta Final",
                objective: "Superar os grandes obstáculos e alcançar 75% da campanha.",
                progress_percentage: 75,
            },
            {
                sequence_order: 4,
                title: "Capítulo 4: O Clímax & Conclusão",
                objective: "Vencer o confronto final e concluir 100% da campanha principal.",
                progress_percentage: 100,
            },
        ];

        return await withInFlightGameLock(validGameId, async () => {
            try {
                const txResult = await prisma.$transaction(async (tx) => {
                    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('notice_board_gen'), hashtext(${validGameId}))`;

                    const lockedCount = await tx.campaignContract.count({
                        where: { game_id: validGameId },
                    });

                    if (lockedCount > 0) {
                        return { cached: true as const };
                    }

                    const dbContracts = await tx.campaignContract.createManyAndReturn({
                        data: defaultMilestones.map((m) => ({
                            game_id: validGameId,
                            guild_id: activeGuild?.id || null,
                            sequence_order: m.sequence_order,
                            title: m.title,
                            objective: m.objective,
                            daily_atomic_quest: "", // Legado reservado (B1-1 A)
                            progress_percentage: m.progress_percentage,
                        })),
                        select: {
                            id: true,
                            sequence_order: true,
                        },
                    });

                    const progressData = dbContracts.map((contract) => ({
                        user_id: userId,
                        contract_id: contract.id,
                        status:
                            contract.sequence_order === 1
                                ? ("AVAILABLE" as const)
                                : ("LOCKED" as const),
                    }));

                    await tx.campaignContractProgress.createMany({
                        data: progressData,
                        skipDuplicates: true,
                    });

                    return { cached: false as const };
                });

                if (txResult.cached) {
                    await ensureUserContractProgress(userId, validGameId);
                    return { success: true, cached: true };
                }

                return { success: true };
            } catch (error) {
                if (isPrismaP2002(error)) {
                    const persistedCount = await prisma.campaignContract.count({
                        where: { game_id: validGameId },
                    });
                    if (persistedCount > 0) {
                        await ensureUserContractProgress(userId, validGameId);
                        return { success: true, cached: true };
                    }
                }

                console.error("Erro em generateManualNoticeBoardCore:", error);
                return {
                    success: false,
                    error: getSafeNoticeBoardErrorMessage(error, "Falha ao criar trilha manual."),
                };
            }
        });
    } catch (error) {
        console.error("Erro em generateManualNoticeBoardCore:", error);
        return {
            success: false,
            error: getSafeNoticeBoardErrorMessage(error, "Falha ao criar trilha manual."),
        };
    }
}

export async function clearNoticeBoardCore(params: {
    userId: string;
    gameId: string;
    activeGuild: NoticeBoardActiveGuildContext | null;
}): Promise<{ success: true; affectedUserIds: string[] } | { success: false; error: string }> {
    const parsedGameId = parseNoticeBoardGameId(params.gameId);
    if (!parsedGameId.success) {
        return { success: false, error: parsedGameId.error };
    }
    const validGameId = parsedGameId.data;
    const { userId, activeGuild } = params;

    try {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, role: true },
        });

        if (!user) {
            return { success: false, error: "Usuário não encontrado no sistema" };
        }

        const isGM = isGuildMaster(user);
        const activeGuildRole = activeGuild?.myRole ?? null;
        const hasGuildGameLink = isGM
            ? true
            : await verifyGuildGameLinkForClearCore(validGameId, activeGuild);

        if (
            !canUserClearNoticeBoard({
                isGlobalGuildMaster: isGM,
                activeGuildRole,
                hasGuildGameLink,
            })
        ) {
            if (!isGM && activeGuildRole !== "LEADER") {
                return {
                    success: false,
                    error: "Acesso negado: apenas Guild Masters ou Líderes da guilda ativa podem limpar o Notice Board.",
                };
            }
            return {
                success: false,
                error: "Acesso negado: este jogo não está vinculado à sua guilda ativa.",
            };
        }

        const scopedMemberIds =
            activeGuild && activeGuild.members.length > 0
                ? Array.from(new Set([user.id, ...activeGuild.members.map((m) => m.userId)]))
                : [user.id];

        const affectedUserIds = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('notice_board_gen'), hashtext(${validGameId}))`;

            // Isolamento cross-tenant (C1-2 A): bloquear exclusão se houver progresso ativo/concluído de outra guilda
            const crossTenantCompleted = await tx.campaignContractProgress.findFirst({
                where: {
                    user_id: { notIn: scopedMemberIds },
                    status: "COMPLETED",
                    contract: { game_id: validGameId },
                },
                select: { user_id: true },
            });

            const crossTenantActiveProgress = crossTenantCompleted
                ? crossTenantCompleted
                : await tx.campaignContractProgress.findFirst({
                      where: {
                          user_id: { notIn: scopedMemberIds },
                          contract: { game_id: validGameId },
                          user: {
                              gameProgress: {
                                  some: {
                                      game_id: validGameId,
                                      status: { in: ["ACTIVE", "COMPLETED"] },
                                  },
                              },
                          },
                      },
                      select: { user_id: true },
                  });

            if (crossTenantCompleted || crossTenantActiveProgress) {
                throw new NoticeBoardDomainError(
                    "Não é possível limpar este mural porque jogadores de outra guilda possuem progresso ativo ou concluído nesses contratos.",
                );
            }

            const [affectedContractUsers, affectedActiveGameUsers] = await Promise.all([
                tx.campaignContractProgress.findMany({
                    where: {
                        status: "COMPLETED",
                        contract: { game_id: validGameId },
                    },
                    select: { user_id: true },
                    distinct: ["user_id"],
                }),
                tx.gameProgress.findMany({
                    where: {
                        game_id: validGameId,
                        status: "ACTIVE",
                        user_id: { in: scopedMemberIds },
                    },
                    select: { user_id: true },
                }),
            ]);

            await tx.campaignContract.deleteMany({
                where: { game_id: validGameId },
            });

            await tx.gameProgress.updateMany({
                where: {
                    game_id: validGameId,
                    status: "ACTIVE",
                    user_id: { in: scopedMemberIds },
                },
                data: { progress_percentage: 0 },
            });

            return Array.from(
                new Set([
                    ...affectedContractUsers.map((p) => p.user_id),
                    ...affectedActiveGameUsers.map((p) => p.user_id),
                ]),
            );
        });

        return { success: true, affectedUserIds };
    } catch (error) {
        console.error("Erro em clearNoticeBoardCore:", error);
        return {
            success: false,
            error: getSafeNoticeBoardErrorMessage(error, "Falha ao limpar contratos."),
        };
    }
}
