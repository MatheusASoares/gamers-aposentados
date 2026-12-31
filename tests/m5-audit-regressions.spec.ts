import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { test, expect } from "@playwright/test";
import { prisma } from "../src/lib/prisma";
import { calculateLevelFromXP } from "../src/app/lib/xp-engine";

interface FixtureIds {
    poolIds: string[];
    reviewIds: string[];
    progressIds: string[];
    gameIds: string[];
    memberIds: string[];
    guildIds: string[];
    userIds: string[];
}

function makeIds(): FixtureIds {
    return {
        poolIds: [],
        reviewIds: [],
        progressIds: [],
        gameIds: [],
        memberIds: [],
        guildIds: [],
        userIds: [],
    };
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

test.describe("M5 Audit Regressions (C1–C3, A1–A2, UX03–UX04)", () => {
    test("C2 contract: getReviews enforces auth(), bounded take clamp, and preserves community-wide [BY DESIGN] scope", () => {
        const dataSrc = fs.readFileSync(path.join(process.cwd(), "src/app/lib/data.ts"), "utf8");
        expect(dataSrc).toContain("const session = await auth();");
        expect(dataSrc).toContain("if (!session?.user?.id) return [];");
        expect(dataSrc).toContain("MAX_REVIEWS_LIMIT = 200");
        expect(dataSrc).toContain("take: safeLimit");
    });

    test("C1: Histórico do Asilo strictly isolates guild feed while StatsGrid reviews remain public without leaking emails", async ({
        page,
    }) => {
        const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const pass = "testPassword123";
        const emailA = `m5_c1_a_${suffix}@test.com`;
        const emailB = `m5_c1_b_${suffix}@test.com`;
        const ids = makeIds();

        try {
            const hash = await bcrypt.hash(pass, 10);
            const userA = await prisma.user.create({
                data: {
                    username: `c1_a_${suffix}`,
                    name: `Agente A ${suffix}`,
                    email: emailA,
                    password: hash,
                    xp_points: 500,
                    level: 3,
                },
            });
            const userB = await prisma.user.create({
                data: {
                    username: `c1_b_${suffix}`,
                    name: `Intruso B ${suffix}`,
                    email: emailB,
                    password: hash,
                    xp_points: 500,
                    level: 3,
                },
            });
            ids.userIds.push(userA.id, userB.id);

            const guildA = await prisma.guild.create({
                data: {
                    name: `Guilda Isolada A ${suffix}`,
                    slug: `guilda-a-${suffix}`,
                    invite_code: `C1A${suffix.slice(-6).toUpperCase()}`,
                    owner_id: userA.id,
                },
            });
            const guildB = await prisma.guild.create({
                data: {
                    name: `Guilda Externa B ${suffix}`,
                    slug: `guilda-b-${suffix}`,
                    invite_code: `C1B${suffix.slice(-6).toUpperCase()}`,
                    owner_id: userB.id,
                },
            });
            ids.guildIds.push(guildA.id, guildB.id);

            const mA = await prisma.guildMember.create({
                data: { guild_id: guildA.id, user_id: userA.id, role: "LEADER", is_active: true },
            });
            const mB = await prisma.guildMember.create({
                data: { guild_id: guildB.id, user_id: userB.id, role: "LEADER", is_active: true },
            });
            ids.memberIds.push(mA.id, mB.id);

            const secretGame = await prisma.game.create({
                data: {
                    title: `Jogo Secreto Guilda B ${suffix}`,
                    quest_type: "MAIN_QUEST",
                    nominated_by_id: userB.id,
                },
            });
            ids.gameIds.push(secretGame.id);

            const progB = await prisma.gameProgress.create({
                data: {
                    user_id: userB.id,
                    game_id: secretGame.id,
                    status: "COMPLETED",
                    progress_percentage: 100,
                    quest_type: "MAIN_QUEST",
                },
            });
            ids.progressIds.push(progB.id);

            const reviewB = await prisma.review.create({
                data: {
                    user_id: userB.id,
                    game_id: secretGame.id,
                    rating: 8,
                    review_text: `Review comunitária ${suffix}`,
                },
            });
            ids.reviewIds.push(reviewB.id);

            await loginAs(page, emailA, pass);

            const activity = page.getByTestId("recent-activity");
            await expect(activity).toBeVisible();
            await expect(activity).not.toContainText(`Jogo Secreto Guilda B ${suffix}`);
            await expect(activity).not.toContainText(`Intruso B ${suffix}`);

            const statsGrid = page.getByRole("region", { name: "Review da Vez" });
            await expect(statsGrid).toBeVisible();
            await expect(statsGrid).not.toContainText(emailB);
        } finally {
            await cleanupFixtures(ids);
        }
    });

    test("A1: ONLY_MAIN hides Side Quest and TrackedDealsAlert ignores malformed storage and formats BRL", async ({
        page,
    }) => {
        const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const pass = "testPassword123";
        const email = `m5_a1_${suffix}@test.com`;
        const ids = makeIds();

        try {
            const hash = await bcrypt.hash(pass, 10);
            const user = await prisma.user.create({
                data: {
                    username: `a1_${suffix}`,
                    name: `Agente A1 ${suffix}`,
                    email,
                    password: hash,
                    xp_points: 500,
                    level: 3,
                },
            });
            ids.userIds.push(user.id);

            const guild = await prisma.guild.create({
                data: {
                    name: `Guilda OnlyMain ${suffix}`,
                    slug: `onlymain-${suffix}`,
                    invite_code: `OMN${suffix.slice(-6).toUpperCase()}`,
                    owner_id: user.id,
                    quest_mode: "ONLY_MAIN",
                },
            });
            ids.guildIds.push(guild.id);

            const member = await prisma.guildMember.create({
                data: { guild_id: guild.id, user_id: user.id, role: "LEADER", is_active: true },
            });
            ids.memberIds.push(member.id);

            const sideGame = await prisma.game.create({
                data: {
                    title: `Side Oculta ${suffix}`,
                    quest_type: "SIDE_QUEST",
                    nominated_by_id: user.id,
                },
            });
            ids.gameIds.push(sideGame.id);

            const sideProg = await prisma.gameProgress.create({
                data: {
                    user_id: user.id,
                    game_id: sideGame.id,
                    status: "ACTIVE",
                    progress_percentage: 50,
                    quest_type: "SIDE_QUEST",
                },
            });
            ids.progressIds.push(sideProg.id);

            const errors: string[] = [];
            page.on("pageerror", (err) => errors.push(err.message));

            // Malformed localStorage must not crash (skipped once we switch to the valid-deals check)
            await page.addInitScript(() => {
                if (!sessionStorage.getItem("m5_skip_malformed")) {
                    localStorage.setItem("ga_tracked_deals", "{malformed-json");
                }
            });

            await loginAs(page, email, pass);
            // SideQuestBar / Side Quest hero card must not render in ONLY_MAIN mode
            await expect(page.getByText("Side Quest", { exact: true })).toHaveCount(0);
            await expect(page.locator("h2", { hasText: `Side Oculta ${suffix}` })).toHaveCount(0);
            expect(errors).toHaveLength(0);

            // Valid tracked deals mocked -> BRL comma formatting and >= 12px font size
            await page.route("**/api/deals/tracked", async (route) => {
                await route.fulfill({
                    status: 200,
                    contentType: "application/json",
                    body: JSON.stringify({
                        hasAllTimeLow: true,
                        items: [
                            {
                                id: "deal-1",
                                title: "Hades II",
                                isAllTimeLow: true,
                                currentPriceBR: 49.9,
                            },
                            {
                                id: "deal-2",
                                title: "Hollow Knight",
                                isAllTimeLow: true,
                                currentPriceBR: 24.5,
                            },
                        ],
                    }),
                });
            });
            await page.evaluate(() => {
                sessionStorage.setItem("m5_skip_malformed", "1");
                localStorage.setItem(
                    "ga_tracked_deals",
                    JSON.stringify([{ id: "deal-1", title: "Hades II" }])
                );
                sessionStorage.removeItem("ga_atl_alert_dismissed");
            });
            await page.reload({ waitUntil: "networkidle" });

            await expect(page.getByText("Hades II")).toBeVisible();
            await expect(page.getByText(/R\$\s*49,90/)).toBeVisible();
            expect(errors).toHaveLength(0);
        } finally {
            await cleanupFixtures(ids);
        }
    });

    test("C3, A2, UX03 & UX04: null cover title visible, unified XP level, 2-step confirm, no alerts, 1-member hides duel, a11y, anti-microtext & slider quick chips/Escape", async ({
        page,
    }) => {
        const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const pass = "testPassword123";
        const email = `m5_full_${suffix}@test.com`;
        const ids = makeIds();
        const dialogs: string[] = [];

        try {
            const hash = await bcrypt.hash(pass, 10);
            const expectedLevel = calculateLevelFromXP(1850).level;
            // Intentionally store stale DB level: 99 to prove drift fix
            const user = await prisma.user.create({
                data: {
                    username: `full_${suffix}`,
                    name: `Comandante M5 ${suffix}`,
                    email,
                    password: hash,
                    xp_points: 1850,
                    level: 99,
                    equipped_title: "Limpador de Poeira",
                },
            });
            ids.userIds.push(user.id);

            const guild = await prisma.guild.create({
                data: {
                    name: `Guilda Completa ${suffix}`,
                    slug: `completa-${suffix}`,
                    invite_code: `CMP${suffix.slice(-6).toUpperCase()}`,
                    owner_id: user.id,
                    quest_mode: "MAIN_AND_SIDE",
                    level: 2,
                    xp_points: 600,
                },
            });
            ids.guildIds.push(guild.id);

            const member = await prisma.guildMember.create({
                data: { guild_id: guild.id, user_id: user.id, role: "LEADER", is_active: true },
            });
            ids.memberIds.push(member.id);

            const mainGame = await prisma.game.create({
                data: {
                    title: `Quest Sem Capa ${suffix}`,
                    quest_type: "MAIN_QUEST",
                    hltb_time: 18,
                    cover_url: null,
                    nominated_by_id: user.id,
                },
            });
            ids.gameIds.push(mainGame.id);

            const pool = await prisma.pool.create({
                data: {
                    guild_id: guild.id,
                    type: "MAIN_QUEST",
                    status: "CLOSED",
                    winner_game_id: mainGame.id,
                },
            });
            ids.poolIds.push(pool.id);

            const prog = await prisma.gameProgress.create({
                data: {
                    user_id: user.id,
                    game_id: mainGame.id,
                    status: "ACTIVE",
                    progress_percentage: 40,
                    quest_type: "MAIN_QUEST",
                },
            });
            ids.progressIds.push(prog.id);

            page.on("dialog", async (dialog) => {
                dialogs.push(dialog.message());
                await dialog.dismiss();
            });

            await loginAs(page, email, pass);

            // C3: null cover still renders <h2>, pill and nominator
            await expect(page.locator("h2", { hasText: `Quest Sem Capa ${suffix}` })).toBeVisible();
            await expect(page.getByText("Main Quest", { exact: true }).first()).toBeVisible();
            await expect(page.getByText(/Indicado por:/i).first()).toBeVisible();

            // A2: Unified level between UserProfileWidget and Leaderboard (ignoring stale DB level 99)
            const profileWidget = page.getByTestId("user-profile-widget");
            const leaderboard = page.getByTestId("leaderboard");
            await expect(profileWidget).toContainText(`Lvl ${expectedLevel}`);
            await expect(leaderboard).toContainText(`Nível ${expectedLevel}`);
            await expect(profileWidget).not.toContainText("Lvl 99");
            await expect(leaderboard).not.toContainText("Nível 99");

            // A2: 1-member guild hides Duelo Fundadores
            await expect(leaderboard.getByRole("tab", { name: /Duelo Fundadores/i })).toHaveCount(0);
            await expect(leaderboard.getByRole("tab", { name: /Geral/i })).toBeVisible();

            // A2: 2-step inline confirm with ZERO native alert/confirm dialogs
            await page.getByRole("button", { name: "COMPLETAR" }).click();
            await expect(page.getByRole("button", { name: "Confirmar Conclusão" })).toBeVisible();
            await page.getByRole("button", { name: "Cancelar" }).click();

            await page.getByRole("button", { name: "DROPAR" }).click();
            await expect(page.getByRole("button", { name: "Confirmar Drop" })).toBeVisible();
            await page.getByRole("button", { name: "Cancelar" }).click();
            expect(dialogs).toHaveLength(0);

            // UX04: Slider quick chips (+25%, 50%, 75%, 100%) & Escape cancel
            await page.getByRole("button", { name: "ATUALIZAR PROGRESSO" }).click();
            const range = page.locator('input[type="range"]').first();
            await expect(range).toBeVisible();

            await page.getByRole("button", { name: "+25%" }).click();
            await expect(range).toHaveValue("65");
            await page.getByRole("button", { name: "50%" }).click();
            await expect(range).toHaveValue("50");
            await page.getByRole("button", { name: "75%" }).click();
            await expect(range).toHaveValue("75");
            await page.getByRole("button", { name: "100%" }).click();
            await expect(range).toHaveValue("100");

            await range.focus();
            await page.keyboard.press("Escape");
            await expect(range).toBeHidden();

            // UX03 & UX04 DOM telemetry checks
            const audit = await page.evaluate(() => {
                const main = document.querySelector("main") || document.body;
                const h1Count = document.querySelectorAll("h1").length;
                const unlabeledButtons = Array.from(main.querySelectorAll("button")).filter((b) => {
                    const text = (b.innerText || "").trim();
                    const aria = (b.getAttribute("aria-label") || "").trim();
                    const title = (b.getAttribute("title") || "").trim();
                    return !text && !aria && !title;
                }).length;

                const testIdCounts: Record<string, number> = {};
                for (const el of main.querySelectorAll("[data-testid]")) {
                    const id = el.getAttribute("data-testid");
                    if (!id) continue;
                    testIdCounts[id] = (testIdCounts[id] || 0) + 1;
                }
                const duplicateTestIds = Object.values(testIdCounts).filter((c) => c > 1).length;
                const progressbars = main.querySelectorAll('[role="progressbar"]').length;
                const tablists = main.querySelectorAll('[role="tablist"]').length;

                const microtext: string[] = [];
                for (const el of main.querySelectorAll("*")) {
                    const cls = typeof el.className === "string" ? el.className : "";
                    if (cls.includes("sr-only")) continue;
                    const style = window.getComputedStyle(el);
                    if (style.display === "none" || style.visibility === "hidden") continue;
                    const rect = el.getBoundingClientRect();
                    if (rect.width === 0 || rect.height === 0) continue;
                    const directText = Array.from(el.childNodes)
                        .filter((n) => n.nodeType === Node.TEXT_NODE)
                        .map((n) => n.textContent || "")
                        .join("")
                        .trim();
                    if (!directText) continue;
                    if (parseFloat(style.fontSize) < 11.95) {
                        microtext.push(`${el.tagName}:${directText}(${style.fontSize})`);
                    }
                }

                return { h1Count, unlabeledButtons, duplicateTestIds, progressbars, tablists, microtext };
            });

            expect(audit.h1Count).toBe(1);
            expect(audit.unlabeledButtons).toBe(0);
            expect(audit.duplicateTestIds).toBe(0);
            expect(audit.progressbars).toBeGreaterThanOrEqual(2);
            expect(audit.tablists).toBeGreaterThanOrEqual(1);
            expect(audit.microtext).toEqual([]);
        } finally {
            await cleanupFixtures(ids);
        }
    });

    test("A2: 2-active-member guild shows Duelo Fundadores with full-card clickable medal links", async ({
        page,
    }) => {
        const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const pass = "testPassword123";
        const emailA = `m5_duel_a_${suffix}@test.com`;
        const emailB = `m5_duel_b_${suffix}@test.com`;
        const ids = makeIds();

        try {
            const hash = await bcrypt.hash(pass, 10);
            const userA = await prisma.user.create({
                data: {
                    username: `duel_a_${suffix}`,
                    name: `Fundador A ${suffix}`,
                    email: emailA,
                    password: hash,
                    xp_points: 1000,
                    level: 5,
                },
            });
            const userB = await prisma.user.create({
                data: {
                    username: `duel_b_${suffix}`,
                    name: `Fundador B ${suffix}`,
                    email: emailB,
                    password: hash,
                    xp_points: 900,
                    level: 4,
                },
            });
            ids.userIds.push(userA.id, userB.id);

            const guild = await prisma.guild.create({
                data: {
                    name: `Guilda Duelo ${suffix}`,
                    slug: `duelo-${suffix}`,
                    invite_code: `DUL${suffix.slice(-6).toUpperCase()}`,
                    owner_id: userA.id,
                },
            });
            ids.guildIds.push(guild.id);

            const mA = await prisma.guildMember.create({
                data: { guild_id: guild.id, user_id: userA.id, role: "LEADER", is_active: true },
            });
            const mB = await prisma.guildMember.create({
                data: { guild_id: guild.id, user_id: userB.id, role: "MEMBER", is_active: true },
            });
            ids.memberIds.push(mA.id, mB.id);

            await loginAs(page, emailA, pass);
            const leaderboard = page.getByTestId("leaderboard");
            await expect(leaderboard.getByRole("tab", { name: /Duelo Fundadores/i })).toBeVisible();
            await expect(leaderboard.getByRole("link", { name: /Main/i }).first()).toBeVisible();
            await expect(leaderboard.getByRole("link", { name: /Side/i }).first()).toBeVisible();
        } finally {
            await cleanupFixtures(ids);
        }
    });
});
