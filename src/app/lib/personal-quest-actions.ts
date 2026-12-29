"use server";

import { randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { Prisma, QuestType } from "@prisma/client";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import {
    buildProgressQuestTypeWhere,
    personalGameInputSchema,
    QuestDomainError,
    rollPersonalQuestSchema,
} from "@/lib/quest-validation";
import {
    getUserPersonalActiveQuestsCore,
    type ActiveQuestDTO,
} from "@/lib/personal-quests-core";

export interface PersonalGameInput {
    title: string;
    igdb_id?: string | null;
    cover_url?: string | null;
    artwork_url?: string | null;
    quest_type: QuestType;
    hltb_time?: number | null;
    platform?: string | null;
}

/**
 * Busca as quests ativas do usuário autenticado (Main e Side).
 */
export async function getUserPersonalActiveQuests(): Promise<{
    activeMain: ActiveQuestDTO | null;
    activeSide: ActiveQuestDTO | null;
}> {
    const session = await auth();
    const targetId = session?.user?.id;
    if (!targetId) return { activeMain: null, activeSide: null };

    return getUserPersonalActiveQuestsCore(targetId);
}

/**
 * Ativa diretamente um jogo como Main Quest ou Side Quest pessoal para o usuário logado.
 * Possui trava estrita: rejeita se o usuário já tiver uma quest ativa na mesma categoria.
 */
export async function setPersonalActiveQuest(data: PersonalGameInput) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado." };
    }

    const parsed = personalGameInputSchema.safeParse(data);
    if (!parsed.success) {
        return {
            success: false,
            error: parsed.error.issues[0]?.message || "Dados do jogo inválidos.",
        };
    }

    const validData = parsed.data;
    const normalizedIgdbId = validData.igdb_id ? validData.igdb_id.trim() || null : null;
    const normalizedCoverUrl = validData.cover_url ? validData.cover_url.trim() || null : null;
    const normalizedArtworkUrl = validData.artwork_url ? validData.artwork_url.trim() || null : null;

    try {
        const result = await prisma.$transaction(async (tx) => {
            // 0. Lock pessimista no usuário para impedir ativação concorrente de duas quests na mesma categoria
            await tx.$executeRaw`SELECT id FROM users WHERE id = ${session.user.id} FOR UPDATE`;

            // 1. Trava estrita: Se o usuário já tiver uma quest ACTIVE da mesma categoria, bloquear nova seleção
            const currentActive = await tx.gameProgress.findFirst({
                where: {
                    user_id: session.user.id,
                    status: "ACTIVE",
                    ...buildProgressQuestTypeWhere(validData.quest_type),
                },
                select: {
                    game: { select: { title: true } },
                },
            });

            if (currentActive) {
                throw new QuestDomainError(
                    `Você já possui uma ${validData.quest_type === "MAIN_QUEST" ? "Main Quest" : "Side Quest"} ativa ("${currentActive.game.title}"). Complete ou drope a quest atual antes de selecionar um novo jogo.`
                );
            }

            // 2. Localizar ou criar o registro do jogo
            let game = null;
            if (normalizedIgdbId) {
                game = await tx.game.findUnique({
                    where: { igdb_id: normalizedIgdbId },
                });
            }

            if (!game) {
                game = await tx.game.findFirst({
                    where: { title: { equals: validData.title, mode: "insensitive" } },
                });
            }

            if (!game) {
                game = await tx.game.create({
                    data: {
                        title: validData.title,
                        igdb_id: normalizedIgdbId,
                        cover_url: normalizedCoverUrl,
                        artwork_url: normalizedArtworkUrl,
                        quest_type: validData.quest_type,
                        hltb_time: validData.hltb_time ?? null,
                        platform: validData.platform || "PC",
                        nominated_by_id: session.user.id,
                    },
                });
            }

            // 3. Bloquear reativação de COMPLETED e resetar progresso ao reativar DROPPED/SUGGESTED
            const existingProgress = await tx.gameProgress.findUnique({
                where: {
                    user_id_game_id: {
                        user_id: session.user.id,
                        game_id: game.id,
                    },
                },
            });

            if (existingProgress?.status === "COMPLETED") {
                throw new QuestDomainError(
                    "Este jogo já foi concluído e não pode ser reativado."
                );
            }

            const now = new Date();
            const userProgress = existingProgress
                ? await tx.gameProgress.update({
                      where: { id: existingProgress.id },
                      data: {
                          status: "ACTIVE",
                          quest_type: validData.quest_type,
                          progress_percentage: 0,
                          start_date: now,
                          end_date: null,
                      },
                  })
                : await tx.gameProgress.create({
                      data: {
                          user_id: session.user.id,
                          game_id: game.id,
                          status: "ACTIVE",
                          quest_type: validData.quest_type,
                          progress_percentage: 0,
                          start_date: now,
                      },
                  });

            return { success: true, game, userProgress };
        });

        revalidatePath("/");
        revalidatePath("/randomizer");
        revalidatePath("/board");
        revalidatePath("/quests");
        return result;
    } catch (error) {
        console.error("Erro ao definir quest pessoal:", error);
        return {
            success: false,
            error: error instanceof QuestDomainError ? error.message : "Falha ao definir quest ativa.",
        };
    }
}

