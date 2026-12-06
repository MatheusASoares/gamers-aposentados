import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";

const ROOT = process.cwd();

function readSrc(relativePath: string): string {
    return fs.readFileSync(path.join(ROOT, relativePath), "utf-8");
}

test.describe("Item 3.4 - Consolidação de Queries e Eliminação de Waterfalls", () => {
    test("Prisma Client opera tipadamente sobre userDismissedDeal, userOwnedDeal e userOracleRecommendation no Postgres local", async () => {
        const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const user = await prisma.user.create({
            data: {
                username: `item34_user_${suffix}`,
                email: `item34_${suffix}@example.local`,
                name: "Item 3.4 Test User",
            },
            select: { id: true },
        });

        try {
            await prisma.userDismissedDeal.upsert({
                where: {
                    user_id_game_title: {
                        user_id: user.id,
                        game_title: "hollow knight",
                    },
                },
                create: {
                    user_id: user.id,
                    game_title: "hollow knight",
                    steam_app_id: 367520,
                    reason: "already_played",
                },
                update: {
                    reason: "not_interested",
                },
            });

            await prisma.userOwnedDeal.upsert({
                where: {
                    user_id_deal_id: {
                        user_id: user.id,
                        deal_id: "1091500",
                    },
                },
                create: {
                    user_id: user.id,
                    deal_id: "1091500",
                    steam_app_id: 1091500,
                    title: "Cyberpunk 2077",
                    slug: "cyberpunk-2077",
                },
                update: {
                    title: "Cyberpunk 2077",
                },
            });

            await prisma.userOracleRecommendation.upsert({
                where: { user_id: user.id },
                create: {
                    user_id: user.id,
                    recommendations: [{ title: "Hades", isOnSale: false }],
                    taste_summary: "Action RPGs",
                    generated_at: new Date(),
                },
                update: {
                    taste_summary: "Action RPGs",
                },
            });

            const [dismissed, owned, oracle] = await Promise.all([
                prisma.userDismissedDeal.findMany({
                    where: { user_id: user.id },
                    select: { game_title: true, reason: true },
                }),
                prisma.userOwnedDeal.findMany({
                    where: { user_id: user.id },
                    select: { title: true },
                }),
                prisma.userOracleRecommendation.findUnique({
                    where: { user_id: user.id },
                    select: { recommendations: true, taste_summary: true },
                }),
            ]);

            expect(dismissed).toEqual([{ game_title: "hollow knight", reason: "already_played" }]);
            expect(owned).toEqual([{ title: "Cyberpunk 2077" }]);
            expect(oracle?.taste_summary).toBe("Action RPGs");
            expect(Array.isArray(oracle?.recommendations)).toBe(true);
        } finally {
            await prisma.user.delete({ where: { id: user.id } });
        }
    });

    test("Home (page.tsx) consolida membros/progressos concluídos e elimina waterfall serial", () => {
        const homeSource = readSrc("src/app/(main)/page.tsx");

        expect(homeSource).toContain("guildMembersWithCompleted");
        expect(homeSource).not.toContain("allDbUsers");
        expect(homeSource).not.toContain("activeUsers");

        // Block 1 deve conter userActiveMainProgress, userActiveSideProgress e currentUserProfile em paralelo
        const block1Start = homeSource.indexOf("// --- Block 1:");
        const block2Start = homeSource.indexOf("// --- Block 2:");
        expect(block1Start).toBeGreaterThan(-1);
        expect(block2Start).toBeGreaterThan(block1Start);

        const block1Section = homeSource.slice(block1Start, block2Start);
        expect(block1Section).toContain("guildMembersWithCompleted");
        expect(block1Section).toContain("userActiveMainProgress");
        expect(block1Section).toContain("userActiveSideProgress");
        expect(block1Section).toContain("currentUserProfile");
    });

    test("Profile e DealsOracleService não executam $queryRaw/$executeRaw manuais", () => {
        const profileSource = readSrc("src/app/(main)/profile/[identifier]/page.tsx");
        expect(profileSource).not.toContain("$queryRaw");
        expect(profileSource).not.toContain("$executeRaw");
        expect(profileSource).toContain("user.equipped_frame");
        expect(profileSource).toContain("user.equipped_banner");
        expect(profileSource).toContain("user.equipped_theme");
        expect(profileSource).toContain("const completedProgresses = user.gameProgress;");

        const oracleSource = readSrc("src/services/deals/dealsOracleService.ts");
        expect(oracleSource).not.toContain("$queryRaw");
        expect(oracleSource).not.toContain("$executeRaw");
        expect(oracleSource).toContain("prisma.userDismissedDeal");
        expect(oracleSource).toContain("prisma.userOwnedDeal");
        expect(oracleSource).toContain("prisma.userOracleRecommendation");
    });
});
