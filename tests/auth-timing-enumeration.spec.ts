import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { InMemoryRateLimiter } from "../src/lib/rate-limiter";
import {
    DUMMY_BCRYPT_HASH,
    authorizeCredentials,
} from "../src/lib/credentials-rate-limit";
import {
    BCRYPT_COST,
    REGISTER_CONFLICT_ERROR_MESSAGE,
    getUniqueConstraintConflictMessage,
} from "../src/lib/auth-validation";

test.describe("Security: Timing Equalization & Enumeration Defense (M1)", () => {
    test("1. Non-existent user runs verifyPassword against DUMMY_BCRYPT_HASH and returns null", async () => {
        const limiter = new InMemoryRateLimiter();
        const receivedHashes: string[] = [];

        const result = await authorizeCredentials(
            { email: "missing@example.com", password: "some-password" },
            { headers: new Headers({ "x-real-ip": "198.51.100.10" }) },
            {
                findUser: async () => null,
                verifyPassword: async (_plain, hash) => {
                    receivedHashes.push(hash);
                    // Even if verifyPassword were to return true, missing user must never authenticate.
                    return true;
                },
                limiter,
            },
        );

        expect(result).toBeNull();
        expect(receivedHashes).toEqual([DUMMY_BCRYPT_HASH]);
    });

    test("2. OAuth account without local password runs verifyPassword against DUMMY_BCRYPT_HASH and returns null", async () => {
        const limiter = new InMemoryRateLimiter();
        const receivedHashes: string[] = [];

        const result = await authorizeCredentials(
            { email: "oauth@example.com", password: "some-password" },
            { headers: new Headers({ "x-real-ip": "198.51.100.11" }) },
            {
                findUser: async () => ({
                    id: "oauth-user-1",
                    email: "oauth@example.com",
                    password: null,
                }),
                verifyPassword: async (_plain, hash) => {
                    receivedHashes.push(hash);
                    // Even if verifyPassword were to return true, passwordless account must never authenticate.
                    return true;
                },
                limiter,
            },
        );

        expect(result).toBeNull();
        expect(receivedHashes).toEqual([DUMMY_BCRYPT_HASH]);
    });

    test("3. Local account verifies against user.password and returns null on wrong password or user on match", async () => {
        const limiter = new InMemoryRateLimiter();
        const storedHash = "$2b$10$realstoredhashvalue01234567890123456789012345678901234";
        const localUser = {
            id: "local-user-1",
            email: "local@example.com",
            password: storedHash,
        };
        const receivedHashes: string[] = [];

        const wrongResult = await authorizeCredentials(
            { email: localUser.email, password: "wrong-password" },
            { headers: new Headers({ "x-real-ip": "198.51.100.12" }) },
            {
                findUser: async () => localUser,
                verifyPassword: async (_plain, hash) => {
                    receivedHashes.push(hash);
                    return false;
                },
                limiter,
            },
        );
        expect(wrongResult).toBeNull();

        const validResult = await authorizeCredentials(
            { email: localUser.email, password: "correct-password" },
            { headers: new Headers({ "x-real-ip": "198.51.100.12" }) },
            {
                findUser: async () => localUser,
                verifyPassword: async (_plain, hash) => {
                    receivedHashes.push(hash);
                    return true;
                },
                limiter,
            },
        );
        expect(validResult).toEqual(localUser);
        expect(receivedHashes).toEqual([storedHash, storedHash]);
    });

    test("4. DUMMY_BCRYPT_HASH is a valid cost-12 bcrypt hash matching BCRYPT_COST", async () => {
        expect(BCRYPT_COST).toBe(12);
        expect(DUMMY_BCRYPT_HASH).toHaveLength(60);
        expect(DUMMY_BCRYPT_HASH).toMatch(new RegExp(`^\\$2[ab]\\$${BCRYPT_COST}\\$`));

        const matches = await bcrypt.compare("arbitrary-password-attempt", DUMMY_BCRYPT_HASH);
        expect(matches).toBe(false);
    });

    test("5. Register conflict message is identical and generic across email/username/unknown P2002 targets", () => {
        expect(REGISTER_CONFLICT_ERROR_MESSAGE.toLowerCase()).not.toContain("email");
        expect(REGISTER_CONFLICT_ERROR_MESSAGE.toLowerCase()).not.toContain("username");
        expect(REGISTER_CONFLICT_ERROR_MESSAGE.toLowerCase()).not.toContain("already exists");
        expect(REGISTER_CONFLICT_ERROR_MESSAGE.toLowerCase()).not.toContain("e-mail");
        expect(REGISTER_CONFLICT_ERROR_MESSAGE.toLowerCase()).not.toContain("usuário");
        expect(REGISTER_CONFLICT_ERROR_MESSAGE.toLowerCase()).not.toContain("já existe");
        expect(REGISTER_CONFLICT_ERROR_MESSAGE.toLowerCase()).not.toContain("já está em uso");

        const emailConflict = { code: "P2002", meta: { target: ["email"] } };
        const usernameConflict = { code: "P2002", meta: { target: ["username"] } };
        const unknownConflict = { code: "P2002" };

        expect(getUniqueConstraintConflictMessage(emailConflict, "register")).toBe(
            REGISTER_CONFLICT_ERROR_MESSAGE,
        );
        expect(getUniqueConstraintConflictMessage(usernameConflict, "register")).toBe(
            REGISTER_CONFLICT_ERROR_MESSAGE,
        );
        expect(getUniqueConstraintConflictMessage(unknownConflict, "register")).toBe(
            REGISTER_CONFLICT_ERROR_MESSAGE,
        );
    });

    test("6. authorizeCredentials does not emit console.log on invalid credentials (B1)", async () => {
        const limiter = new InMemoryRateLimiter();
        const originalLog = console.log;
        const calls: unknown[][] = [];
        console.log = (...args: unknown[]) => {
            calls.push(args);
        };

        try {
            const result = await authorizeCredentials(
                { email: "missing@example.com", password: "wrong-password" },
                { headers: new Headers({ "x-real-ip": "198.51.100.13" }) },
                {
                    findUser: async () => null,
                    verifyPassword: async () => false,
                    limiter,
                },
            );

            expect(result).toBeNull();
            expect(calls).toHaveLength(0);
        } finally {
            console.log = originalLog;
        }
    });

    test("7. Auth/upload modules omit console.log and centralize BCRYPT_COST (B1)", () => {
        const root = process.cwd();
        const noLogFiles = [
            "src/auth.ts",
            "src/lib/credentials-rate-limit.ts",
            "src/app/api/upload/route.ts",
            "src/lib/register-user.ts",
            "src/lib/upload-handler.ts",
        ];

        for (const relPath of noLogFiles) {
            const content = fs.readFileSync(path.join(root, relPath), "utf8");
            expect(content, `${relPath} must not contain console.log(`).not.toContain("console.log(");
        }

        const bcryptFiles = [
            "src/app/lib/actions.ts",
            "src/app/lib/user-actions.ts",
            "src/lib/register-user.ts",
        ];

        for (const relPath of bcryptFiles) {
            const content = fs.readFileSync(path.join(root, relPath), "utf8");
            expect(content, `${relPath} must use BCRYPT_COST`).toContain("BCRYPT_COST");
            expect(content, `${relPath} must not hardcode bcrypt.hash(..., 10)`).not.toMatch(
                /bcrypt\.hash\([^,]+,\s*10\)/,
            );
        }
    });
});