/**
 * Realiza um sorteio solo entre os jogos indicados pelo usuário e ativa o vencedor como sua quest pessoal.
 * Possui trava estrita: rejeita se o usuário já tiver uma quest ativa na mesma categoria.
 */
export async function rollPersonalQuest(
    candidates: PersonalGameInput[],
    questType: QuestType,
) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado." };
    }

    const parsed = rollPersonalQuestSchema.safeParse({ candidates, questType });
    if (!parsed.success) {
        return {
            success: false,
            error: parsed.error.issues[0]?.message || "Candidatos inválidos para sorteio.",
        };
    }

    const { candidates: validCandidates, questType: validQuestType } = parsed.data;

    try {
        const result = await prisma.$transaction(async (tx) => {
            // 0. Lock pessimista no usuário para impedir sorteio/ativação concorrente na mesma categoria
            await tx.$executeRaw`SELECT id FROM users WHERE id = ${session.user.id} FOR UPDATE`;

            // 1. Trava estrita: Se o usuário já tiver uma quest ACTIVE da mesma categoria, bloquear novo sorteio
            const currentActive = await tx.gameProgress.findFirst({
                where: {
                    user_id: session.user.id,
                    status: "ACTIVE",
                    ...buildProgressQuestTypeWhere(validQuestType),
                },
                select: {
                    game: { select: { title: true } },
                },
            });

            if (currentActive) {
                throw new QuestDomainError(
                    `Você já possui uma ${validQuestType === "MAIN_QUEST" ? "Main Quest" : "Side Quest"} ativa ("${currentActive.game.title}"). Complete ou drope a quest atual antes de realizar um novo sorteio.`
                );
            }

            // 2. Verificar se algum candidato já foi concluído pelo usuário antes de sortear
            const orFilters: Prisma.GameWhereInput[] = [];
            for (const candidate of validCandidates) {
                const igdbId = candidate.igdb_id ? candidate.igdb_id.trim() : "";
                if (igdbId) {
                    orFilters.push({ igdb_id: igdbId });
                }
                orFilters.push({ title: { equals: candidate.title, mode: "insensitive" } });
            }

            if (orFilters.length > 0) {
                const completedProgress = await tx.gameProgress.findFirst({
                    where: {
                        user_id: session.user.id,
                        status: "COMPLETED",
                        game: { OR: orFilters },
                    },
                    select: {
                        game: { select: { title: true } },
                    },
                });

                if (completedProgress) {
                    throw new QuestDomainError(
                        `Um ou mais jogos selecionados já foram concluídos ("${completedProgress.game.title}") e não podem ser sorteados novamente.`
                    );
                }
            }

            // 3. Sortear um vencedor aleatório (CSPRNG)
            const randomIndex = randomInt(0, validCandidates.length);
            const picked = validCandidates[randomIndex];
            const pickedIgdbId = picked.igdb_id ? picked.igdb_id.trim() || null : null;
            const pickedCoverUrl = picked.cover_url ? picked.cover_url.trim() || null : null;
            const pickedArtworkUrl = picked.artwork_url ? picked.artwork_url.trim() || null : null;

            // 4. Localizar ou criar o jogo vencedor
            let game = null;
            if (pickedIgdbId) {
                game = await tx.game.findUnique({
                    where: { igdb_id: pickedIgdbId },
                });
            }

            if (!game) {
                game = await tx.game.findFirst({
                    where: { title: { equals: picked.title, mode: "insensitive" } },
                });
            }

            if (!game) {
                game = await tx.game.create({
                    data: {
                        title: picked.title,
                        igdb_id: pickedIgdbId,
                        cover_url: pickedCoverUrl,
                        artwork_url: pickedArtworkUrl,
                        quest_type: validQuestType,
                        hltb_time: picked.hltb_time ?? null,
                        platform: picked.platform || "PC",
                        nominated_by_id: session.user.id,
                    },
                });
            }

            // 5. Garantir que o jogo vencedor não esteja COMPLETED e resetar progresso ao reativar DROPPED/SUGGESTED
            const existingProgress = await tx.gameProgress.findUnique({
                where: {
                    user_id_game_id: {
                        user_id: session.user.id,
                        game_id: game.id,
                    },
                },
            });

            if (existingProgress?.status === "COMPLETED") {
                throw new QuestDomainError(
                    "Este jogo já foi concluído e não pode ser sorteado novamente."
                );
            }

            const now = new Date();
            const userProgress = existingProgress
                ? await tx.gameProgress.update({
                      where: { id: existingProgress.id },
                      data: {
                          status: "ACTIVE",
                          quest_type: validQuestType,
                          progress_percentage: 0,
                          start_date: now,
                          end_date: null,
                      },
                  })
                : await tx.gameProgress.create({
                      data: {
                          user_id: session.user.id,
                          game_id: game.id,
                          status: "ACTIVE",
                          quest_type: validQuestType,
                          progress_percentage: 0,
                          start_date: now,
                      },
                  });

            return { success: true, game, userProgress };
        });

        revalidatePath("/");
        revalidatePath("/randomizer");
        revalidatePath("/board");
        revalidatePath("/quests");
        return result;
    } catch (error) {
        console.error("Erro ao sortear quest pessoal:", error);
        return {
            success: false,
            error: error instanceof QuestDomainError ? error.message : "Falha ao realizar sorteio.",
        };
    }
}
