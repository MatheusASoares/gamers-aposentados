"use server";

import { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { getRandomizerStatus } from "./quest-actions";
import { getActiveGuild } from "./guild-actions";
import {
    gameSelectionSchema,
    QuestDomainError,
    specialGameInputSchema,
} from "@/lib/quest-validation";
import { getPastIncompleteGamesCore } from "@/lib/past-incomplete-games-core";

// ---------- Types ----------

export interface PoolEntryData {
    id: string; // PoolEntry ID (from DB)
    gameTitle: string;
    gameImageUrl: string;
    gameIgdbId: string; // ID from IGDB search (or fallback to DB id)
    gameId?: string; // Internal DB game_id
    userId: string;
    userName: string;
    hltb_time?: number | null;
}

export interface PoolData {
    poolId: string;
    guildId?: string | null;
    questType: "MAIN" | "SIDE";
    status: import("@prisma/client").$Enums.PoolStatus;
    entries: PoolEntryData[];
    winnerId?: string | null;
    winnerTitle?: string | null;
    winnerImageUrl?: string | null;
}

/**
 * Valida se um jogo é elegível para entrar em uma pool da Guilda.
 * Regras:
 * 1. Não pode estar completo (COMPLETED) por nenhum membro ativo da guilda.
 * 2. Não pode estar ativo (ACTIVE) por nenhum membro ativo da guilda.
 * 3. Se possuir progresso, só pode entrar se TODOS os membros ativos que jogaram tiverem status DROPPED.
 */
export async function validateGameEligibilityForPool(
    tx: Prisma.TransactionClient,
    gameId: string,
    guildId?: string,
    preloadedActiveUserIds?: string[],
): Promise<{ eligible: boolean; error?: string }> {
    let activeUserIds: string[] = [];

    if (preloadedActiveUserIds) {
        activeUserIds = preloadedActiveUserIds;
    } else if (guildId) {
        const activeMembers = await tx.guildMember.findMany({
            where: { guild_id: guildId, is_active: true },
            select: { user_id: true },
        });
        activeUserIds = activeMembers.map((m) => m.user_id);
    } else {
        // Fallback apenas quando não houver guildId informado
        const founderGuild = await tx.guild.findFirst({
            where: { slug: { in: ["fundadores", "aposentados"] } },
            include: { members: { where: { is_active: true } } },
        });
        if (founderGuild) {
            activeUserIds = founderGuild.members.map((m) => m.user_id);
        }
    }

    if (activeUserIds.length === 0) {
        return { eligible: true };
    }

    const progresses = await tx.gameProgress.findMany({
        where: {
            game_id: gameId,
            user_id: { in: activeUserIds },
        },
    });

    if (progresses.length === 0) {
        return { eligible: true };
    }

    // Regra 1: Se o jogo for completed por 1 player ativo ele não pode participar de quest novamente
    const hasCompleted = progresses.some((p) => p.status === "COMPLETED" || p.progress_percentage === 100);
    if (hasCompleted) {
        return {
            eligible: false,
            error: "Este jogo já foi completado por pelo menos um dos membros da guilda e não pode participar novamente.",
        };
    }

    // Regra 2: Se estiver ativo para algum jogador
    const hasActive = progresses.some((p) => p.status === "ACTIVE");
    if (hasActive) {
        return {
            eligible: false,
            error: "Este jogo já está ativo em uma quest em andamento para um dos membros da guilda.",
        };
    }

    // Regra 3: Se algum jogador dropou o jogo, só pode entrar se todos que jogaram tiverem status DROPPED
    const hasDropped = progresses.some((p) => p.status === "DROPPED");
    if (hasDropped) {
        const droppedCount = progresses.filter((p) => p.status === "DROPPED").length;
        if (droppedCount < progresses.length) {
            return {
                eligible: false,
                error: "Este jogo possui progresso não abandonado (dropped) por todos os membros que o iniciaram.",
            };
        }
    }

    return { eligible: true };
}

// ---------- Get or Create Open Pool ----------

export async function getOpenPool(
    questType: "MAIN" | "SIDE",
    targetGuildId?: string
): Promise<PoolData | null> {
    const session = await auth();
    if (!session?.user?.id) return null;

    let guildId = targetGuildId;
    if (!guildId) {
        const activeGuild = await getActiveGuild();
        guildId = activeGuild?.id;
    }

    if (!guildId) return null;

    const membership = await prisma.guildMember.findUnique({
        where: { guild_id_user_id: { guild_id: guildId, user_id: session.user.id } },
        select: { id: true },
    });
    if (!membership) return null;

    const typeEnum = questType === "MAIN" ? "MAIN_QUEST" : "SIDE_QUEST";

    try {
        const pool = await prisma.pool.findFirst({
            where: {
                guild_id: guildId,
                type: typeEnum,
                status: "OPEN",
            },
            include: {
                entries: {
                    include: {
                        game: true,
                        user: { select: { id: true, name: true, username: true } },
                    },
                },
                winner_game: true,
            },
        });

        if (!pool) return null;

        return {
            poolId: pool.id,
            guildId: pool.guild_id,
            questType,
            status: pool.status,
            entries: pool.entries.map((e) => ({
                id: e.id,
                gameTitle: e.game.title,
                gameImageUrl: e.game.cover_url || "",
                gameIgdbId: e.game.igdb_id || e.game.id,
                gameId: e.game.id,
                userId: e.user_id,
                userName: e.user.name || e.user.username || "Unknown",
                hltb_time: e.game.hltb_time,
            })),
            winnerId: pool.winner_game_id,
            winnerTitle: pool.winner_game?.title,
            winnerImageUrl: pool.winner_game?.cover_url,
        };
    } catch (error) {
        console.error("Error fetching open pool:", error);
        return null;
    }
}

// ---------- Save Selections (Batch) ----------

export interface GameSelection {
    igdbId: string;
    nome: string;
    imageUrl: string;
}

export async function saveSelections(
    questType: "MAIN" | "SIDE",
    games: GameSelection[],
    targetGuildId?: string
) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    const userId = session.user.id;

    let guildId = targetGuildId;
    if (!guildId) {
        const activeGuild = await getActiveGuild();
        guildId = activeGuild?.id;
    }

    if (!guildId) {
        return { success: false, error: "Selecione uma guilda para adicionar indicações." };
    }

    // Validar se o usuário é membro ativo da guilda
    const membership = await prisma.guildMember.findUnique({
        where: {
            guild_id_user_id: {
                guild_id: guildId,
                user_id: userId,
            },
        },
    });

    if (!membership) {
        return {
            success: false,
            error: "Você não é membro desta guilda.",
        };
    }

    if (!membership.is_active) {
        return {
            success: false,
            error: "Apenas membros ativos da guilda podem enviar indicações (espectadores não participam do sorteio).",
        };
    }

    const typeEnum = questType === "MAIN" ? "MAIN_QUEST" : "SIDE_QUEST";
    const targetGuild = await prisma.guild.findUnique({
        where: { id: guildId },
        select: {
            quest_mode: true,
            main_quest_nominations: true,
            side_quest_nominations: true,
        },
    });

    if (targetGuild?.quest_mode === "ONLY_MAIN" && questType === "SIDE") {
        return {
            success: false,
            error: "Esta guilda está configurada para jogar apenas Main Quests.",
        };
    }

    const guildQuota = questType === "MAIN"
        ? (targetGuild?.main_quest_nominations ?? 2)
        : (targetGuild?.side_quest_nominations ?? 3);
    const maxPerPerson = guildQuota;

    const parsedGames = z.array(gameSelectionSchema).safeParse(games);
    if (!parsedGames.success) {
        return {
            success: false,
            error: parsedGames.error.issues[0]?.message || "Indicações inválidas.",
        };
    }
    const validGames = parsedGames.data;

    if (validGames.length > maxPerPerson) {
        return {
            success: false,
            error: `Máximo de ${maxPerPerson} jogos por pessoa para ${questType} Quest`,
        };
    }

    try {
        const result = await prisma.$transaction(async (tx) => {
            // 0. LOCK PESSIMISTA NA GUILDA para evitar criação concorrente de dois potes OPEN
            await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;

            // Revalidar quest_mode e cota com dados atualizados sob lock
            const freshGuild = await tx.guild.findUnique({
                where: { id: guildId },
                select: {
                    quest_mode: true,
                    main_quest_nominations: true,
                    side_quest_nominations: true,
                },
            });

            if (freshGuild?.quest_mode === "ONLY_MAIN" && questType === "SIDE") {
                throw new QuestDomainError("Esta guilda está configurada para jogar apenas Main Quests.");
            }

            const freshQuota = questType === "MAIN"
                ? (freshGuild?.main_quest_nominations ?? 2)
                : (freshGuild?.side_quest_nominations ?? 3);

            if (validGames.length > freshQuota) {
                throw new QuestDomainError(`Máximo de ${freshQuota} jogos por pessoa para ${questType} Quest`);
            }

            const activeMembers = await tx.guildMember.findMany({
                where: { guild_id: guildId, is_active: true },
                select: { user_id: true },
            });
            const activeUserIds = activeMembers.map((m) => m.user_id);

            // 1. Find or create the OPEN pool for this quest type in this guild
            let pool = await tx.pool.findFirst({
                where: {
                    guild_id: guildId,
                    type: typeEnum,
                    status: "OPEN",
                },
            });

            if (!pool) {
                pool = await tx.pool.create({
                    data: {
                        guild_id: guildId,
                        type: typeEnum,
                        status: "OPEN",
                        month: new Date().getMonth() + 1,
                        year: new Date().getFullYear(),
                    },
                });
            }

            // 2. LOCK PESSIMISTA
            await tx.$executeRaw`SELECT * FROM pools WHERE id = ${pool.id} FOR UPDATE`;

            const freshPool = await tx.pool.findUnique({ where: { id: pool.id } });
            if (!freshPool || freshPool.status !== "OPEN") {
                throw new QuestDomainError("Este pote foi fechado por outro usuário enquanto você salvava.");
            }

            // 3. Remove existing entries from THIS user in THIS pool
            await tx.poolEntry.deleteMany({
                where: {
                    pool_id: pool.id,
                    user_id: userId,
                },
            });

            // 4. Create or find each game and create pool entries
            for (const game of validGames) {
                let dbGame = await tx.game.findFirst({
                    where: {
                        OR: [
                            { igdb_id: game.igdbId },
                            { id: game.igdbId },
                            { title: { equals: game.nome, mode: "insensitive" } },
                        ],
                    },
                });

                if (!dbGame) {
                    dbGame = await tx.game.create({
                        data: {
                            igdb_id: game.igdbId,
                            title: game.nome,
                            cover_url: game.imageUrl || null,
                            quest_type: typeEnum,
                            nominated_by_id: userId,
                        },
                    });
                } else {
                    const eligibility = await validateGameEligibilityForPool(
                        tx,
                        dbGame.id,
                        guildId,
                        activeUserIds,
                    );
                    if (!eligibility.eligible) {
                        throw new QuestDomainError(`Jogo "${dbGame.title}" inválido: ${eligibility.error}`);
                    }

                    const hasValidNewIgdbId = game.igdbId && game.igdbId !== dbGame.id;
                    if ((!dbGame.igdb_id && hasValidNewIgdbId) || (!dbGame.cover_url && game.imageUrl)) {
                        dbGame = await tx.game.update({
                            where: { id: dbGame.id },
                            data: {
                                igdb_id: !dbGame.igdb_id && hasValidNewIgdbId ? game.igdbId : undefined,
                                cover_url: !dbGame.cover_url && game.imageUrl ? game.imageUrl : undefined,
                            },
                        });
                    }
                }

                // Verificar se o jogo já está no pote
                const existingEntry = await tx.poolEntry.findFirst({
                    where: {
                        pool_id: pool.id,
                        game_id: dbGame.id,
                    },
                });

                if (existingEntry) {
                    throw new QuestDomainError(`O jogo "${dbGame.title}" já foi indicado neste sorteio.`);
                }

                await tx.poolEntry.create({
                    data: {
                        pool_id: pool.id,
                        game_id: dbGame.id,
                        user_id: userId,
                    },
                });
            }

            return pool.id;
        });

        revalidatePath("/randomizer");
        return { success: true, poolId: result };
    } catch (error: unknown) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            return {
                success: false,
                error: "Este jogo já foi indicado neste sorteio.",
            };
        }
        console.error("Error saving selections:", error);
        return {
            success: false,
            error: error instanceof QuestDomainError ? error.message : "Erro ao salvar seleções.",
        };
    }
}

