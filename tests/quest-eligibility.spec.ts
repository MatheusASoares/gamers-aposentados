import { test, expect } from "@playwright/test";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

test.describe("Quest Eligibility and Concurrency Rules", () => {
    test("Should reject adding a game that is COMPLETED by at least one active guild member", async ({
        page,
    }) => {
        const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const password = "testPassword123";
        const hashedPassword = await bcrypt.hash(password, 10);
        const title = `Test Game Eligibility Completed ${suffix}`;

        const user1 = await prisma.user.create({
            data: {
                username: `elig_c1_${suffix}`,
                name: "Eligibility Leader",
                email: `elig_c1_${suffix}@e2e.local`,
                password: hashedPassword,
            },
        });
        const user2 = await prisma.user.create({
            data: {
                username: `elig_c2_${suffix}`,
                name: "Eligibility Member",
                email: `elig_c2_${suffix}@e2e.local`,
            },
        });
        const guild = await prisma.guild.create({
            data: {
                name: `Guilda Eligibility ${suffix}`,
                slug: `guilda-elig-c-${suffix}`,
                invite_code: `EC${suffix.replace(/\D/g, "").slice(-8)}`,
                owner_id: user1.id,
                side_quest_nominations: 3,
                main_quest_nominations: 2,
                members: {
                    create: [
                        { user_id: user1.id, role: "LEADER", is_active: true },
                        { user_id: user2.id, role: "MEMBER", is_active: true },
                    ],
                },
            },
        });
        const game = await prisma.game.create({
            data: { title, quest_type: "SIDE_QUEST" },
        });

        try {
            await prisma.gameProgress.create({
                data: {
                    user_id: user2.id,
                    game_id: game.id,
                    status: "COMPLETED",
                    progress_percentage: 100,
                },
            });

            await page.route("**/api/igdb", async (route) => {
                await route.fulfill({
                    json: [
                        {
                            id: `igdb-comp-${suffix}`,
                            nome: title,
                            imageUrl:
                                "https://images.igdb.com/igdb/image/upload/t_cover_big/co496b.jpg",
                        },
                    ],
                });
            });

            await page.goto("/login", { waitUntil: "load" });
            await page.getByLabel("E-mail").fill(user1.email!);
            await page.getByLabel("Senha").fill(password);
            await page.getByRole("button", { name: "Entrar" }).click();
            await expect(page.locator("body")).toContainText("Quest", { timeout: 15000 });

            await page.goto("/randomizer", { waitUntil: "load" });
            await page.getByRole("button", { name: /\+ Adicionar Jogo/i }).first().click();

            const input = page.locator('input[placeholder*="IGDB"]');
            await input.fill(title);
            await page.waitForResponse("**/api/igdb");
            await page.getByRole("option", { name: title }).first().click();

            await page.getByRole("button", { name: /Salvar Seleções/i }).click();

            await expect(page.locator("body")).toContainText("Este jogo já foi completado", {
                timeout: 15000,
            });
        } finally {
            await prisma.gameProgress.deleteMany({ where: { game_id: game.id } });
            await prisma.poolEntry.deleteMany({ where: { pool: { guild_id: guild.id } } });
            await prisma.pool.deleteMany({ where: { guild_id: guild.id } });
            await prisma.game.deleteMany({ where: { id: game.id } });
            await prisma.guildMember.deleteMany({ where: { guild_id: guild.id } });
            await prisma.guild.deleteMany({ where: { id: guild.id } });
            await prisma.user.deleteMany({ where: { id: { in: [user1.id, user2.id] } } });
        }
    });

    test("Should ALLOW adding a game that was previously only SUGGESTED in the database", async ({
        page,
    }) => {
        const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const password = "testPassword123";
        const hashedPassword = await bcrypt.hash(password, 10);
        const title = `Test Game Eligibility Suggested ${suffix}`;

        const user1 = await prisma.user.create({
            data: {
                username: `elig_s1_${suffix}`,
                name: "Eligibility Leader",
                email: `elig_s1_${suffix}@e2e.local`,
                password: hashedPassword,
            },
        });
        const user2 = await prisma.user.create({
            data: {
                username: `elig_s2_${suffix}`,
                name: "Eligibility Member",
                email: `elig_s2_${suffix}@e2e.local`,
            },
        });
        const guild = await prisma.guild.create({
            data: {
                name: `Guilda Eligibility S ${suffix}`,
                slug: `guilda-elig-s-${suffix}`,
                invite_code: `ES${suffix.replace(/\D/g, "").slice(-8)}`,
                owner_id: user1.id,
                side_quest_nominations: 3,
                main_quest_nominations: 2,
                members: {
                    create: [
                        { user_id: user1.id, role: "LEADER", is_active: true },
                        { user_id: user2.id, role: "MEMBER", is_active: true },
                    ],
                },
            },
        });
        const game = await prisma.game.create({
            data: { title, quest_type: "SIDE_QUEST" },
        });

        try {
            await prisma.gameProgress.createMany({
                data: [
                    {
                        user_id: user1.id,
                        game_id: game.id,
                        status: "SUGGESTED",
                        progress_percentage: 0,
                    },
                    {
                        user_id: user2.id,
                        game_id: game.id,
                        status: "SUGGESTED",
                        progress_percentage: 0,
                    },
                ],
            });

            await page.route("**/api/igdb", async (route) => {
                await route.fulfill({
                    json: [
                        {
                            id: `igdb-sugg-${suffix}`,
                            nome: title,
                            imageUrl:
                                "https://images.igdb.com/igdb/image/upload/t_cover_big/co496b.jpg",
                        },
                    ],
                });
            });

            await page.goto("/login", { waitUntil: "load" });
            await page.getByLabel("E-mail").fill(user1.email!);
            await page.getByLabel("Senha").fill(password);
            await page.getByRole("button", { name: "Entrar" }).click();
            await expect(page.locator("body")).toContainText("Quest", { timeout: 15000 });

            await page.goto("/randomizer", { waitUntil: "load" });
            await page.getByRole("button", { name: /\+ Adicionar Jogo/i }).first().click();

            const input = page.locator('input[placeholder*="IGDB"]');
            await input.fill(title);
            await page.waitForResponse("**/api/igdb");
            await page.getByRole("option", { name: title }).first().click();

            await page.getByRole("button", { name: /Salvar Seleções/i }).click();

            await expect(page.getByRole("button", { name: /Editar seleções/i })).toBeVisible({
                timeout: 15000,
            });
            await expect(page.locator("body")).not.toContainText(
                "Este jogo possui progresso registrado",
            );
        } finally {
            await prisma.gameProgress.deleteMany({ where: { game_id: game.id } });
            await prisma.poolEntry.deleteMany({ where: { pool: { guild_id: guild.id } } });
            await prisma.pool.deleteMany({ where: { guild_id: guild.id } });
            await prisma.game.deleteMany({ where: { id: game.id } });
            await prisma.guildMember.deleteMany({ where: { guild_id: guild.id } });
            await prisma.guild.deleteMany({ where: { id: guild.id } });
            await prisma.user.deleteMany({ where: { id: { in: [user1.id, user2.id] } } });
        }
    });
});
