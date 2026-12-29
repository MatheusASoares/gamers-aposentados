"use server";

import { prisma } from "@/lib/prisma";
import { Prisma, QuestType } from "@prisma/client";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { isRandomizerPlayer, RANDOMIZER_PLAYER_EMAILS } from "@/lib/randomizer-players";
import { getRandomizerStatus } from "./quest-actions";
import { validateGameEligibilityForPool } from "./pool-actions";
import {
    calculateSpecialProposalThresholds,
    specialGameInputSchema,
} from "@/lib/quest-validation";

import { getActiveGuild } from "@/app/lib/guild-actions";

export interface SpecialProposalDTO {
    id: string;
    quest_type: QuestType;
    status: "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED";
    igdb_id: string | null;
    game_title: string;
    game_cover_url: string | null;
    existing_game_id: string | null;
    proposer_id: string;
    guild_id?: string | null;
    active_member_count?: number;
    approval_quorum?: number;
    proposer: {
        id: string;
        name: string | null;
        username: string | null;
    };
    votes: {
        id: string;
        user_id: string;
        approved: boolean;
        user: {
            id: string;
            name: string | null;
            username: string | null;
        };
    }[];
    created_at: Date;
}

import {
    validateSpecialGameVotePermission,
    validateSpecialGameCancelPermission,
} from "@/lib/special-game-permissions";



/**
 * Cria uma proposta de Pausa Ativa / Jogo Especial para votação da guilda.
 */
