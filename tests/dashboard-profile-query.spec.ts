import { test, expect } from "@playwright/test";
import { prisma } from "../src/lib/prisma";
import bcrypt from "bcryptjs";

test.describe("Dashboard: Single-Query User Profile & Gamification Consolidation (Audit 3.4 / M1)", () => {
    test("prisma.user.findUnique consolidates equipped_frame and equipped_banner with lean game select", async () => {
        const timestamp = Date.now();
        const testEmail = `dash_profile_${timestamp}@test.com`;

        const user = await prisma.user.create({
            data: {
                username: `dash_user_${timestamp}`,
                name: "Cyber Knight",
                email: testEmail,
                level: 25,
                xp_points: 4850,
                equipped_title: "Lord of Cyberpunk",
                equipped_frame: "frame-neon-purple",
                equipped_banner: "banner-retro-wave",
            },
        });

        try {
            // Test the single consolidated lean query matching src/app/(main)/page.tsx (M1)
            const profile = await prisma.user.findUnique({
                where: { id: user.id },
                select: {
                    id: true,
                    name: true,
                    image: true,
                    level: true,
                    xp_points: true,
                    equipped_title: true,
                    equipped_frame: true,
                    equipped_banner: true,
                    gameProgress: {
                        where: { status: "COMPLETED" },
                        orderBy: { updated_at: "desc" },
                        select: {
                            is_platinum: true,
                            game: {
                                select: {
                                    title: true,
                                    cover_url: true,
                                },
                            },
                        },
                    },
                },
            });

            expect(profile).not.toBeNull();
            expect(profile?.name).toBe("Cyber Knight");
            expect(profile?.level).toBe(25);
            expect(profile?.xp_points).toBe(4850);
            expect(profile?.equipped_title).toBe("Lord of Cyberpunk");
            expect(profile?.equipped_frame).toBe("frame-neon-purple");
            expect(profile?.equipped_banner).toBe("banner-retro-wave");
            expect(Array.isArray(profile?.gameProgress)).toBe(true);
        } finally {
            await prisma.user.delete({ where: { id: user.id } });
        }
    });

    test("authenticated dashboard loads seamlessly and renders consolidated gamification widget", async ({ page }) => {
        const timestamp = Date.now();
        const testEmail = `dash_e2e_${timestamp}@test.com`;
        const testPassword = "testPassword123";

        const hashedPassword = await bcrypt.hash(testPassword, 10);
        const user = await prisma.user.create({
            data: {
                username: `dash_e2e_${timestamp}`,
                name: `Master Player ${timestamp}`,
                email: testEmail,
                password: hashedPassword,
                level: 30,
                xp_points: 7200,
                equipped_title: "Lenda dos Cartuchos",
            },
        });

        try {
            // Log in using PT-BR login form controls
            await page.goto("/login", { waitUntil: "networkidle" });
            await page.locator("#email").fill(testEmail);
            await page.locator("#password").fill(testPassword);
            await page.locator('button[type="submit"]').click();

            // Wait for dashboard widget to render after App Router redirect
            const widget = page.getByTestId("user-profile-widget");
            await expect(widget).toBeVisible({ timeout: 20000 });
            await expect(widget).toContainText(`Master Player ${timestamp}`);
            await expect(widget).toContainText("Lenda dos Cartuchos");
        } finally {
            await prisma.user.delete({ where: { id: user.id } });
        }
    });
});
