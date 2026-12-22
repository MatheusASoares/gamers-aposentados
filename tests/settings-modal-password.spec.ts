import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import type { User } from "next-auth";
import type { AdapterUser } from "next-auth/adapters";
import type { JWT } from "next-auth/jwt";
import { authConfig } from "../src/auth.config";
import {
    hydrateTokenFromDatabase,
    type DbUserSyncRecord,
    type SyncableJwtToken,
} from "../src/lib/jwt-session-sync";
import {
    CURRENT_PASSWORD_REQUIRED_MESSAGE,
    INITIAL_PASSWORD_GENERIC_ERROR_MESSAGE,
    INITIAL_PASSWORD_MAX_BYTES_MESSAGE,
    INITIAL_PASSWORD_MIN_LENGTH_MESSAGE,
    INITIAL_PASSWORD_NETWORK_ERROR_MESSAGE,
    INITIAL_PASSWORD_SET_SUCCESS_MESSAGE,
    NEW_PASSWORD_MAX_BYTES_MESSAGE,
    NEW_PASSWORD_MIN_LENGTH_MESSAGE,
    PASSWORD_CHANGED_SUCCESS_MESSAGE,
    resolveHasPassword,
    submitPasswordChange,
} from "../src/lib/settings-password-submit";

const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

const baseDbUser = (overrides?: Partial<DbUserSyncRecord>): DbUserSyncRecord => ({
    name: "Jogador Teste",
    username: "jogador_teste",
    email: "jogador@example.com",
    image: null,
    role: "MEMBER",
    notice_board_tokens: 2,
    ai_cooldown_until: null,
    xp_points: 0,
    level: 1,
    equipped_frame: null,
    equipped_title: null,
    equipped_banner: null,
    equipped_theme: "cyberpunk",
    token_version: 0,
    hasPassword: true,
    ...overrides,
});