export async function proposeSpecialGame(
    questType: "MAIN" | "SIDE",
    game: { id?: string; igdbId?: string | null; nome: string; imageUrl?: string | null },
    targetGuildId?: string
) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado." };
    }

    const userId = session.user.id;
    const userEmail = session.user.email;

    let guildId = targetGuildId;
    if (!guildId) {
        const activeGuild = await getActiveGuild();
        guildId = activeGuild?.id;
    }

    let isMember = false;
    if (guildId) {
        const membership = await prisma.guildMember.findUnique({
            where: {
                guild_id_user_id: {
                    guild_id: guildId,
                    user_id: userId,
                },
            },
        });
        isMember = Boolean(membership && membership.is_active);
    } else {
        isMember = isRandomizerPlayer(userEmail);
    }

    if (!isMember) {
        return {
            success: false,
            error: "Você não tem permissão para propor uma Pausa Ativa.",
        };
    }

    const parsedGame = specialGameInputSchema.safeParse(game);
    if (!parsedGame.success) {
        return {
            success: false,
            error: parsedGame.error.issues[0]?.message || "Dados do jogo especial inválidos.",
        };
    }
    const validGame = parsedGame.data;

    const typeEnum: QuestType = questType === "MAIN" ? "MAIN_QUEST" : "SIDE_QUEST";

    if (guildId) {
        const guildConfig = await prisma.guild.findUnique({
            where: { id: guildId },
            select: { quest_mode: true },
        });
        if (guildConfig?.quest_mode === "ONLY_MAIN" && typeEnum === "SIDE_QUEST") {
            return {
                success: false,
                error: "Esta guilda está configurada para jogar apenas Main Quests.",
            };
        }
    }

    // Validar se já existe um jogo ativo travado
    const status = await getRandomizerStatus(typeEnum, guildId || undefined);
    if (status.locked) {
        return {
            success: false,
            error: status.message || "Já existe uma quest ativa para esta categoria.",
        };
    }

    try {
        const txResult = await prisma.$transaction(async (tx) => {
            // Lock pessimista na guilda para impedir propostas PENDING duplicadas simultâneas
            if (guildId) {
                await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;

                const freshGuild = await tx.guild.findUnique({
                    where: { id: guildId },
                    select: { quest_mode: true },
                });
                if (freshGuild?.quest_mode === "ONLY_MAIN" && typeEnum === "SIDE_QUEST") {
                    return {
                        error: "Esta guilda está configurada para jogar apenas Main Quests.",
                    } as const;
                }
            }

            // Verificar se já existe uma proposta pendente para esta categoria
            const existingPending = await tx.specialGameProposal.findFirst({
                where: {
                    quest_type: typeEnum,
                    status: "PENDING",
                    ...(guildId ? { guild_id: guildId } : {}),
                },
            });

            if (existingPending) {
                return {
                    error: "Já existe uma proposta de Pausa Ativa em andamento para esta categoria.",
                } as const;
            }

            // Verificar elegibilidade por id, igdbId ou título (case-insensitive)
            let existingGame = null;
            if (validGame.id) {
                existingGame = await tx.game.findUnique({
                    where: { id: validGame.id },
                    select: { id: true },
                });
            } else {
                existingGame = await tx.game.findFirst({
                    where: {
                        OR: [
                            validGame.igdbId ? { igdb_id: validGame.igdbId } : undefined,
                            { title: { equals: validGame.nome, mode: "insensitive" } },
                        ].filter(Boolean) as Prisma.GameWhereInput[],
                    },
                    select: { id: true },
                });
            }

            if (existingGame) {
                const eligibility = await validateGameEligibilityForPool(
                    tx,
                    existingGame.id,
                    guildId || undefined,
                );
                if (!eligibility.eligible) {
                    return {
                        error: `Jogo inelegível: ${eligibility.error}`,
                    } as const;
                }
            }

            const proposal = await tx.specialGameProposal.create({
                data: {
                    quest_type: typeEnum,
                    status: "PENDING",
                    igdb_id: validGame.igdbId || null,
                    game_title: validGame.nome,
                    game_cover_url: validGame.imageUrl || null,
                    existing_game_id: validGame.id || existingGame?.id || null,
                    proposer_id: userId,
                    guild_id: guildId || null,
                    votes: {
                        create: {
                            user_id: userId,
                            approved: true,
                        },
                    },
                },
                include: {
                    proposer: {
                        select: { id: true, name: true, username: true },
                    },
                    votes: {
                        include: {
                            user: { select: { id: true, name: true, username: true } },
                        },
                    },
                },
            });

            return { proposal } as const;
        });

        if ("error" in txResult && txResult.error) {
            return {
                success: false,
                error: txResult.error,
            };
        }

        const proposal = txResult.proposal;

        revalidatePath("/randomizer");
        revalidatePath("/");

        return {
            success: true,
            message: `Proposta de Pausa Ativa para "${validGame.nome}" enviada com sucesso! Aguardando confirmação da guilda.`,
            proposal,
        };
    } catch (err) {
        console.error("Erro ao criar proposta de Pausa Ativa:", err);
        return {
            success: false,
            error: "Erro no servidor ao criar proposta de Pausa Ativa.",
        };
    }
}

/**
 * Vota em uma proposta de Pausa Ativa (Aceitar ou Recusar).
 * Atingindo o quórum, ativa o jogo com a tag de Special Release para a guilda.
 */
