import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { getGeminiClient, resetGeminiClientForTests } from "../src/lib/gemini";
import { calculateGameXP, getFailedRollsCountByGameIds } from "../src/app/lib/xp-engine";

const ROOT = process.cwd();

test.describe("Item 4.3 - Código Morto, Dependência Legada e Gemini Lazy", () => {
    test("package.json não possui @google/generative-ai e mantém @google/genai", () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf-8")) as {
            dependencies?: Record<string, string>;
            devDependencies?: Record<string, string>;
        };

        expect(pkg.dependencies?.["@google/generative-ai"]).toBeUndefined();
        expect(pkg.devDependencies?.["@google/generative-ai"]).toBeUndefined();
        expect(pkg.dependencies?.["@google/genai"]).toBeDefined();
    });

    test("src/lib/gemini.ts inicializa de forma lazy sem dotenv.config nem throw no import", () => {
        const geminiSrc = fs.readFileSync(path.join(ROOT, "src/lib/gemini.ts"), "utf-8");
        expect(geminiSrc).not.toContain("dotenv.config");
        expect(geminiSrc).toContain("export function getGeminiClient()");

        const prevKey = process.env.GEMINI_API_KEY;
        try {
            delete process.env.GEMINI_API_KEY;
            resetGeminiClientForTests();
            expect(() => getGeminiClient()).toThrow(/GEMINI_API_KEY/);

            process.env.GEMINI_API_KEY = "test-dummy-key-4-3";
            const c1 = getGeminiClient();
            const c2 = getGeminiClient();
            expect(c1).toBe(c2);
        } finally {
            resetGeminiClientForTests();
            if (prevKey === undefined) {
                delete process.env.GEMINI_API_KEY;
            } else {
                process.env.GEMINI_API_KEY = prevKey;
            }
        }
    });

    test("getFailedRollsCountByGameIds contabiliza sorteios perdidos em pools CLOSED e ativa Bônus de Mofo (+20%)", async () => {
        const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const user = await prisma.user.create({
            data: {
                username: `item43_user_${suffix}`,
                email: `item43_${suffix}@example.local`,
                name: "Item 4.3 Tester",
            },
            select: { id: true },
        });

        const [mofoGame, winnerGame] = await Promise.all([
            prisma.game.create({
                data: {
                    title: `Mofo Game ${suffix}`,
                    quest_type: "MAIN_QUEST",
                    nominated_by_id: user.id,
                    hltb_time: 20,
                },
                select: { id: true },
            }),
            prisma.game.create({
                data: {
                    title: `Winner Game ${suffix}`,
                    quest_type: "MAIN_QUEST",
                    nominated_by_id: user.id,
                    hltb_time: 20,
                },
                select: { id: true },
            }),
        ]);

        const createdPoolIds: string[] = [];

        try {
            // 3 pools CLOSED onde mofoGame perdeu para winnerGame
            for (let i = 0; i < 3; i++) {
                const pool = await prisma.pool.create({
                    data: {
                        type: "MAIN_QUEST",
                        status: "CLOSED",
                        winner_game_id: winnerGame.id,
                        entries: {
                            create: [
                                { game_id: mofoGame.id, user_id: user.id },
                                { game_id: winnerGame.id, user_id: user.id },
                            ],
                        },
                    },
                    select: { id: true },
                });
                createdPoolIds.push(pool.id);
            }

            // 1 pool CLOSED onde mofoGame venceu (não deve contar como derrota)
            const wonPool = await prisma.pool.create({
                data: {
                    type: "MAIN_QUEST",
                    status: "CLOSED",
                    winner_game_id: mofoGame.id,
                    entries: {
                        create: [{ game_id: mofoGame.id, user_id: user.id }],
                    },
                },
                select: { id: true },
            });
            createdPoolIds.push(wonPool.id);

            const counts = await getFailedRollsCountByGameIds([mofoGame.id]);
            const failedCount = counts.get(mofoGame.id) ?? 0;
            expect(failedCount).toBe(3);

            const baseXP = calculateGameXP({
                hltbHours: 20,
                questType: "MAIN_QUEST",
                failedRollsCount: 0,
            });
            const mofoXP = calculateGameXP({
                hltbHours: 20,
                questType: "MAIN_QUEST",
                failedRollsCount: failedCount,
            });
            expect(baseXP).toBe(300);
            expect(mofoXP).toBe(360);
        } finally {
            if (createdPoolIds.length > 0) {
                await prisma.pool.deleteMany({ where: { id: { in: createdPoolIds } } });
            }
            await prisma.game.deleteMany({ where: { id: { in: [mofoGame.id, winnerGame.id] } } });
            await prisma.user.delete({ where: { id: user.id } });
        }
    });
});