test.describe("UX01 — Senha inicial para contas Google OAuth no SettingsModal", () => {
    test("resolveHasPassword prioriza session.user, fallback em user e usa true como fail-safe", () => {
        expect(resolveHasPassword({ hasPassword: false }, { hasPassword: true })).toBe(false);
        expect(resolveHasPassword({ hasPassword: true }, { hasPassword: false })).toBe(true);
        expect(resolveHasPassword({ hasPassword: undefined }, { hasPassword: false })).toBe(false);
        expect(resolveHasPassword({ hasPassword: null }, { hasPassword: false })).toBe(false);
        expect(resolveHasPassword(undefined, { hasPassword: true })).toBe(true);
        expect(resolveHasPassword(null, null)).toBe(true);
        expect(resolveHasPassword({}, {})).toBe(true);
    });

    test("submitPasswordChange permite conta OAuth sem senha definir senha inicial sem currentPassword", async () => {
        const payloads: Array<Record<string, unknown>> = [];

        const result = await submitPasswordChange(
            { hasPassword: false, currentPassword: "", newPassword: "NovaSenhaForte123" },
            {
                savePassword: async (input) => {
                    payloads.push(input as Record<string, unknown>);
                    return { success: true };
                },
            },
        );

        expect(result).toEqual({
            success: true,
            message: INITIAL_PASSWORD_SET_SUCCESS_MESSAGE,
            hasPasswordAfter: true,
        });
        expect(payloads).toHaveLength(1);
        expect(payloads[0]).toEqual({ newPassword: "NovaSenhaForte123" });
        expect("currentPassword" in payloads[0]).toBe(false);

        const shortResult = await submitPasswordChange(
            { hasPassword: false, currentPassword: "", newPassword: "123" },
            {
                savePassword: async () => {
                    throw new Error("should not be called");
                },
            },
        );
        expect(shortResult).toEqual({
            success: false,
            message: INITIAL_PASSWORD_MIN_LENGTH_MESSAGE,
            hasPasswordAfter: false,
        });

        const longResult = await submitPasswordChange(
            { hasPassword: false, currentPassword: "", newPassword: "a".repeat(73) },
            {
                savePassword: async () => {
                    throw new Error("should not be called");
                },
            },
        );
        expect(longResult).toEqual({
            success: false,
            message: INITIAL_PASSWORD_MAX_BYTES_MESSAGE,
            hasPasswordAfter: false,
        });

        const errorResult = await submitPasswordChange(
            { hasPassword: false, currentPassword: "", newPassword: "NovaSenhaForte123" },
            {
                savePassword: async () => ({ success: false }),
            },
        );
        expect(errorResult).toEqual({
            success: false,
            message: INITIAL_PASSWORD_GENERIC_ERROR_MESSAGE,
            hasPasswordAfter: false,
        });

        const originalError = console.error;
        console.error = () => {};
        try {
            const networkResult = await submitPasswordChange(
                { hasPassword: false, currentPassword: "", newPassword: "NovaSenhaForte123" },
                {
                    savePassword: async () => {
                        throw new Error("Network failure");
                    },
                },
            );
            expect(networkResult).toEqual({
                success: false,
                message: INITIAL_PASSWORD_NETWORK_ERROR_MESSAGE,
                hasPasswordAfter: false,
            });
        } finally {
            console.error = originalError;
        }
    });

    test("submitPasswordChange mantém currentPassword obrigatória para conta com senha", async () => {
        let called = false;
        const missingCurrent = await submitPasswordChange(
            { hasPassword: true, currentPassword: "", newPassword: "NovaSenhaForte123" },
            {
                savePassword: async () => {
                    called = true;
                    return { success: true };
                },
            },
        );

        expect(missingCurrent).toEqual({
            success: false,
            message: CURRENT_PASSWORD_REQUIRED_MESSAGE,
            hasPasswordAfter: true,
        });
        expect(called).toBe(false);

        const shortNew = await submitPasswordChange(
            { hasPassword: true, currentPassword: "SenhaAtual123", newPassword: "123" },
            {
                savePassword: async () => ({ success: true }),
            },
        );
        expect(shortNew.message).toBe(NEW_PASSWORD_MIN_LENGTH_MESSAGE);

        const maxBytes = await submitPasswordChange(
            { hasPassword: true, currentPassword: "SenhaAtual123", newPassword: "é".repeat(40) },
            {
                savePassword: async () => ({ success: true }),
            },
        );
        expect(maxBytes.message).toBe(NEW_PASSWORD_MAX_BYTES_MESSAGE);

        const payloads: Array<Record<string, unknown>> = [];
        const successResult = await submitPasswordChange(
            {
                hasPassword: true,
                currentPassword: "SenhaAtual123",
                newPassword: "NovaSenhaForte123",
            },
            {
                savePassword: async (input) => {
                    payloads.push(input as Record<string, unknown>);
                    return { success: true };
                },
            },
        );

        expect(successResult).toEqual({
            success: true,
            message: PASSWORD_CHANGED_SUCCESS_MESSAGE,
            hasPasswordAfter: true,
        });
        expect(payloads).toEqual([
            {
                currentPassword: "SenhaAtual123",
                newPassword: "NovaSenhaForte123",
            },
        ]);
    });

    test("callbacks jwt e session propagam hasPassword booleano sem jamais vazar password", async () => {
        const jwtCallback = authConfig.callbacks.jwt;
        const sessionCallback = authConfig.callbacks.session;
        type SessionParams = Parameters<typeof sessionCallback>[0];

        const baseSession = (): SessionParams["session"] =>
            ({
                expires: "2027-01-01T00:00:00.000Z",
                sessionToken: "test-session-token",
                userId: "user-test",
                user: {
                    id: "",
                    name: "User",
                    email: "user@example.com",
                    emailVerified: null,
                    image: null,
                },
            }) as unknown as SessionParams["session"];

        const oauthUser = {
            id: "oauth-1",
            name: "Google User",
            email: "google@example.com",
            password: null,
        } as unknown as User;

        const oauthToken = await jwtCallback({
            token: {} as JWT,
            user: oauthUser,
            account: null,
        });
        expect(oauthToken.hasPassword).toBe(false);
        expect("password" in oauthToken).toBe(false);

        const oauthSession = await sessionCallback({
            session: baseSession(),
            token: oauthToken,
            user: {} as AdapterUser,
            newSession: undefined,
            trigger: "update",
        });
        expect(oauthSession.user.hasPassword).toBe(false);
        expect("password" in oauthSession.user).toBe(false);

        const passwordUser = {
            id: "cred-1",
            name: "Local User",
            email: "local@example.com",
            password: "$2b$12$hashedpasswordneverleaks",
        } as unknown as User;

        const passwordToken = await jwtCallback({
            token: {} as JWT,
            user: passwordUser,
            account: null,
        });
        expect(passwordToken.hasPassword).toBe(true);
        expect("password" in passwordToken).toBe(false);

        const explicitFlagToken = await jwtCallback({
            token: {} as JWT,
            user: { id: "cred-2", hasPassword: true } as User,
            account: null,
        });
        expect(explicitFlagToken.hasPassword).toBe(true);
        expect("password" in explicitFlagToken).toBe(false);

        const unsafeSession = await sessionCallback({
            session: baseSession(),
            token: { sub: "u-3", hasPassword: "true" } as unknown as JWT,
            user: {} as AdapterUser,
            newSession: undefined,
            trigger: "update",
        });
        expect(unsafeSession.user.hasPassword).toBeUndefined();
    });

    test("hydrateTokenFromDatabase propaga hasPassword sem copiar hash", async () => {
        const oauthResult = await hydrateTokenFromDatabase(
            { sub: "oauth-1", token_version: 0 } as SyncableJwtToken,
            { findUserById: async () => baseDbUser({ hasPassword: false }) },
        );
        expect(oauthResult?.hasPassword).toBe(false);
        expect(oauthResult && "password" in oauthResult).toBe(false);

        const localResult = await hydrateTokenFromDatabase(
            { sub: "local-1", token_version: 0 } as SyncableJwtToken,
            { findUserById: async () => baseDbUser({ hasPassword: true }) },
        );
        expect(localResult?.hasPassword).toBe(true);
        expect(localResult && "password" in localResult).toBe(false);
    });

    test("invariantes estruturais de auth.ts, jwt-session-sync.ts e settings-modal.tsx", () => {
        const authTs = readSrc("src/auth.ts");
        const jwtSyncSrc = readSrc("src/lib/jwt-session-sync.ts");
        const settingsModalSrc = readSrc("src/components/auth/settings-modal.tsx");

        expect(authTs).toContain("const { password, ...safeUser } = authenticatedUser;");
        expect(authTs).toContain("hasPassword: Boolean(password)");

        expect(jwtSyncSrc).toContain("const { password, ...rest } = dbUser;");
        expect(jwtSyncSrc).toContain("hasPassword: Boolean(password)");
        expect(jwtSyncSrc).not.toContain("token.password =");

        expect(settingsModalSrc).toContain("resolveHasPassword");
        expect(settingsModalSrc).toContain("submitPasswordChange");
        expect(settingsModalSrc).toContain("Definir senha inicial");
        expect(settingsModalSrc).toContain("Definir Senha Inicial");
        expect(settingsModalSrc).toMatch(/\{hasPassword && \(\s*<div className="space-y-2">\s*<Label htmlFor="current-password"/);

        const handlePasswordBlock =
            settingsModalSrc.match(/const handlePasswordSubmit = [\s\S]*?\n    \};/)?.[0] ?? "";
        expect(handlePasswordBlock).not.toBe("");
        expect(handlePasswordBlock).not.toContain("update(");
        expect(handlePasswordBlock).toContain("setHasPasswordOverride(true)");
    });
});
