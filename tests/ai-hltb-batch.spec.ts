import { test, expect } from "@playwright/test";
import { prisma } from "../src/lib/prisma";
import bcrypt from "bcryptjs";

test.describe("AI HLTB: Batch Updates & Intelligent Case-Insensitive Cache (Audit 3.2)", () => {
    test("unauthenticated request to /api/ai/hltb returns 401 Unauthorized", async ({ request }) => {
        const res = await request.post("/api/ai/hltb", {
            data: { titles: ["Zelda"] },
        });
        expect(res.status()).toBe(401);
        const data = await res.json();
        expect(data.error).toBe("Unauthorized");
    });

    test("invalid request body validation (empty, missing or > 6 titles) returns 400 Bad Request", async ({ page }) => {
        const timestamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const testEmail = `hltb_val_${timestamp}@e2e.local`;
        const testPassword = "testPassword123";

        // Create test user
        const hashedPassword = await bcrypt.hash(testPassword, 10);
        const user = await prisma.user.create({
            data: {
                username: `hltb_val_${timestamp}`,
                email: testEmail,
                password: hashedPassword,
            },
        });

        try {
            // Log in (PT-BR)
            await page.goto("/login", { waitUntil: "load" });
            await page.getByLabel("E-mail").fill(testEmail);
            await page.getByLabel("Senha").fill(testPassword);
            await page.getByRole("button", { name: "Entrar" }).click();
            await expect(page.locator("body")).toContainText(`@hltb_val_${timestamp}`, {
                timeout: 15000,
            });

            // 1. Missing titles array
            const resNoTitles = await page.request.post("/api/ai/hltb", {
                data: {},
            });
            expect(resNoTitles.status()).toBe(400);

            // 2. Empty titles array
            const resEmptyTitles = await page.request.post("/api/ai/hltb", {
                data: { titles: [] },
            });
            expect(resEmptyTitles.status()).toBe(400);

            // 3. More than 6 distinct titles
            const resTooMany = await page.request.post("/api/ai/hltb", {
                data: { titles: ["G1", "G2", "G3", "G4", "G5", "G6", "G7"] },
            });
            expect(resTooMany.status()).toBe(400);
            expect((await resTooMany.json()).error).toContain("Maximum of 6 titles");

            // 4. More than 20 raw titles (C3 DoS guard)
            const resTooManyRaw = await page.request.post("/api/ai/hltb", {
                data: { titles: Array.from({ length: 21 }, () => "Duplicate Title") },
            });
            expect(resTooManyRaw.status()).toBe(400);
            expect((await resTooManyRaw.json()).error).toContain("Maximum of 20 raw titles");
        } finally {
            await prisma.user.delete({ where: { id: user.id } });
        }
    });

    test("case-insensitive cache and deduplication returns instant results without calling AI (token savings)", async ({ page }) => {
        const timestamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const testEmail = `hltb_cache_${timestamp}@e2e.local`;
        const testPassword = "testPassword123";

        // Create test user and cached games in DB
        const hashedPassword = await bcrypt.hash(testPassword, 10);
        const user = await prisma.user.create({
            data: {
                username: `hltb_cache_${timestamp}`,
                email: testEmail,
                password: hashedPassword,
            },
        });

        const game1 = await prisma.game.create({
            data: {
                title: `Chrono Trigger Special ${timestamp}`,
                quest_type: "MAIN_QUEST",
                hltb_time: 23,
            },
        });

        const game2 = await prisma.game.create({
            data: {
                title: `Final Fantasy VI Special ${timestamp}`,
                quest_type: "MAIN_QUEST",
                hltb_time: 35,
            },
        });

        try {
            // Log in (PT-BR)
            await page.goto("/login", { waitUntil: "load" });
            await page.getByLabel("E-mail").fill(testEmail);
            await page.getByLabel("Senha").fill(testPassword);
            await page.getByRole("button", { name: "Entrar" }).click();
            await expect(page.locator("body")).toContainText(`@hltb_cache_${timestamp}`, {
                timeout: 15000,
            });

            // Request with lowercase, uppercase and trailing spaces + duplicates
            const cacheRes = await page.request.post("/api/ai/hltb", {
                data: {
                    titles: [
                        `Chrono Trigger Special ${timestamp}`.toLowerCase(),
                        `  Chrono Trigger Special ${timestamp}  `,
                        `Final Fantasy VI Special ${timestamp}`.toUpperCase(),
                    ],
                },
            });
            const cacheResult = { status: cacheRes.status(), body: await cacheRes.json() };

            expect(cacheResult.status).toBe(200);
            expect(cacheResult.body.results).toBeDefined();
            expect(Array.isArray(cacheResult.body.results)).toBe(true);

            // Deduplication should result in exactly 2 distinct titles
            expect(cacheResult.body.results.length).toBe(2);

            const r1 = cacheResult.body.results.find((r: { title: string }) =>
                r.title.toLowerCase().includes("chrono trigger special")
            );
            expect(r1).toBeDefined();
            expect(r1.mainStory).toBe(23);

            const r2 = cacheResult.body.results.find((r: { title: string }) =>
                r.title.toLowerCase().includes("final fantasy vi special")
            );
            expect(r2).toBeDefined();
            expect(r2.mainStory).toBe(35);
        } finally {
            await prisma.game.deleteMany({
                where: { id: { in: [game1.id, game2.id] } },
            });
            await prisma.user.delete({ where: { id: user.id } });
        }
    });

    test("batch update transaction applies atomic updates to multiple games in DB", async () => {
        const timestamp = Date.now();
        // Create 3 games without HLTB time
        const g1 = await prisma.game.create({
            data: { title: `Batch Game One ${timestamp}`, quest_type: "SIDE_QUEST" },
        });
        const g2 = await prisma.game.create({
            data: { title: `Batch Game Two ${timestamp}`, quest_type: "SIDE_QUEST" },
        });
        const g3 = await prisma.game.create({
            data: { title: `Batch Game Three ${timestamp}`, quest_type: "SIDE_QUEST" },
        });

        try {
            // Simulate the batch transaction logic from route.ts
            const simulatedAiResults = [
                { title: `batch game one ${timestamp}`, mainStory: 8 },
                { title: `Batch Game Two ${timestamp}`, mainStory: 14 },
                { title: `BATCH GAME THREE ${timestamp}`, mainStory: 3 },
            ];

            const updateOperations = simulatedAiResults.map((r) =>
                prisma.game.updateMany({
                    where: {
                        title: {
                            equals: r.title.trim(),
                            mode: "insensitive",
                        },
                    },
                    data: { hltb_time: r.mainStory },
                })
            );

            const txResults = await prisma.$transaction(updateOperations);
            expect(txResults.length).toBe(3);

            // Verify in DB that all were updated
            const updated1 = await prisma.game.findUnique({ where: { id: g1.id } });
            const updated2 = await prisma.game.findUnique({ where: { id: g2.id } });
            const updated3 = await prisma.game.findUnique({ where: { id: g3.id } });

            expect(updated1?.hltb_time).toBe(8);
            expect(updated2?.hltb_time).toBe(14);
            expect(updated3?.hltb_time).toBe(3);
        } finally {
            await prisma.game.deleteMany({
                where: { id: { in: [g1.id, g2.id, g3.id] } },
            });
        }
    });
});
