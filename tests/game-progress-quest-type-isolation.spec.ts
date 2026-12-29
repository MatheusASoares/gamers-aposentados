import { test, expect } from "@playwright/test";
import { prisma } from "../src/lib/prisma";
import {
    resolveProgressQuestType,
    buildProgressQuestTypeWhere,
} from "../src/lib/quest-validation";
import { computeGuildGamificationData } from "../src/lib/guild-gamification-utils";
import {
    getUserPersonalActiveQuestsCore,
    getUserPersonalQuestHistoryCore as getUserPersonalQuestHistory,
} from "../src/lib/personal-quests-core";

test.describe("GameProgress.quest_type — Resolução e Isolamento (Unitário)", () => {
    test("resolveProgressQuestType prioriza progress.quest_type sobre game.quest_type", () => {
        expect(
            resolveProgressQuestType({
                quest_type: "MAIN_QUEST",
                game: { quest_type: "SIDE_QUEST" },
            }),
        ).toBe("MAIN_QUEST");

        expect(
            resolveProgressQuestType({
                quest_type: "SIDE_QUEST",
                game: { quest_type: "MAIN_QUEST" },
            }),
        ).toBe("SIDE_QUEST");
    });

    test("resolveProgressQuestType faz fallback para game.quest_type quando quest_type é null/undefined", () => {
        expect(
            resolveProgressQuestType({
                quest_type: null,
                game: { quest_type: "SIDE_QUEST" },
            }),
        ).toBe("SIDE_QUEST");

        expect(
            resolveProgressQuestType({
                game: { quest_type: "MAIN_QUEST" },
            }),
        ).toBe("MAIN_QUEST");
    });

    test("buildProgressQuestTypeWhere gera filtro OR compatível com registros legados", () => {
        expect(buildProgressQuestTypeWhere("MAIN_QUEST")).toEqual({
            OR: [
                { quest_type: "MAIN_QUEST" },
                { quest_type: null, game: { quest_type: "MAIN_QUEST" } },
            ],
        });
    });

    test("computeGuildGamificationData usa progress.quest_type ao pontuar XP da guilda", () => {
        const result = computeGuildGamificationData({
            members: [
                {
                    user_id: "u1",
                    is_active: true,
                    user: {
                        gameProgress: [
                            {
                                is_platinum: false,
                                quest_type: "MAIN_QUEST",
                                game: {
                                    id: "g1",
                                    title: "Hades",
                                    quest_type: "SIDE_QUEST", // criado como favorito
                                    hltb_time: 20,
                                },
                            },
                        ],
                        reviews: [],
                        contractProgresses: [],
                    },
                },
            ],
        });

        // MAIN_QUEST (20h): baseHonor 400 + 20 * 15 = 700 XP (SIDE_QUEST seria 200 + 20 * 10 = 400)
        expect(result.breakdown.gamesXP).toBe(700);
    });
});

test.describe("GameProgress.quest_type — Isolamento Multi-Usuário (Integração DB)", () => {
    let userAId = "";
    let userBId = "";
    let sharedGameId = "";

    test.beforeEach(async () => {
        const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const userA = await prisma.user.create({
            data: {
                email: `qtype_a_${suffix}@testdomain.com`,
                username: `qtype_a_${suffix}`,
            },
        });
        userAId = userA.id;

        const userB = await prisma.user.create({
            data: {
                email: `qtype_b_${suffix}@testdomain.com`,
                username: `qtype_b_${suffix}`,
            },
        });
        userBId = userB.id;

        // Simula um jogo criado inicialmente como favorito (SIDE_QUEST)
        const game = await prisma.game.create({
            data: {
                title: `Shared Favorite Game ${suffix}`,
                quest_type: "SIDE_QUEST",
                hltb_time: 25,
                nominated_by_id: userAId,
            },
        });
        sharedGameId = game.id;
    });

    test.afterEach(async () => {
        if (sharedGameId) {
            await prisma.gameProgress.deleteMany({ where: { game_id: sharedGameId } });
            await prisma.game.deleteMany({ where: { id: sharedGameId } });
        }
        if (userAId) await prisma.user.deleteMany({ where: { id: userAId } });
        if (userBId) await prisma.user.deleteMany({ where: { id: userBId } });
    });

    test("Usuário A joga favorito (SIDE_QUEST) como MAIN_QUEST enquanto Usuário B joga como SIDE_QUEST sem conflito", async () => {
        await prisma.gameProgress.create({
            data: {
                user_id: userAId,
                game_id: sharedGameId,
                status: "ACTIVE",
                quest_type: "MAIN_QUEST",
                progress_percentage: 20,
            },
        });

        await prisma.gameProgress.create({
            data: {
                user_id: userBId,
                game_id: sharedGameId,
                status: "ACTIVE",
                quest_type: "SIDE_QUEST",
                progress_percentage: 10,
            },
        });

        const activeA = await getUserPersonalActiveQuestsCore(userAId);
        expect(activeA.activeMain?.gameId).toBe(sharedGameId);
        expect(activeA.activeSide).toBeNull();

        const activeB = await getUserPersonalActiveQuestsCore(userBId);
        expect(activeB.activeSide?.gameId).toBe(sharedGameId);
        expect(activeB.activeMain).toBeNull();

        // Verifica que a trava de slot identifica corretamente a MAIN_QUEST ativa do Usuário A
        const activeMainSlotA = await prisma.gameProgress.findFirst({
            where: {
                user_id: userAId,
                status: "ACTIVE",
                ...buildProgressQuestTypeWhere("MAIN_QUEST"),
            },
        });
        expect(activeMainSlotA?.game_id).toBe(sharedGameId);

        // Histórico pessoal preserva MAIN_QUEST para A e SIDE_QUEST para B, sem mutar games.quest_type
        const historyA = await getUserPersonalQuestHistory(userAId);
        const historyB = await getUserPersonalQuestHistory(userBId);
        expect(historyA[0]?.questType).toBe("MAIN_QUEST");
        expect(historyB[0]?.questType).toBe("SIDE_QUEST");

        const dbGame = await prisma.game.findUnique({ where: { id: sharedGameId } });
        expect(dbGame?.quest_type).toBe("SIDE_QUEST");
    });
});