export async function voteSpecialGameProposal(proposalId: string, approved: boolean) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado." };
    }

    const userId = session.user.id;
    const userEmail = session.user.email;

    try {
        const proposal = await prisma.specialGameProposal.findUnique({
            where: { id: proposalId },
            select: {
                id: true,
                status: true,
                guild_id: true,
                quest_type: true,
                proposer_id: true,
                game_title: true,
                igdb_id: true,
                game_cover_url: true,
                existing_game_id: true,
            },
        });

        if (!proposal) {
            return { success: false, error: "Proposta não encontrada." };
        }

        if (proposal.status !== "PENDING") {
            return {
                success: false,
                error: `Esta proposta não está mais aberta para votação (Status atual: ${proposal.status}).`,
            };
        }

        // Proteção contra BOLA / IDOR: Validação de associação e filiação ativa
        const permission = await validateSpecialGameVotePermission(proposal, userId, userEmail);
        if (!permission.allowed) {
            return {
                success: false,
                error: permission.error || "Você não tem permissão para votar nesta proposta.",
            };
        }

        // Se o voto for de RECUSA (Rejeição)
        if (!approved) {
            const rejectResult = await prisma.$transaction(async (tx) => {
                // Ordem canônica de locks: guilds -> special_game_proposals
                if (proposal.guild_id) {
                    await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${proposal.guild_id} FOR UPDATE`;
                }
                await tx.$executeRaw`SELECT id FROM special_game_proposals WHERE id = ${proposal.id} FOR UPDATE`;

                const lockedProposal = await tx.specialGameProposal.findUnique({
                    where: { id: proposal.id },
                    select: { status: true, guild_id: true },
                });

                if (!lockedProposal || lockedProposal.status !== "PENDING") {
                    return {
                        aborted: true as const,
                        status: lockedProposal?.status ?? "UNKNOWN",
                    };
                }

                await tx.specialGameVote.upsert({
                    where: {
                        proposal_id_user_id: {
                            proposal_id: proposal.id,
                            user_id: userId,
                        },
                    },
                    create: {
                        proposal_id: proposal.id,
                        user_id: userId,
                        approved: false,
                    },
                    update: {
                        approved: false,
                    },
                });

                let activeUserIds: string[] = [];
                if (lockedProposal.guild_id) {
                    const guildMembers = await tx.guildMember.findMany({
                        where: { guild_id: lockedProposal.guild_id, is_active: true },
                        select: { user_id: true },
                    });
                    activeUserIds = guildMembers.map((m) => m.user_id);
                } else {
                    const officialUsers = await tx.user.findMany({
                        where: { email: { in: RANDOMIZER_PLAYER_EMAILS } },
                        select: { id: true },
                    });
                    activeUserIds = officialUsers.map((u) => u.id);
                }

                const rejectedVotes = await tx.specialGameVote.count({
                    where: {
                        proposal_id: proposal.id,
                        approved: false,
                        ...(activeUserIds.length > 0 ? { user_id: { in: activeUserIds } } : {}),
                    },
                });

                const { rejectThreshold } = calculateSpecialProposalThresholds(activeUserIds.length);
                const shouldReject = rejectedVotes >= rejectThreshold;

                if (shouldReject) {
                    await tx.specialGameProposal.update({
                        where: { id: proposal.id },
                        data: { status: "REJECTED" },
                    });
                }

                return {
                    aborted: false as const,
                    rejected: shouldReject,
                    rejectedVotes,
                    rejectThreshold,
                };
            });

            if (rejectResult.aborted) {
                return {
                    success: false,
                    error: `Esta proposta não está mais aberta para votação (Status atual: ${rejectResult.status}).`,
                };
            }

            revalidatePath("/randomizer");
            revalidatePath("/");

            if (rejectResult.rejected) {
                return {
                    success: true,
                    status: "REJECTED" as const,
                    message: `Proposta de Pausa Ativa para "${proposal.game_title}" foi recusada.`,
                };
            }

            return {
                success: true,
                status: "PENDING" as const,
                message: `Voto de recusa registrado (${rejectResult.rejectedVotes}/${rejectResult.rejectThreshold} para rejeição). Aguardando demais membros.`,
            };
        }

        // Se o voto for de APROVAÇÃO
        const result = await prisma.$transaction(async (tx) => {
            // 0. Ordem canônica de locks: guilds -> special_game_proposals (evita corrida entre aprovação/sorteio e deadlock)
            if (proposal.guild_id) {
                await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${proposal.guild_id} FOR UPDATE`;
            }
            await tx.$executeRaw`SELECT id FROM special_game_proposals WHERE id = ${proposal.id} FOR UPDATE`;

            const lockedProposal = await tx.specialGameProposal.findUnique({
                where: { id: proposal.id },
                select: { status: true, guild_id: true, quest_type: true },
            });

            if (!lockedProposal || lockedProposal.status !== "PENDING") {
                return {
                    aborted: true as const,
                    error: `Esta proposta não está mais aberta para votação (Status atual: ${lockedProposal?.status ?? "UNKNOWN"}).`,
                };
            }

            if (lockedProposal.guild_id) {
                const guildConfig = await tx.guild.findUnique({
                    where: { id: lockedProposal.guild_id },
                    select: { quest_mode: true },
                });
                if (
                    guildConfig?.quest_mode === "ONLY_MAIN" &&
                    lockedProposal.quest_type === "SIDE_QUEST"
                ) {
                    return {
                        aborted: true as const,
                        error: "Esta guilda está configurada para jogar apenas Main Quests.",
                    };
                }
            }

            // 1. Registra o voto afirmativo
            await tx.specialGameVote.upsert({
                where: {
                    proposal_id_user_id: {
                        proposal_id: proposal.id,
                        user_id: userId,
                    },
                },
                create: {
                    proposal_id: proposal.id,
                    user_id: userId,
                    approved: true,
                },
                update: {
                    approved: true,
                },
            });

            // Identificar os membros participantes da guilda ou fundadores
            let activeUserIds: string[] = [];
            if (lockedProposal.guild_id) {
                const guildMembers = await tx.guildMember.findMany({
                    where: { guild_id: lockedProposal.guild_id, is_active: true },
                    select: { user_id: true },
                });
                activeUserIds = guildMembers.map((m) => m.user_id);
            } else {
                const officialUsers = await tx.user.findMany({
                    where: { email: { in: RANDOMIZER_PLAYER_EMAILS } },
                    select: { id: true },
                });
                activeUserIds = officialUsers.map((u) => u.id);
            }

            // 2. Conta votos positivos de membros ativos
            const approvedVotesCount = await tx.specialGameVote.count({
                where: {
                    proposal_id: proposal.id,
                    approved: true,
                    ...(activeUserIds.length > 0 ? { user_id: { in: activeUserIds } } : {}),
                },
            });

            // Quórum por maioria simples (mín. 2 para N >= 2, 1 para N = 1)
            const { approvalQuorum } = calculateSpecialProposalThresholds(activeUserIds.length);
            const quorumReached = approvedVotesCount >= approvalQuorum;

            if (quorumReached) {
                // Revalidar dentro da transação (sob lock da guilda) se a categoria não ficou travada por um sorteio concorrente
                if (lockedProposal.guild_id && activeUserIds.length > 0) {
                    const lastPool = await tx.pool.findFirst({
                        where: {
                            guild_id: lockedProposal.guild_id,
                            type: lockedProposal.quest_type,
                            winner_game_id: { not: null },
                        },
                        orderBy: { created_at: "desc" },
                    });

                    if (lastPool?.winner_game_id) {
                        const activeProgresses = await tx.gameProgress.findMany({
                            where: {
                                game_id: lastPool.winner_game_id,
                                status: "ACTIVE",
                                user_id: { in: activeUserIds },
                            },
                            select: { id: true },
                        });

                        if (activeProgresses.length > 0) {
                            return {
                                aborted: true as const,
                                error: "Já existe uma quest ativa em andamento para esta categoria na guilda. Conclua ou drope antes de iniciar a Pausa Ativa.",
                            };
                        }
                    }
                }

                // 3. Localiza ou cria o Game com a tag is_special_release: true (revalidando elegibilidade antes de aceitar)
                let dbGame;
                if (proposal.existing_game_id) {
                    dbGame = await tx.game.findUnique({
                        where: { id: proposal.existing_game_id },
                    });
                } else {
                    dbGame = await tx.game.findFirst({
                        where: {
                            OR: [
                                proposal.igdb_id ? { igdb_id: proposal.igdb_id } : undefined,
                                { title: { equals: proposal.game_title, mode: "insensitive" } },
                            ].filter(Boolean) as Prisma.GameWhereInput[],
                        },
                    });
                }

                if (dbGame) {
                    const eligibility = await validateGameEligibilityForPool(
                        tx,
                        dbGame.id,
                        lockedProposal.guild_id || undefined,
                        activeUserIds,
                    );
                    if (!eligibility.eligible) {
                        return {
                            aborted: true as const,
                            error: `Jogo inelegível: ${eligibility.error}`,
                        };
                    }
                }

                // 4. Atualiza status da proposta para ACCEPTED
                await tx.specialGameProposal.update({
                    where: { id: proposal.id },
                    data: { status: "ACCEPTED" },
                });

                if (!dbGame) {
                    dbGame = await tx.game.create({
                        data: {
                            igdb_id: proposal.igdb_id || null,
                            title: proposal.game_title,
                            cover_url: proposal.game_cover_url || null,
                            quest_type: proposal.quest_type,
                            nominated_by_id: proposal.proposer_id,
                            is_special_release: true,
                        },
                    });
                } else {
                    dbGame = await tx.game.update({
                        where: { id: dbGame.id },
                        data: {
                            igdb_id: dbGame.igdb_id || proposal.igdb_id || null,
                            cover_url: dbGame.cover_url || proposal.game_cover_url || null,
                            is_special_release: true,
                        },
                    });
                }

                // 5. Cria uma Pool fechada dedicada para a Special Release (com guild_id)
                const specialPool = await tx.pool.create({
                    data: {
                        guild_id: lockedProposal.guild_id || null,
                        type: lockedProposal.quest_type,
                        status: "CLOSED",
                        winner_game_id: dbGame.id,
                        is_special: true,
                        month: new Date().getMonth() + 1,
                        year: new Date().getFullYear(),
                    },
                });

                // 6. Cria o PoolEntry correspondente
                await tx.poolEntry.create({
                    data: {
                        pool_id: specialPool.id,
                        game_id: dbGame.id,
                        user_id: proposal.proposer_id,
                    },
                });

                // 7. Ativa o GameProgress em lote para os usuários da guilda (resetando DROPPED/SUGGESTED e preservando COMPLETED)
                if (activeUserIds.length > 0) {
                    const now = new Date();
                    await tx.gameProgress.createMany({
                        data: activeUserIds.map((memberId) => ({
                            user_id: memberId,
                            game_id: dbGame.id,
                            status: "ACTIVE" as const,
                            quest_type: lockedProposal.quest_type,
                            progress_percentage: 0,
                            start_date: now,
                        })),
                        skipDuplicates: true,
                    });

                    await tx.gameProgress.updateMany({
                        where: {
                            game_id: dbGame.id,
                            user_id: { in: activeUserIds },
                            status: { in: ["SUGGESTED", "DROPPED"] },
                        },
                        data: {
                            status: "ACTIVE",
                            quest_type: lockedProposal.quest_type,
                            progress_percentage: 0,
                            start_date: now,
                            end_date: null,
                        },
                    });
                }

                return {
                    quorumReached: true,
                    status: "ACCEPTED" as const,
                    gameTitle: dbGame.title,
                    coverUrl: dbGame.cover_url,
                };
            }

            return {
                quorumReached: false,
                status: "PENDING" as const,
                votesCount: approvedVotesCount,
            };
        });

        if ("aborted" in result && result.aborted) {
            return {
                success: false,
                error: result.error,
            };
        }

        revalidatePath("/randomizer");
        revalidatePath("/");

        return {
            success: true,
            ...result,
            message: result.quorumReached
                ? `Consenso atingido! "${result.gameTitle}" agora é a Quest Ativa Especial da guilda!`
                : "Voto registrado com sucesso. Aguardando quórum.",
        };
    } catch (err) {
        console.error("Erro ao votar em proposta de Pausa Ativa:", err);
        return {
            success: false,
            error: "Erro no servidor ao registrar voto da proposta.",
        };
    }
}

