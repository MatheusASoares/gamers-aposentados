import { test, expect } from "@playwright/test";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

test.describe("Randomizer IGDB ID Consistency", () => {
    test("should preserve real IGDB IDs across save, getOpenPool, and re-save cycles", async ({
        page,
    }) => {
        test.setTimeout(60000);

        const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const password = "testPassword123";
        const hashedPassword = await bcrypt.hash(password, 10);
        const titlePrefix = `IGDB-Test-${suffix}`;
        const igdbAlpha = `99001${suffix.slice(-4)}`;
        const igdbBeta = `99002${suffix.slice(-4)}`;
        const igdbGamma = `99003${suffix.slice(-4)}`;
        const igdbDelta = `99004${suffix.slice(-4)}`;

        const user = await prisma.user.create({
            data: {
                username: `igdb_flow_${suffix}`,
                name: `IGDB Tester`,
                email: `igdb_flow_${suffix}@e2e.local`,
                password: hashedPassword,
            },
        });

        const guild = await prisma.guild.create({
            data: {
                name: `Guilda IGDB ${suffix}`,
                slug: `guilda-igdb-${suffix}`,
                invite_code: `IG${suffix.replace(/\D/g, "").slice(-8)}`,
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
            await page.route("**/api/igdb", async (route) => {
                const json = [
                    {
                        id: igdbAlpha,
                        nome: `${titlePrefix} Alpha`,
                        imageUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co496b.jpg",
                    },
                    {
                        id: igdbBeta,
                        nome: `${titlePrefix} Beta`,
                        imageUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1r8v.jpg",
                    },
                    {
                        id: igdbGamma,
                        nome: `${titlePrefix} Gamma`,
                        imageUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1r8f.jpg",
                    },
                    {
                        id: igdbDelta,
                        nome: `${titlePrefix} Delta`,
                        imageUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1r8e.jpg",
                    },
                ];
                await route.fulfill({ json });
            });

            await page.route("**/api/ai/hltb", async (route) => {
                const json = {
                    results: [
                        { title: `${titlePrefix} Alpha`, mainStory: 12 },
                        { title: `${titlePrefix} Beta`, mainStory: 14 },
                        { title: `${titlePrefix} Gamma`, mainStory: 16 },
                        { title: `${titlePrefix} Delta`, mainStory: 18 },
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

            const initialTitles = [
                `${titlePrefix} Alpha`,
                `${titlePrefix} Beta`,
                `${titlePrefix} Gamma`,
            ];

            for (const title of initialTitles) {
                const addBtn = page.getByRole("button", { name: /\+ Adicionar Jogo/i }).first();
                await addBtn.click();
                const input = page.locator('input[placeholder*="IGDB"]');
                await input.fill(titlePrefix);
                await page.waitForResponse("**/api/igdb");
                const suggestion = page.getByRole("option", { name: title }).first();
                await suggestion.click();
                await page.waitForTimeout(250);
            }

            await page.getByRole("button", { name: /Salvar Seleções/i }).click();
            await expect(page.getByRole("button", { name: /Editar seleções/i })).toBeVisible({
                timeout: 15000,
            });

            const dbAlpha = await prisma.game.findFirst({
                where: { title: `${titlePrefix} Alpha` },
            });
            expect(dbAlpha).not.toBeNull();
            expect(dbAlpha?.igdb_id).toBe(igdbAlpha);
            expect(dbAlpha?.igdb_id).not.toBe(dbAlpha?.id);

            const openPool = await prisma.pool.findFirst({
                where: { guild_id: guild.id, type: "SIDE_QUEST", status: "OPEN" },
                include: { entries: { include: { game: true } } },
            });
            expect(openPool).not.toBeNull();
            const alphaEntry = openPool?.entries.find(
                (e) => e.game.title === `${titlePrefix} Alpha`,
            );
            expect(alphaEntry).toBeDefined();
            expect(alphaEntry?.game.igdb_id).toBe(igdbAlpha);
            expect(alphaEntry?.game_id).toBe(dbAlpha?.id);

            // Re-edit selections in UI
            await page.getByRole("button", { name: /Editar seleções/i }).click();
            await page
                .getByRole("button", { name: `Remover ${titlePrefix} Gamma` })
                .click();

            await page.getByRole("button", { name: /\+ Adicionar Jogo/i }).first().click();
            const input = page.locator('input[placeholder*="IGDB"]');
            await input.fill(titlePrefix);
            await page.waitForResponse("**/api/igdb");
            await page
                .getByRole("option", { name: `${titlePrefix} Delta` })
                .first()
                .click();

            await page.getByRole("button", { name: /Salvar Seleções/i }).click();
            await expect(page.getByRole("button", { name: /Editar seleções/i })).toBeVisible({
                timeout: 15000,
            });

            const dbAlphaAfterReSave = await prisma.game.findFirst({
                where: { title: `${titlePrefix} Alpha` },
            });
            expect(dbAlphaAfterReSave?.igdb_id).toBe(igdbAlpha);

            const dbDelta = await prisma.game.findFirst({
                where: { title: `${titlePrefix} Delta` },
            });
            expect(dbDelta?.igdb_id).toBe(igdbDelta);

            const totalTestGames = await prisma.game.count({
                where: { title: { startsWith: titlePrefix } },
            });
            expect(totalTestGames).toBe(4);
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
