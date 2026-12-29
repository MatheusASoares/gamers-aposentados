import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

async function loginAs(page: Page, email: string, password: string) {
    await page.goto("/login", { waitUntil: "load" });
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.locator("body")).toContainText("Quest", { timeout: 15000 });
}

test.describe("API Pools Draw Action Integration Tests", () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const password = "testPassword123";
    let user1Id = "";
    let user2Id = "";
    let user1Email = "";
    let guildId = "";
    let storageState: Awaited<ReturnType<BrowserContext["storageState"]>> | undefined;
    const createdPoolIds: string[] = [];
    const createdGameIds: string[] = [];

    test.beforeAll(async ({ browser }) => {
        const hashedPassword = await bcrypt.hash(password, 10);
        user1Email = `draw_u1_${suffix}@e2e.local`;

        const user1 = await prisma.user.create({
            data: {
                username: `draw_u1_${suffix}`,
                name: "Draw Leader",
                email: user1Email,
                password: hashedPassword,
            },
        });
        user1Id = user1.id;

        const user2 = await prisma.user.create({
            data: {
                username: `draw_u2_${suffix}`,
                name: "Draw Member",
                email: `draw_u2_${suffix}@e2e.local`,
            },
        });
        user2Id = user2.id;

        const guild = await prisma.guild.create({
            data: {
                name: `Guilda Draw ${suffix}`,
                slug: `guilda-draw-${suffix}`,
                invite_code: `DR${suffix.replace(/\D/g, "").slice(-8)}`,
                owner_id: user1Id,
                main_quest_nominations: 2,
                side_quest_nominations: 3,
                members: {
                    create: [
                        { user_id: user1Id, role: "LEADER", is_active: true },
                        { user_id: user2Id, role: "MEMBER", is_active: true },
                    ],
                },
            },
        });
        guildId = guild.id;

        // Autenticar uma única vez para reutilizar a sessão nos 4 testes (evita atingir LOGIN_IP_LIMIT)
        const context = await browser.newContext({ baseURL: "http://localhost:3000" });
        const page = await context.newPage();
        await loginAs(page, user1Email, password);
        storageState = await context.storageState();
        await context.close();
    });

    test.afterEach(async () => {
        if (createdPoolIds.length > 0) {
            await prisma.poolEntry.deleteMany({
                where: { pool_id: { in: createdPoolIds } },
            });
            await prisma.pool.deleteMany({
                where: { id: { in: createdPoolIds } },
            });
            createdPoolIds.length = 0;
        }
        if (createdGameIds.length > 0) {
            await prisma.gameProgress.deleteMany({
                where: { game_id: { in: createdGameIds } },
            });
            await prisma.game.deleteMany({
                where: { id: { in: createdGameIds } },
            });
            createdGameIds.length = 0;
        }
    });

    test.afterAll(async () => {
        if (guildId) {
            await prisma.poolEntry.deleteMany({ where: { pool: { guild_id: guildId } } });
            await prisma.pool.deleteMany({ where: { guild_id: guildId } });
            await prisma.guildMember.deleteMany({ where: { guild_id: guildId } });
            await prisma.guild.deleteMany({ where: { id: guildId } });
        }
        const userIds = [user1Id, user2Id].filter(Boolean);
        if (userIds.length > 0) {
            await prisma.gameProgress.deleteMany({ where: { user_id: { in: userIds } } });
            await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        }
    });

    test("PUT /api/pools (action === 'draw') encerra o pote, define vencedor e atualiza GameProgress", async ({
        browser,
    }) => {
        const games = await Promise.all(
            [1, 2, 3, 4].map((n) =>
                prisma.game.create({
                    data: { title: `ApiTestGame_${suffix}_${n}`, quest_type: "MAIN_QUEST" },
                }),
            ),
        );
        createdGameIds.push(...games.map((g) => g.id));

        const pool = await prisma.pool.create({
            data: {
                guild_id: guildId,
                type: "MAIN_QUEST",
                status: "OPEN",
                entries: {
                    create: [
                        { game_id: games[0].id, user_id: user1Id },
                        { game_id: games[1].id, user_id: user1Id },
                        { game_id: games[2].id, user_id: user2Id },
                        { game_id: games[3].id, user_id: user2Id },
                    ],
                },
            },
        });
        createdPoolIds.push(pool.id);

        const context = await browser.newContext({ baseURL: "http://localhost:3000", storageState });
        let body: { success?: boolean; winnerId?: string; error?: string };
        try {
            const response = await context.request.put("/api/pools", {
                data: { id: pool.id, action: "draw" },
            });
            expect(response.status()).toBe(200);
            body = await response.json();
        } finally {
            await context.close();
        }
        expect(body.success).toBe(true);
        expect(body.winnerId).toBeDefined();

        const updatedPool = await prisma.pool.findUnique({ where: { id: pool.id } });
        expect(updatedPool?.status).toBe("CLOSED");
        expect(updatedPool?.winner_game_id).toBe(body.winnerId);
        expect(updatedPool?.month).toBe(new Date().getMonth() + 1);
        expect(updatedPool?.year).toBe(new Date().getFullYear());

        const winnerProgress = await prisma.gameProgress.findMany({
            where: { game_id: body.winnerId },
        });
        expect(winnerProgress.length).toBe(2);
        expect(winnerProgress.every((p) => p.status === "ACTIVE")).toBe(true);
    });

    test("PUT /api/pools (action === 'draw') em pote já CLOSED retorna erro 400", async ({
        browser,
    }) => {
        const game1 = await prisma.game.create({
            data: { title: `ApiTestGameClosed_${suffix}`, quest_type: "MAIN_QUEST" },
        });
        createdGameIds.push(game1.id);

        const pool = await prisma.pool.create({
            data: {
                guild_id: guildId,
                type: "MAIN_QUEST",
                status: "CLOSED",
                winner_game_id: game1.id,
            },
        });
        createdPoolIds.push(pool.id);

        const context = await browser.newContext({ baseURL: "http://localhost:3000", storageState });
        let body: { error?: string };
        try {
            const response = await context.request.put("/api/pools", {
                data: { id: pool.id, action: "draw" },
            });
            expect(response.status()).toBe(400);
            body = await response.json();
        } finally {
            await context.close();
        }
        expect(body.error).toContain("Pool já foi sorteada ou fechada");
    });

    test("PUT /api/pools (action === 'draw') em pote incompleto retorna erro 400", async ({
        browser,
    }) => {
        const game1 = await prisma.game.create({
            data: { title: `ApiTestGameIncomplete_${suffix}`, quest_type: "MAIN_QUEST" },
        });
        createdGameIds.push(game1.id);

        const pool = await prisma.pool.create({
            data: {
                guild_id: guildId,
                type: "MAIN_QUEST",
                status: "OPEN",
                entries: {
                    create: [{ game_id: game1.id, user_id: user1Id }],
                },
            },
        });
        createdPoolIds.push(pool.id);

        const context = await browser.newContext({ baseURL: "http://localhost:3000", storageState });
        let body: { error?: string };
        try {
            const response = await context.request.put("/api/pools", {
                data: { id: pool.id, action: "draw" },
            });
            expect(response.status()).toBe(400);
            body = await response.json();
        } finally {
            await context.close();
        }
        expect(body.error).toContain("Pool incompleta");
    });

    test("PUT /api/pools (action === 'draw') em jogo previamente DROPPED reativa para ACTIVE e zera porcentagem", async ({
        browser,
    }) => {
        const droppedGames = await Promise.all(
            [1, 2, 3, 4].map((n) =>
                prisma.game.create({
                    data: {
                        title: `ApiTestGameDropped_${suffix}_${n}`,
                        quest_type: "MAIN_QUEST",
                    },
                }),
            ),
        );
        createdGameIds.push(...droppedGames.map((g) => g.id));

        for (const g of droppedGames) {
            await prisma.gameProgress.createMany({
                data: [
                    {
                        user_id: user1Id,
                        game_id: g.id,
                        status: "DROPPED",
                        progress_percentage: 60,
                        end_date: new Date("2026-01-15"),
                    },
                    {
                        user_id: user2Id,
                        game_id: g.id,
                        status: "DROPPED",
                        progress_percentage: 30,
                        end_date: new Date("2026-01-15"),
                    },
                ],
            });
        }

        const pool = await prisma.pool.create({
            data: {
                guild_id: guildId,
                type: "MAIN_QUEST",
                status: "OPEN",
                entries: {
                    create: [
                        { game_id: droppedGames[0].id, user_id: user1Id },
                        { game_id: droppedGames[1].id, user_id: user1Id },
                        { game_id: droppedGames[2].id, user_id: user2Id },
                        { game_id: droppedGames[3].id, user_id: user2Id },
                    ],
                },
            },
        });
        createdPoolIds.push(pool.id);

        const context = await browser.newContext({ baseURL: "http://localhost:3000", storageState });
        let body: { success?: boolean; winnerId?: string; error?: string };
        try {
            const response = await context.request.put("/api/pools", {
                data: { id: pool.id, action: "draw" },
            });
            expect(response.status()).toBe(200);
            body = await response.json();
        } finally {
            await context.close();
        }
        expect(body.success).toBe(true);
        expect(body.winnerId).toBeDefined();

        const winnerProgresses = await prisma.gameProgress.findMany({
            where: { game_id: body.winnerId },
        });
        expect(winnerProgresses.length).toBe(2);
        for (const p of winnerProgresses) {
            expect(p.status).toBe("ACTIVE");
            expect(p.progress_percentage).toBe(0);
            expect(p.end_date).toBeNull();
            expect(p.start_date).not.toBeNull();
        }
    });
});
