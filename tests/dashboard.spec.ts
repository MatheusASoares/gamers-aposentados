import { test, expect } from "@playwright/test";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

interface FixtureIds {
    poolIds: string[];
    reviewIds: string[];
    progressIds: string[];
    gameIds: string[];
    memberIds: string[];
    guildIds: string[];
    userIds: string[];
}

async function cleanupFixtures(ids: FixtureIds) {
    if (ids.poolIds.length) {
        await prisma.pool.deleteMany({ where: { id: { in: ids.poolIds } } });
    }
    if (ids.reviewIds.length) {
        await prisma.review.deleteMany({ where: { id: { in: ids.reviewIds } } });
    }
    if (ids.progressIds.length) {
        await prisma.gameProgress.deleteMany({ where: { id: { in: ids.progressIds } } });
    }
    if (ids.gameIds.length) {
        await prisma.game.deleteMany({ where: { id: { in: ids.gameIds } } });
    }
    if (ids.memberIds.length) {
        await prisma.guildMember.deleteMany({ where: { id: { in: ids.memberIds } } });
    }
    if (ids.guildIds.length) {
        await prisma.guild.deleteMany({ where: { id: { in: ids.guildIds } } });
    }
    if (ids.userIds.length) {
        await prisma.user.deleteMany({ where: { id: { in: ids.userIds } } });
    }
}

async function loginAs(page: import("@playwright/test").Page, email: string, password: string) {
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.locator('button[type="submit"]').click();
    await expect(page.getByTestId("user-profile-widget")).toBeVisible({ timeout: 20000 });
}

test.describe("Dashboard Flow (M5)", () => {
    test("Unauthenticated smoke renders main shell with semantic h1 and zero JS errors", async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (err) => errors.push(err.message));

        await page.goto("/", { waitUntil: "networkidle" });

        await expect(page.locator("main").first()).toBeVisible();
        await expect(page.locator("h1")).toHaveCount(1);
        expect(errors).toHaveLength(0);
    });

    test("Authenticated dashboard renders navigation, StatsGrid, Histórico do Asilo and Fila do INSS", async ({ page }) => {
        const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const email = `dash_flow_${suffix}@test.com`;
        const password = "testPassword123";
        const ids: FixtureIds = {
            poolIds: [],
            reviewIds: [],
            progressIds: [],
            gameIds: [],
            memberIds: [],
            guildIds: [],
            userIds: [],
        };

        try {
            const hash = await bcrypt.hash(password, 10);
            const user = await prisma.user.create({
                data: {
                    username: `dash_flow_${suffix}`,
                    name: `Jogador Flow ${suffix}`,
                    email,
                    password: hash,
                    xp_points: 1850,
                    level: 9,
                },
            });
            ids.userIds.push(user.id);

            const guild = await prisma.guild.create({
                data: {
                    name: `Guilda Flow ${suffix}`,
                    slug: `guilda-flow-${suffix}`,
                    invite_code: `FLW${suffix.slice(-6).toUpperCase()}`,
                    owner_id: user.id,
                    quest_mode: "MAIN_AND_SIDE",
                    level: 2,
                    xp_points: 400,
                },
            });
            ids.guildIds.push(guild.id);

            const member = await prisma.guildMember.create({
                data: { guild_id: guild.id, user_id: user.id, role: "LEADER", is_active: true },
            });
            ids.memberIds.push(member.id);

            const game = await prisma.game.create({
                data: {
                    title: `Chrono Flow ${suffix}`,
                    quest_type: "MAIN_QUEST",
                    hltb_time: 23,
                    cover_url: null,
                    nominated_by_id: user.id,
                },
            });
            ids.gameIds.push(game.id);

            const pool = await prisma.pool.create({
                data: {
                    guild_id: guild.id,
                    type: "MAIN_QUEST",
                    status: "CLOSED",
                    winner_game_id: game.id,
                },
            });
            ids.poolIds.push(pool.id);

            const progress = await prisma.gameProgress.create({
                data: {
                    user_id: user.id,
                    game_id: game.id,
                    status: "COMPLETED",
                    progress_percentage: 100,
                    quest_type: "MAIN_QUEST",
                },
            });
            ids.progressIds.push(progress.id);

            const review = await prisma.review.create({
                data: {
                    user_id: user.id,
                    game_id: game.id,
                    rating: 10,
                    review_text: "Obra prima absoluta do Dashboard M5.",
                },
            });
            ids.reviewIds.push(review.id);

            const errors: string[] = [];
            page.on("pageerror", (err) => errors.push(err.message));

            await loginAs(page, email, password);

            // Navigation links
            await expect(page.getByRole("link", { name: /Quest Log|Quests/i }).first()).toBeVisible();
            await expect(page.getByRole("link", { name: /Randomizer/i }).first()).toBeVisible();

            // StatsGrid ("Review da Vez" or empty state)
            await expect(
                page.getByRole("region", { name: "Review da Vez" })
            ).toBeVisible();

            // RecentActivity ("Histórico do Asilo") — real non-tautological assertion
            const activity = page.getByTestId("recent-activity");
            await expect(activity).toBeVisible();
            await expect(activity).toContainText("Histórico do Asilo");
            await expect(activity).toContainText(`Chrono Flow ${suffix}`);

            // Leaderboard ("Fila do INSS")
            const leaderboard = page.getByTestId("leaderboard");
            await expect(leaderboard).toBeVisible();
            await expect(leaderboard).toContainText("Fila do INSS");

            // SideQuest empty state has Randomizer CTA (UX04)
            await expect(page.getByRole("link", { name: /Ir ao Randomizer/i }).first()).toBeVisible();

            expect(errors).toHaveLength(0);
        } finally {
            await cleanupFixtures(ids);
        }
    });
});
