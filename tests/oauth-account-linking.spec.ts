import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
    OAUTH_ACCESS_DENIED_REDIRECT,
    OAUTH_ACCOUNT_NOT_LINKED_REDIRECT,
    evaluateGoogleOAuthSignIn,
} from "../src/lib/oauth-account-linking";

test.describe("Security: Google OAuth Pre-Account Takeover Prevention (M1 / C1)", () => {
    test("1. Allows brand-new Google OAuth user with verified email and no existing account", () => {
        const decision = evaluateGoogleOAuthSignIn({
            provider: "google",
            providerAccountId: "google-sub-123",
            profileEmail: "newplayer@gmail.com",
            profileEmailVerified: true,
            existingUsers: [],
        });

        expect(decision).toEqual({ allowed: true });
    });

    test("2. Allows returning Google OAuth user whose account is already linked (even with password set)", () => {
        const decision = evaluateGoogleOAuthSignIn({
            provider: "google",
            providerAccountId: "google-sub-returning",
            profileEmail: "returning@gmail.com",
            profileEmailVerified: true,
            existingUsers: [
                {
                    id: "user-1",
                    email: "returning@gmail.com",
                    emailVerified: new Date("2026-01-01T00:00:00Z"),
                    password: "$2a$10$existinghashedpasswordvalue",
                    accounts: [
                        {
                            provider: "google",
                            providerAccountId: "google-sub-returning",
                        },
                    ],
                },
            ],
        });

        expect(decision).toEqual({ allowed: true });
    });

    test("3. Blocks Pre-Account Takeover against unverified local credentials account", () => {
        const decision = evaluateGoogleOAuthSignIn({
            provider: "google",
            providerAccountId: "google-sub-victim",
            profileEmail: "victim@gmail.com",
            profileEmailVerified: true,
            existingUsers: [
                {
                    id: "attacker-preregistered",
                    email: "victim@gmail.com",
                    emailVerified: null,
                    password: "$2a$10$attackerpasswordhash",
                    accounts: [],
                },
            ],
        });

        expect(decision).toEqual({
            allowed: false,
            redirectTo: OAUTH_ACCOUNT_NOT_LINKED_REDIRECT,
            reason: "existing_unlinked_account",
        });
    });

    test("4. Blocks case-insensitive email collision with unlinked local account", () => {
        const decision = evaluateGoogleOAuthSignIn({
            provider: "google",
            providerAccountId: "google-sub-victim-case",
            profileEmail: "Victim@Gmail.com",
            profileEmailVerified: true,
            existingUsers: [
                {
                    id: "local-lowercase",
                    email: "victim@gmail.com",
                    emailVerified: null,
                    password: "$2a$10$localpasswordhash",
                    accounts: [],
                },
            ],
        });

        expect(decision).toEqual({
            allowed: false,
            redirectTo: OAUTH_ACCOUNT_NOT_LINKED_REDIRECT,
            reason: "existing_unlinked_account",
        });
    });

    test("5. Fails closed when Google profile email_verified is false or missing", () => {
        const decisionFalse = evaluateGoogleOAuthSignIn({
            provider: "google",
            providerAccountId: "google-sub-unverified",
            profileEmail: "user@gmail.com",
            profileEmailVerified: false,
            existingUsers: [],
        });

        const decisionMissing = evaluateGoogleOAuthSignIn({
            provider: "google",
            providerAccountId: "google-sub-unverified",
            profileEmail: "user@gmail.com",
            profileEmailVerified: undefined,
            existingUsers: [],
        });

        expect(decisionFalse).toEqual({
            allowed: false,
            redirectTo: OAUTH_ACCESS_DENIED_REDIRECT,
            reason: "unverified_oauth_email",
        });
        expect(decisionMissing).toEqual({
            allowed: false,
            redirectTo: OAUTH_ACCESS_DENIED_REDIRECT,
            reason: "unverified_oauth_email",
        });
    });

    test("6. Blocks when existing user is linked to a different Google providerAccountId", () => {
        const decision = evaluateGoogleOAuthSignIn({
            provider: "google",
            providerAccountId: "google-sub-other",
            profileEmail: "shared@gmail.com",
            profileEmailVerified: true,
            existingUsers: [
                {
                    id: "user-other-google",
                    email: "shared@gmail.com",
                    emailVerified: new Date("2026-01-01T00:00:00Z"),
                    password: null,
                    accounts: [
                        {
                            provider: "google",
                            providerAccountId: "google-sub-original",
                        },
                    ],
                },
            ],
        });

        expect(decision).toEqual({
            allowed: false,
            redirectTo: OAUTH_ACCOUNT_NOT_LINKED_REDIRECT,
            reason: "existing_unlinked_account",
        });
    });

    test("7. src/auth.ts disables dangerous email account linking and enforces policy helper", () => {
        const authPath = path.resolve(process.cwd(), "src/auth.ts");
        const content = fs.readFileSync(authPath, "utf8");

        expect(content).not.toMatch(/allowDangerousEmailAccountLinking\s*:\s*true/);
        expect(content).toContain("evaluateGoogleOAuthSignIn");
    });
});