// ---------- Execute Roll (Server-Side) with Emergency Support ----------

export async function executeRoll(
    poolId: string,
    options?: { forceEmergency?: boolean }
) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    const userId = session.user.id;

    try {
        const poolBefore = await prisma.pool.findUnique({
            where: { id: poolId },
            include: { guild: { include: { members: { where: { is_active: true } } } } },
        });

        if (!poolBefore) return { success: false, error: "Pote não encontrado." };

        const activeMembers = poolBefore.guild?.members || [];
        const isActiveMember = activeMembers.some((m) => m.user_id === userId);
        if (!poolBefore.guild_id || !isActiveMember) {
            return {
                success: false,
                error: "Acesso negado: apenas membros ativos desta guilda podem realizar o sorteio.",
            };
        }

        const isLeader = activeMembers.some((m) => m.user_id === userId && m.role === "LEADER");

        // Se for sorteio de emergência (forçar com os presentes), apenas líderes podem acionar
        if (options?.forceEmergency && !isLeader) {
            return {
                success: false,
                error: "Apenas líderes da guilda podem realizar o sorteio de emergência antecipado.",
            };
        }

        const result = await prisma.$transaction(async (tx) => {
            // 1. LOCK PESSIMISTA (guilda + pool)
            if (poolBefore.guild_id) {
                await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${poolBefore.guild_id} FOR UPDATE`;
            }
            await tx.$executeRaw`SELECT * FROM pools WHERE id = ${poolId} FOR UPDATE`;

            const pool = await tx.pool.findUnique({
                where: { id: poolId },
                include: {
                    entries: {
                        include: { game: true },
                    },
                },
            });

            if (!pool) throw new QuestDomainError("Pool não encontrada");
            if (pool.status !== "OPEN") throw new QuestDomainError("Pool já foi sorteada ou fechada");
            if (!pool.entries || pool.entries.length === 0) {
                throw new QuestDomainError("O pote está vazio. É necessário pelo menos 1 indicação.");
            }

            const freshGuild = pool.guild_id
                ? await tx.guild.findUnique({
                      where: { id: pool.guild_id },
                      select: {
                          quest_mode: true,
                          main_quest_nominations: true,
                          side_quest_nominations: true,
                      },
                  })
                : null;

            const freshActiveMembers = pool.guild_id
                ? await tx.guildMember.findMany({
                      where: { guild_id: pool.guild_id, is_active: true },
                      select: { user_id: true, role: true },
                  })
                : [];

            if (!pool.guild_id || !freshActiveMembers.some((m) => m.user_id === userId)) {
                throw new QuestDomainError(
                    "Acesso negado: apenas membros ativos desta guilda podem realizar o sorteio."
                );
            }

            if (
                options?.forceEmergency &&
                !freshActiveMembers.some((m) => m.user_id === userId && m.role === "LEADER")
            ) {
                throw new QuestDomainError(
                    "Apenas líderes da guilda podem realizar o sorteio de emergência antecipado."
                );
            }

            if (freshGuild?.quest_mode === "ONLY_MAIN" && pool.type === "SIDE_QUEST") {
                throw new QuestDomainError(
                    "Esta guilda está configurada para jogar apenas Main Quests."
                );
            }

            const activeUserIds = freshActiveMembers.map((m) => m.user_id);

            if (pool.guild_id && activeUserIds.length > 0) {
                const lastClosedPool = await tx.pool.findFirst({
                    where: {
                        guild_id: pool.guild_id,
                        type: pool.type,
                        winner_game_id: { not: null },
                    },
                    orderBy: { created_at: "desc" },
                });

                if (lastClosedPool?.winner_game_id) {
                    const activeProgresses = await tx.gameProgress.findMany({
                        where: {
                            game_id: lastClosedPool.winner_game_id,
                            status: "ACTIVE",
                            user_id: { in: activeUserIds },
                        },
                        select: { id: true },
                    });

                    if (activeProgresses.length > 0) {
                        throw new QuestDomainError(
                            "Já existe um jogo ativo em andamento para esta categoria na guilda. Conclua ou drope antes de sortear."
                        );
                    }
                }
            }

            const typeEnum = pool.type;
            const guildQuota = typeEnum === "MAIN_QUEST"
                ? (freshGuild?.main_quest_nominations ?? 2)
                : (freshGuild?.side_quest_nominations ?? 3);
            const activeMemberCount = freshActiveMembers.length > 0 ? freshActiveMembers.length : 2;
            const totalRequired = guildQuota * activeMemberCount;

            // Se NÃO for sorteio forçado de emergência, exige a cota cheia proporcional
            if (!options?.forceEmergency && pool.entries.length < totalRequired) {
                throw new QuestDomainError(
                    `Pool incompleta: ${pool.entries.length}/${totalRequired} jogos indicados pelos membros ativos.`
                );
            }

            // Revalidar elegibilidade de todas as entradas sob lock antes de sortear
            for (const entry of pool.entries) {
                const eligibility = await validateGameEligibilityForPool(
                    tx,
                    entry.game_id,
                    pool.guild_id ?? undefined,
                    activeUserIds,
                );
                if (!eligibility.eligible) {
                    throw new QuestDomainError(
                        `O jogo "${entry.game.title}" não é mais elegível para sorteio: ${eligibility.error}`
                    );
                }
            }

            // SERVER-SIDE RANDOM (CSPRNG) - Proporcional e transparente
            const randomIndex = randomInt(0, pool.entries.length);
            const winnerEntry = pool.entries[randomIndex];

            // Fechar o pote com o vencedor e atualizar mês/ano do sorteio
            await tx.pool.update({
                where: { id: poolId },
                data: {
                    status: "CLOSED",
                    winner_game_id: winnerEntry.game_id,
                    month: new Date().getMonth() + 1,
                    year: new Date().getFullYear(),
                },
            });

            // Determinar os usuários alvo para criação e ativação do progresso
            const targetUserIds =
                activeUserIds.length > 0
                    ? activeUserIds
                    : Array.from(new Set(pool.entries.map((e) => e.user_id)));

            // Criar GameProgress para todos os membros alvo
            const progressData = [];
            for (const entry of pool.entries) {
                for (const uId of targetUserIds) {
                    progressData.push({
                        user_id: uId,
                        game_id: entry.game_id,
                        status: "SUGGESTED" as const,
                        quest_type: typeEnum,
                    });
                }
            }

            if (progressData.length > 0) {
                await tx.gameProgress.createMany({
                    data: progressData,
                    skipDuplicates: true,
                });
            }

            // Definir o jogo vencedor como ACTIVE para os membros alvo
            await tx.gameProgress.updateMany({
                where: {
                    game_id: winnerEntry.game_id,
                    user_id: { in: targetUserIds },
                    status: { in: ["SUGGESTED", "DROPPED"] },
                },
                data: {
                    status: "ACTIVE",
                    quest_type: typeEnum,
                    start_date: new Date(),
                    end_date: null,
                    progress_percentage: 0,
                },
            });

            return {
                winnerId: winnerEntry.game_id,
                winnerTitle: winnerEntry.game.title,
                winnerImageUrl: winnerEntry.game.cover_url,
                isEmergency: !!options?.forceEmergency,
            };
        });

        revalidatePath("/randomizer");
        revalidatePath("/");
        revalidatePath("/quests");
        revalidatePath("/board");
        return { success: true, ...result };
    } catch (error: unknown) {
        console.error("Error executing roll:", error);
        return {
            success: false,
            error: error instanceof QuestDomainError ? error.message : "Erro ao realizar o sorteio.",
        };
    }
}

// ---------- Fetch Past Incomplete Games ----------

export async function getPastIncompleteGames(targetGuildId?: string) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return { success: false, error: "Usuário não autenticado.", games: [] };
        }

        let guildId = targetGuildId;
        if (!guildId) {
            try {
                const { getActiveGuild } = await import("@/app/lib/guild-actions");
                const activeGuild = await getActiveGuild();
                guildId = activeGuild?.id;
            } catch {
                // Fallback quando executado fora do ciclo HTTP
            }
        }

        if (!guildId) {
            return { success: true, games: [] };
        }

        const membership = await prisma.guildMember.findUnique({
            where: { guild_id_user_id: { guild_id: guildId, user_id: session.user.id } },
            select: { id: true },
        });
        if (!membership) {
            return { success: false, error: "Acesso negado à guilda solicitada.", games: [] };
        }

        return await getPastIncompleteGamesCore(guildId);
    } catch (error) {
        console.error("Error fetching past incomplete games:", error);
        return { success: false, error: "Erro ao buscar jogos incompletos" };
    }
}

// ---------- Insert Special Game Override ----------

export async function insertSpecialGame(
    questType: "MAIN" | "SIDE",
    game: { id?: string; igdbId?: string | null; nome: string; imageUrl?: string | null },
    targetGuildId?: string
) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    const userId = session.user.id;

    let guildId = targetGuildId;
    if (!guildId) {
        const activeGuild = await getActiveGuild();
        guildId = activeGuild?.id;
    }

    if (!guildId) {
        return { success: false, error: "Selecione uma guilda." };
    }

    // Validar se o usuário é líder da guilda
    const membership = await prisma.guildMember.findUnique({
        where: {
            guild_id_user_id: {
                guild_id: guildId,
                user_id: userId,
            },
        },
    });

    if (!membership || membership.role !== "LEADER") {
        return {
            success: false,
            error: "Apenas líderes da guilda podem inserir um jogo especial diretamente.",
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

    const typeEnum = questType === "MAIN" ? "MAIN_QUEST" : "SIDE_QUEST";

    const guildConfig = await prisma.guild.findUnique({
        where: { id: guildId },
        select: { quest_mode: true },
    });
    if (guildConfig?.quest_mode === "ONLY_MAIN" && questType === "SIDE") {
        return {
            success: false,
            error: "Esta guilda está configurada para jogar apenas Main Quests.",
        };
    }

    // Validar se já existe um jogo ativo (travado)
    const status = await getRandomizerStatus(typeEnum, guildId);
    if (status.locked) {
        return {
            success: false,
            error: status.message || "Já existe um jogo ativo para esta quest.",
        };
    }

    try {
        const result = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;

            const freshGuild = await tx.guild.findUnique({
                where: { id: guildId },
                select: { quest_mode: true },
            });
            if (freshGuild?.quest_mode === "ONLY_MAIN" && questType === "SIDE") {
                throw new QuestDomainError(
                    "Esta guilda está configurada para jogar apenas Main Quests."
                );
            }

            const activeMembers = await tx.guildMember.findMany({
                where: { guild_id: guildId, is_active: true },
                select: { user_id: true },
            });
            const activeUserIds = activeMembers.map((m) => m.user_id);

            if (activeUserIds.length > 0) {
                const lastPool = await tx.pool.findFirst({
                    where: {
                        guild_id: guildId,
                        type: typeEnum,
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
                        throw new QuestDomainError("Já existe um jogo ativo para esta quest na guilda.");
                    }
                }
            }

            let dbGame;
            if (validGame.id) {
                dbGame = await tx.game.findUnique({ where: { id: validGame.id } });
            } else {
                dbGame = await tx.game.findFirst({
                    where: {
                        OR: [
                            validGame.igdbId ? { igdb_id: validGame.igdbId } : undefined,
                            { title: { equals: validGame.nome, mode: "insensitive" } },
                        ].filter(Boolean) as Prisma.GameWhereInput[],
                    },
                });
            }

            if (!dbGame) {
                dbGame = await tx.game.create({
                    data: {
                        igdb_id: validGame.igdbId || null,
                        title: validGame.nome,
                        cover_url: validGame.imageUrl || null,
                        quest_type: typeEnum,
                        nominated_by_id: userId,
                        is_special_release: true,
                    },
                });
            } else {
                const eligibility = await validateGameEligibilityForPool(
                    tx,
                    dbGame.id,
                    guildId,
                    activeUserIds,
                );
                if (!eligibility.eligible) {
                    throw new QuestDomainError(`Jogo "${dbGame.title}" inválido: ${eligibility.error}`);
                }

                dbGame = await tx.game.update({
                    where: { id: dbGame.id },
                    data: {
                        igdb_id: dbGame.igdb_id || validGame.igdbId || null,
                        cover_url: dbGame.cover_url || validGame.imageUrl || null,
                        is_special_release: true,
                    },
                });
            }

            // Criar sempre uma pool fechada dedicada is_special: true, preservando qualquer pote OPEN existente
            const pool = await tx.pool.create({
                data: {
                    guild_id: guildId,
                    type: typeEnum,
                    status: "CLOSED",
                    winner_game_id: dbGame.id,
                    is_special: true,
                    month: new Date().getMonth() + 1,
                    year: new Date().getFullYear(),
                },
            });

            await tx.poolEntry.create({
                data: {
                    pool_id: pool.id,
                    game_id: dbGame.id,
                    user_id: userId,
                },
            });

            if (activeUserIds.length > 0) {
                const now = new Date();
                await tx.gameProgress.createMany({
                    data: activeUserIds.map((memberId) => ({
                        user_id: memberId,
                        game_id: dbGame.id,
                        status: "ACTIVE" as const,
                        quest_type: typeEnum,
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
                        quest_type: typeEnum,
                        progress_percentage: 0,
                        start_date: now,
                        end_date: null,
                    },
                });
            }

            return {
                poolId: pool.id,
                winnerId: dbGame.id,
                winnerTitle: dbGame.title,
                winnerImageUrl: dbGame.cover_url,
            };
        });

        revalidatePath("/randomizer");
        revalidatePath("/");
        return { success: true, ...result };
    } catch (error: unknown) {
        console.error("Error inserting special game:", error);
        return {
            success: false,
            error:
                error instanceof QuestDomainError
                    ? error.message
                    : "Erro ao inserir jogo especial.",
        };
    }
}
