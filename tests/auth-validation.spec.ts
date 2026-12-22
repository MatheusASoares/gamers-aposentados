import { test, expect } from "@playwright/test";
import {
    ChangePasswordSchema,
    CURRENT_PASSWORD_MAX_LENGTH,
    EMAIL_MAX_LENGTH,
    NAME_MAX_LENGTH,
    PASSWORD_MAX_LENGTH,
    REGISTER_CONFLICT_ERROR_MESSAGE,
    RegisterSchema,
    UpdateProfileSchema,
    USERNAME_MAX_LENGTH,
    USERNAME_TAKEN_ERROR_MESSAGE,
    getPrismaUniqueConstraintFields,
    getUniqueConstraintConflictMessage,
    isPrismaUniqueConstraintError,
    isWithinBcryptByteLimit,
} from "../src/lib/auth-validation";

test.describe("Auth Validation & P2002 Helpers (A3)", () => {
    test("RegisterSchema accepts valid input, trims fields, lowercases email, and preserves password spaces", () => {
        const result = RegisterSchema.safeParse({
            username: "  Gamer_01.Pro-X  ",
            email: "  USER@Example.COM  ",
            password: "  my pass with spaces  ",
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.username).toBe("Gamer_01.Pro-X");
            expect(result.data.email).toBe("user@example.com");
            expect(result.data.password).toBe("  my pass with spaces  ");
        }
    });

    test("RegisterSchema rejects invalid username formats and lengths", () => {
        const invalidUsernames = [
            "   ",
            "ab",
            "a".repeat(USERNAME_MAX_LENGTH + 1),
            "bad name",
            "user@name",
            "<script>alert(1)</script>",
            "joão_gamer",
        ];

        for (const username of invalidUsernames) {
            const result = RegisterSchema.safeParse({
                username,
                email: "valid@example.com",
                password: "validPassword1",
            });
            expect(result.success, `expected username "${username}" to fail`).toBe(false);
        }
    });

    test("RegisterSchema rejects email above 254 characters", () => {
        const longLocal = "a".repeat(EMAIL_MAX_LENGTH - "@example.com".length + 1);
        const result = RegisterSchema.safeParse({
            username: "valid_user",
            email: `${longLocal}@example.com`,
            password: "validPassword1",
        });

        expect(result.success).toBe(false);
    });

    test("RegisterSchema enforces password min length and 72-byte bcrypt limit", () => {
        // Too short
        expect(
            RegisterSchema.safeParse({
                username: "valid_user",
                email: "valid@example.com",
                password: "12345",
            }).success,
        ).toBe(false);

        // Exactly 72 ASCII bytes passes
        const exact72Ascii = "a".repeat(PASSWORD_MAX_LENGTH);
        expect(isWithinBcryptByteLimit(exact72Ascii)).toBe(true);
        expect(
            RegisterSchema.safeParse({
                username: "valid_user",
                email: "valid@example.com",
                password: exact72Ascii,
            }).success,
        ).toBe(true);

        // 73 ASCII chars fails
        expect(
            RegisterSchema.safeParse({
                username: "valid_user",
                email: "valid@example.com",
                password: "a".repeat(PASSWORD_MAX_LENGTH + 1),
            }).success,
        ).toBe(false);

        // Multibyte UTF-8: 19 emojis = 38 UTF-16 code units (<=72 chars) but 76 UTF-8 bytes (>72 bytes)
        const multibytePassword = "🎮".repeat(19);
        expect(multibytePassword.length).toBeLessThanOrEqual(PASSWORD_MAX_LENGTH);
        expect(isWithinBcryptByteLimit(multibytePassword)).toBe(false);
        expect(
            RegisterSchema.safeParse({
                username: "valid_user",
                email: "valid@example.com",
                password: multibytePassword,
            }).success,
        ).toBe(false);
    });

    test("UpdateProfileSchema trims name/username and enforces bounds", () => {
        const valid = UpdateProfileSchema.safeParse({
            name: "  Matheus Gamer  ",
            username: "  Matheus_99  ",
        });
        expect(valid.success).toBe(true);
        if (valid.success) {
            expect(valid.data.name).toBe("Matheus Gamer");
            expect(valid.data.username).toBe("Matheus_99");
        }

        // Whitespace-only values
        expect(UpdateProfileSchema.safeParse({ name: "   ", username: "valid_user" }).success).toBe(
            false,
        );
        expect(UpdateProfileSchema.safeParse({ name: "Matheus", username: "   " }).success).toBe(
            false,
        );

        // Name too short / too long
        expect(UpdateProfileSchema.safeParse({ name: "A", username: "valid_user" }).success).toBe(
            false,
        );
        expect(
            UpdateProfileSchema.safeParse({
                name: "A".repeat(NAME_MAX_LENGTH + 1),
                username: "valid_user",
            }).success,
        ).toBe(false);

        // Invalid username characters
        expect(
            UpdateProfileSchema.safeParse({ name: "Matheus", username: "matheus gamer" }).success,
        ).toBe(false);
    });

    test("ChangePasswordSchema supports OAuth omitted currentPassword, legacy long currentPassword, and rejects invalid bounds", () => {
        // Omitted currentPassword (OAuth account setting initial password)
        expect(
            ChangePasswordSchema.safeParse({ newPassword: "newValidPassword1" }).success,
        ).toBe(true);

        // Legacy 80-char currentPassword allowed
        expect(
            ChangePasswordSchema.safeParse({
                currentPassword: "x".repeat(80),
                newPassword: "newValidPassword1",
            }).success,
        ).toBe(true);

        // currentPassword above 256 chars rejected
        expect(
            ChangePasswordSchema.safeParse({
                currentPassword: "x".repeat(CURRENT_PASSWORD_MAX_LENGTH + 1),
                newPassword: "newValidPassword1",
            }).success,
        ).toBe(false);

        // newPassword < 6 chars, > 72 ASCII chars, and > 72 UTF-8 bytes rejected
        expect(ChangePasswordSchema.safeParse({ newPassword: "12345" }).success).toBe(false);
        expect(
            ChangePasswordSchema.safeParse({
                newPassword: "a".repeat(PASSWORD_MAX_LENGTH + 1),
            }).success,
        ).toBe(false);
        expect(ChangePasswordSchema.safeParse({ newPassword: "🔐".repeat(19) }).success).toBe(
            false,
        );
    });

    test("Prisma P2002 helpers detect unique constraint errors and map conflict messages safely", () => {
        const p2002Array = { code: "P2002", meta: { target: ["Username"] } };
        const p2002String = { code: "P2002", meta: { target: "User_email_key" } };
        const p2002NoMeta = { code: "P2002" };
        const p2025 = { code: "P2025", meta: { cause: "Record not found" } };

        expect(isPrismaUniqueConstraintError(p2002Array)).toBe(true);
        expect(isPrismaUniqueConstraintError(p2002String)).toBe(true);
        expect(isPrismaUniqueConstraintError(p2002NoMeta)).toBe(true);
        expect(isPrismaUniqueConstraintError(p2025)).toBe(false);
        expect(isPrismaUniqueConstraintError(new Error("boom"))).toBe(false);
        expect(isPrismaUniqueConstraintError(null)).toBe(false);
        expect(isPrismaUniqueConstraintError(undefined)).toBe(false);

        expect(getPrismaUniqueConstraintFields(p2002Array)).toEqual(["username"]);
        expect(getPrismaUniqueConstraintFields(p2002String)).toEqual(["user_email_key"]);
        expect(getPrismaUniqueConstraintFields(p2002NoMeta)).toEqual([]);
        expect(getPrismaUniqueConstraintFields(p2025)).toEqual([]);

        expect(getUniqueConstraintConflictMessage(p2002Array, "register")).toBe(
            REGISTER_CONFLICT_ERROR_MESSAGE,
        );
        expect(getUniqueConstraintConflictMessage(p2002Array, "profile")).toBe(
            USERNAME_TAKEN_ERROR_MESSAGE,
        );
    });
});
