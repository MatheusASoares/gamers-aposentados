import { test, expect } from "@playwright/test";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

test.describe("Randomizer Flow", () => {
    test("Adding games and rolling the dice (ephemeral fixture, delta = 0)", async ({ page }) => {
        test.setTimeout(60000);

        const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const password = "testPassword123";
        const hashedPassword = await bcrypt.hash(password, 10);
        const titlePrefix = `Mock_${suffix}`;

        const user = await prisma.user.create({
            data: {
                username: `rand_flow_${suffix}`,
                name: `Rand Tester`,
                email: `rand_flow_${suffix}@e2e.local`,
                password: hashedPassword,
            },
        });

        const guild = await prisma.guild.create({
            data: {
                name: `Guilda Randomizer ${suffix}`,
                slug: `guilda-rand-${suffix}`,
                invite_code: `RN${suffix.replace(/\D/g, "").slice(-8)}`,
                owner_id: user.id,
                side_quest_nominations: 3,
                main_quest_nominations: 2,
                members: {
                    create: {
                        user_id: user.id,
                        role: "LEADER",
                        is_active: true,
                    },
                },
            },
        });

        try {
            // Mock IGDB API
            await page.route("**/api/igdb", async (route) => {
                const json = [
                    {
                        id: `m1_${suffix}`,
                        nome: `${titlePrefix} 1`,
                        imageUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co496b.jpg",
                    },
                    {
                        id: `m2_${suffix}`,
                        nome: `${titlePrefix} 2`,
                        imageUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1r8v.jpg",
                    },
                    {
                        id: `m3_${suffix}`,
                        nome: `${titlePrefix} 3`,
                        imageUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1r8f.jpg",
                    },
                ];
                await route.fulfill({ json });
            });

            // Mock AI HLTB API
            await page.route("**/api/ai/hltb", async (route) => {
                const json = {
                    results: [
                        { title: `${titlePrefix} 1`, mainStory: 10 },
                        { title: `${titlePrefix} 2`, mainStory: 15 },
                        { title: `${titlePrefix} 3`, mainStory: 20 },
                    ],
                };
                await route.fulfill({ json });
            });

            // Login (PT-BR)
            await page.goto("/login", { waitUntil: "load" });
            await page.getByLabel("E-mail").fill(user.email!);
            await page.getByLabel("Senha").fill(password);
            await page.getByRole("button", { name: "Entrar" }).click();
            await expect(page.locator("body")).toContainText("Quest", { timeout: 15000 });

            await page.goto("/randomizer", { waitUntil: "load" });
            await expect(page.getByRole("heading", { name: /Randomizer/i })).toBeVisible({
                timeout: 15000,
            });

            // Add 3 games (1 active member * side_quest_nominations: 3)
            for (let i = 1; i <= 3; i++) {
                const addBtn = page.getByRole("button", { name: /\+ Adicionar Jogo/i }).first();
                await addBtn.click();
                const input = page.locator('input[placeholder*="IGDB"]');
                await input.fill(titlePrefix);
                await page.waitForResponse("**/api/igdb");
                const suggestion = page
                    .getByRole("option", { name: new RegExp(`${titlePrefix} ${i}`) })
                    .first();
                await suggestion.click();
                await page.waitForTimeout(250);
            }

            const saveBtn = page.getByRole("button", { name: /Salvar Seleções/i });
            await saveBtn.click();

            const rollBtn = page.getByRole("button", { name: /Girar Roleta/i });
            await expect(rollBtn).toBeEnabled({ timeout: 15000 });
            await rollBtn.click();

            await expect(page.getByRole("button", { name: /Limpar Quadro/i })).toBeVisible({
                timeout: 20000,
            });
        } finally {
            await prisma.gameProgress.deleteMany({
                where: { user_id: user.id },
            });
            await prisma.poolEntry.deleteMany({
                where: { pool: { guild_id: guild.id } },
            });
            await prisma.pool.deleteMany({
                where: { guild_id: guild.id },
            });
            await prisma.game.deleteMany({
                where: { title: { startsWith: titlePrefix } },
            });
            await prisma.guildMember.deleteMany({
                where: { guild_id: guild.id },
            });
            await prisma.guild.deleteMany({
                where: { id: guild.id },
            });
            await prisma.user.deleteMany({
                where: { id: user.id },
            });
        }
    });
});
