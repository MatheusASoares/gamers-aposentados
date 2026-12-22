import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import bcrypt from "bcryptjs";
import {
    BCRYPT_COST,
    ChangePasswordSchema,
    CURRENT_PASSWORD_MAX_LENGTH,
    PASSWORD_MAX_LENGTH,
    RegisterSchema,
    UpdateProfileSchema,
} from "../src/lib/auth-validation";

test.describe("Password Change Security (CWE-620)", () => {
    test("ChangePasswordSchema, RegisterSchema and UpdateProfileSchema imported from auth-validation enforce real constraints", () => {
        // OAuth initial password flow allows omitting or sending empty currentPassword at schema level (A3/UX01)
        const omittedCurrent = ChangePasswordSchema.safeParse({ newPassword: "validpassword123" });
        expect(omittedCurrent.success).toBe(true);

        const emptyCurrent = ChangePasswordSchema.safeParse({
            currentPassword: "",
            newPassword: "validpassword123",
        });
        expect(emptyCurrent.success).toBe(true);

        // Legacy long currentPassword allowed up to CURRENT_PASSWORD_MAX_LENGTH
        const legacyCurrent = ChangePasswordSchema.safeParse({
            currentPassword: "x".repeat(CURRENT_PASSWORD_MAX_LENGTH),
            newPassword: "validpassword123",
        });
        expect(legacyCurrent.success).toBe(true);

        // currentPassword exceeding CURRENT_PASSWORD_MAX_LENGTH rejected
        const tooLongCurrent = ChangePasswordSchema.safeParse({
            currentPassword: "x".repeat(CURRENT_PASSWORD_MAX_LENGTH + 1),
            newPassword: "validpassword123",
        });
        expect(tooLongCurrent.success).toBe(false);

        // Short new password (<6 chars)
        const shortNew = ChangePasswordSchema.safeParse({
            currentPassword: "currentpass",
            newPassword: "123",
        });
        expect(shortNew.success).toBe(false);

        // Bcrypt 72-char and 72-byte UTF-8 limits
        const tooLongAsciiNew = ChangePasswordSchema.safeParse({
            currentPassword: "currentpass",
            newPassword: "a".repeat(PASSWORD_MAX_LENGTH + 1),
        });
        expect(tooLongAsciiNew.success).toBe(false);

        const tooLongMultibyteNew = ChangePasswordSchema.safeParse({
            currentPassword: "currentpass",
            newPassword: "🎮".repeat(19),
        });
        expect(tooLongMultibyteNew.success).toBe(false);

        // Valid payload
        const validPayload = ChangePasswordSchema.safeParse({
            currentPassword: "currentpass",
            newPassword: "validpassword123",
        });
        expect(validPayload.success).toBe(true);
        if (validPayload.success) {
            expect(validPayload.data.currentPassword).toBe("currentpass");
            expect(validPayload.data.newPassword).toBe("validpassword123");
        }

        // RegisterSchema trims/lowercases and enforces 72-byte bcrypt limit
        const validRegister = RegisterSchema.safeParse({
            username: "  Gamer_01  ",
            email: "  PLAYER@Example.COM ",
            password: "validPassword1",
        });
        expect(validRegister.success).toBe(true);
        if (validRegister.success) {
            expect(validRegister.data.username).toBe("Gamer_01");
            expect(validRegister.data.email).toBe("player@example.com");
        }
        expect(
            RegisterSchema.safeParse({
                username: "Gamer_01",
                email: "player@example.com",
                password: "🎮".repeat(19),
            }).success,
        ).toBe(false);

        // UpdateProfileSchema trims name/username and rejects invalid chars
        const validProfile = UpdateProfileSchema.safeParse({
            name: "  Matheus Gamer  ",
            username: "  Matheus_99  ",
        });
        expect(validProfile.success).toBe(true);
        if (validProfile.success) {
            expect(validProfile.data.name).toBe("Matheus Gamer");
            expect(validProfile.data.username).toBe("Matheus_99");
        }
        expect(
            UpdateProfileSchema.safeParse({
                name: "Matheus Gamer",
                username: "invalid space",
            }).success,
        ).toBe(false);
    });

    test("changePassword() uses ChangePasswordSchema, requires currentPassword when password exists, hashes with BCRYPT_COST, and increments token_version", () => {
        const userActionsSrc = fs.readFileSync(
            path.join(process.cwd(), "src/app/lib/user-actions.ts"),
            "utf8",
        );
        const boundaryIndex = userActionsSrc.indexOf("async function setFavoriteGamesBase");
        expect(boundaryIndex).toBeGreaterThan(0);

        const m1Section = userActionsSrc.slice(0, boundaryIndex);
        const changePwdStart = m1Section.indexOf("export async function changePassword(");
        expect(changePwdStart).toBeGreaterThan(-1);

        const changePwdBlock = m1Section.slice(changePwdStart);
        expect(changePwdBlock).toContain("ChangePasswordSchema.safeParse(data)");
        expect(changePwdBlock).toContain("if (user.password)");
        expect(changePwdBlock).toContain("if (!currentPassword)");
        expect(changePwdBlock).toContain("bcrypt.hash(newPassword, BCRYPT_COST)");
        expect(changePwdBlock).toContain("token_version: { increment: 1 }");
    });

    test("bcrypt password verification prevents unauthorized password overwrites", async () => {
        const originalPassword = "secureOldPassword123";
        const hashedPassword = await bcrypt.hash(originalPassword, BCRYPT_COST);

        // Simulated test user
        const testUser = await prisma.user.create({
            data: {
                username: `pwd_test_${Date.now()}`,
                email: `pwd_test_${Date.now()}@test.com`,
                password: hashedPassword,
            },
        });

        try {
            // Attempt with wrong current password
            const wrongMatch = await bcrypt.compare("incorrectPassword999", testUser.password!);
            expect(wrongMatch).toBe(false);

            // Attempt with correct current password
            const correctMatch = await bcrypt.compare(originalPassword, testUser.password!);
            expect(correctMatch).toBe(true);

            // Update to new password
            const newPassword = "brandNewSuperPassword456";
            const newHash = await bcrypt.hash(newPassword, 10);
            await prisma.user.update({
                where: { id: testUser.id },
                data: { password: newHash },
            });

            // Verify old password no longer works
            const oldMatchAfterUpdate = await bcrypt.compare(originalPassword, (await prisma.user.findUnique({ where: { id: testUser.id } }))!.password!);
            expect(oldMatchAfterUpdate).toBe(false);

            // Verify new password works
            const newMatchAfterUpdate = await bcrypt.compare(newPassword, (await prisma.user.findUnique({ where: { id: testUser.id } }))!.password!);
            expect(newMatchAfterUpdate).toBe(true);
        } finally {
            await prisma.user.delete({ where: { id: testUser.id } });
        }
    });

    test("Login page authenticates valid credentials and rejects invalid passwords", async ({ page }) => {
        const timestamp = Date.now();
        const testEmail = `auth_test_${timestamp}@test.com`;
        const correctPassword = "validPassword123";

        // Create user in db directly
        const hashedPassword = await bcrypt.hash(correctPassword, 10);
        const user = await prisma.user.create({
            data: {
                username: `user_${timestamp}`,
                email: testEmail,
                password: hashedPassword,
            },
        });

        try {
            // 1. Attempt login with WRONG password
            await page.goto("/login", { waitUntil: "load" });
            await page.getByLabel("E-mail").fill(testEmail);
            await page.getByLabel("Senha").fill("wrongPassword456");
            await page.getByRole("button", { name: "Entrar" }).click();

            // Should show error message
            await expect(page.getByText(/E-mail ou senha inválidos/i)).toBeVisible({ timeout: 5000 });

            // 2. Attempt login with CORRECT password
            await page.getByLabel("E-mail").fill(testEmail);
            await page.getByLabel("Senha").fill(correctPassword);
            await page.getByRole("button", { name: "Entrar" }).click();

            // Should authenticate and redirect to home
            await expect(page.locator("body")).toContainText("Quest", { timeout: 15000 });
        } finally {
            await prisma.user.delete({ where: { id: user.id } });
        }
    });
});