/**
 * Cancela uma proposta de Pausa Ativa pendente (ação permitida ao proponente ou ao líder da guilda).
 */
export async function cancelSpecialGameProposal(proposalId: string) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado." };
    }

    const userId = session.user.id;

    try {
        const txResult = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT id FROM special_game_proposals WHERE id = ${proposalId} FOR UPDATE`;

            const proposal = await tx.specialGameProposal.findUnique({
                where: { id: proposalId },
                select: { id: true, status: true, proposer_id: true, guild_id: true },
            });

            if (!proposal) {
                return { success: false as const, error: "Proposta não encontrada." };
            }

            if (proposal.status !== "PENDING") {
                return {
                    success: false as const,
                    error: "Apenas propostas pendentes podem ser canceladas.",
                };
            }

            // Validação BOLA / IDOR de Permissão de Cancelamento
            const permission = await validateSpecialGameCancelPermission(proposal, userId);
            if (!permission.allowed) {
                return {
                    success: false as const,
                    error: permission.error || "Você não tem permissão para cancelar esta proposta.",
                };
            }

            await tx.specialGameProposal.update({
                where: { id: proposal.id },
                data: { status: "CANCELLED" },
            });

            return { success: true as const };
        });

        if (!txResult.success) {
            return txResult;
        }

        revalidatePath("/randomizer");
        revalidatePath("/");

        return {
            success: true,
            message: "Proposta de Pausa Ativa cancelada com sucesso.",
        };
    } catch (err) {
        console.error("Erro ao cancelar proposta de Pausa Ativa:", err);
        return {
            success: false,
            error: "Erro no servidor ao cancelar a proposta.",
        };
    }
}

/**
 * Recupera propostas de Pausa Ativa pendentes para renderização de banners e votações.
 */
export async function getPendingSpecialGameProposals(questType?: "MAIN" | "SIDE", guildId?: string): Promise<SpecialProposalDTO[]> {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return [];
        }

        const typeEnum = questType ? (questType === "MAIN" ? "MAIN_QUEST" : "SIDE_QUEST") : undefined;

        let targetGuildId = guildId;
        if (!targetGuildId) {
            const activeGuild = await getActiveGuild();
            targetGuildId = activeGuild?.id;
        }

        if (!targetGuildId) {
            return [];
        }

        const membership = await prisma.guildMember.findUnique({
            where: {
                guild_id_user_id: {
                    guild_id: targetGuildId,
                    user_id: session.user.id,
                },
            },
            select: { id: true },
        });

        if (!membership) {
            return [];
        }

        const [proposals, activeMemberCount] = await Promise.all([
            prisma.specialGameProposal.findMany({
                where: {
                    status: "PENDING",
                    guild_id: targetGuildId,
                    ...(typeEnum ? { quest_type: typeEnum } : {}),
                },
                include: {
                    proposer: {
                        select: { id: true, name: true, username: true },
                    },
                    votes: {
                        include: {
                            user: { select: { id: true, name: true, username: true } },
                        },
                    },
                },
                orderBy: { created_at: "desc" },
            }),
            prisma.guildMember.count({
                where: {
                    guild_id: targetGuildId,
                    is_active: true,
                },
            }),
        ]);

        const { approvalQuorum } = calculateSpecialProposalThresholds(activeMemberCount);

        return proposals.map((proposal): SpecialProposalDTO => ({
            id: proposal.id,
            quest_type: proposal.quest_type,
            status: proposal.status,
            igdb_id: proposal.igdb_id,
            game_title: proposal.game_title,
            game_cover_url: proposal.game_cover_url,
            existing_game_id: proposal.existing_game_id,
            proposer_id: proposal.proposer_id,
            guild_id: proposal.guild_id,
            proposer: {
                id: proposal.proposer.id,
                name: proposal.proposer.name,
                username: proposal.proposer.username,
            },
            votes: proposal.votes.map((vote) => ({
                id: vote.id,
                user_id: vote.user_id,
                approved: vote.approved,
                user: {
                    id: vote.user.id,
                    name: vote.user.name,
                    username: vote.user.username,
                },
            })),
            created_at: proposal.created_at,
            active_member_count: activeMemberCount,
            approval_quorum: approvalQuorum,
        }));
    } catch (err) {
        console.error("Erro ao buscar propostas pendentes:", err);
        return [];
    }
}

