import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import type { User } from "next-auth";
import type { JWT } from "next-auth/jwt";
import { authConfig } from "../src/auth.config";
import {
    hydrateTokenFromDatabase,
    JWT_SYNC_INTERVAL_MS,
    shouldSyncJwtWithDatabase,
    type DbUserSyncRecord,
    type SyncableJwtToken,
} from "../src/lib/jwt-session-sync";

const readSrc = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

const baseDbUser = (overrides?: Partial<DbUserSyncRecord>): DbUserSyncRecord => ({
    name: "Jogador Teste",
    username: "jogador_teste",
    email: "jogador@example.com",
    image: "https://example.com/avatar.png",
    role: "MEMBER",
    notice_board_tokens: 2,
    ai_cooldown_until: null,
    xp_points: 150,
    level: 3,
    equipped_frame: "frame-1",
    equipped_title: "Veterano",
    equipped_banner: "banner-1",
    equipped_theme: "cyberpunk",
    token_version: 0,
    ...overrides,
});

test.describe("A2 — Revogação de sessões JWT via token_version e fail-closed", () => {
    test("hydrateTokenFromDatabase retorna null quando sub está ausente", async () => {
        let called = false;
        const result = await hydrateTokenFromDatabase(
            { token_version: 0 } as SyncableJwtToken,
            {
                findUserById: async () => {
                    called = true;
                    return baseDbUser();
                },
            },
        );

        expect(result).toBeNull();
        expect(called).toBe(false);
    });

    test("hydrateTokenFromDatabase é fail-closed quando token_version está ausente ou inválido", async () => {
        let called = false;
        const findUserById = async () => {
            called = true;
            return baseDbUser();
        };

        const missingVersion = await hydrateTokenFromDatabase(
            { sub: "user-1" } as SyncableJwtToken,
            { findUserById },
        );
        const floatVersion = await hydrateTokenFromDatabase(
            { sub: "user-1", token_version: 1.5 } as SyncableJwtToken,
            { findUserById },
        );
        const stringVersion = await hydrateTokenFromDatabase(
            { sub: "user-1", token_version: "0" as unknown as number } as SyncableJwtToken,
            { findUserById },
        );

        expect(missingVersion).toBeNull();
        expect(floatVersion).toBeNull();
        expect(stringVersion).toBeNull();
        expect(called).toBe(false);
    });

    test("hydrateTokenFromDatabase retorna null quando usuário não existe no banco (deletado)", async () => {
        const result = await hydrateTokenFromDatabase(
            { sub: "deleted-user", token_version: 0, role: "GUILD_MASTER" },
            { findUserById: async () => null },
        );

        expect(result).toBeNull();
    });

    test("hydrateTokenFromDatabase retorna null quando token_version diverge (após troca de senha)", async () => {
        const result = await hydrateTokenFromDatabase(
            { sub: "user-1", token_version: 0 },
            { findUserById: async () => baseDbUser({ token_version: 1 }) },
        );

        expect(result).toBeNull();
    });

    test("hydrateTokenFromDatabase é fail-closed quando consulta ao banco lança exceção", async () => {
        const originalError = console.error;
        console.error = () => {};
        try {
            const result = await hydrateTokenFromDatabase(
                { sub: "user-1", token_version: 0 },
                {
                    findUserById: async () => {
                        throw new Error("DB unavailable");
                    },
                },
            );
            expect(result).toBeNull();
        } finally {
            console.error = originalError;
        }
    });

    test("hydrateTokenFromDatabase re-hidrata claims e atualiza lastSyncedAt quando versão confere", async () => {
        const fixedNow = 1_766_400_000_000;
        const cooldown = new Date("2026-12-30T10:00:00.000Z");

        const inputToken: SyncableJwtToken = {
            sub: "user-1",
            token_version: 2,
            role: "GUILD_MASTER",
            xp_points: 9999,
            lastSyncedAt: fixedNow - JWT_SYNC_INTERVAL_MS - 1000,
        };

        const result = await hydrateTokenFromDatabase(
            inputToken,
            {
                findUserById: async () =>
                    baseDbUser({
                        token_version: 2,
                        role: "MEMBER",
                        xp_points: 420,
                        level: 5,
                        ai_cooldown_until: cooldown,
                        equipped_theme: "synthwave",
                    }),
                now: () => fixedNow,
            },
        );

        expect(result).not.toBeNull();
        expect(result?.token_version).toBe(2);
        expect(result?.lastSyncedAt).toBe(fixedNow);
        expect(result?.role).toBe("MEMBER");
        expect(result?.xp_points).toBe(420);
        expect(result?.level).toBe(5);
        expect(result?.ai_cooldown_until).toBe(cooldown.toISOString());
        expect(result?.equipped_theme).toBe("synthwave");
    });

    test("shouldSyncJwtWithDatabase respeita intervalo de 5 min, trigger update e anomalias", () => {
        const now = 1_766_400_000_000;

        expect(JWT_SYNC_INTERVAL_MS).toBe(5 * 60 * 1000);
        expect(
            shouldSyncJwtWithDatabase({ token_version: 0, lastSyncedAt: now - 60_000 }, undefined, now),
        ).toBe(false);
        expect(
            shouldSyncJwtWithDatabase(
                { token_version: 0, lastSyncedAt: now - JWT_SYNC_INTERVAL_MS + 1 },
                undefined,
                now,
            ),
        ).toBe(false);

        expect(
            shouldSyncJwtWithDatabase({ token_version: 0, lastSyncedAt: now - 1000 }, "update", now),
        ).toBe(true);
        expect(
            shouldSyncJwtWithDatabase(
                { token_version: 0, lastSyncedAt: now - JWT_SYNC_INTERVAL_MS },
                undefined,
                now,
            ),
        ).toBe(true);
        expect(shouldSyncJwtWithDatabase({ token_version: 0 }, undefined, now)).toBe(true);
        expect(
            shouldSyncJwtWithDatabase({ token_version: 0, lastSyncedAt: Number.NaN }, undefined, now),
        ).toBe(true);
        expect(
            shouldSyncJwtWithDatabase(
                { token_version: 0, lastSyncedAt: now + JWT_SYNC_INTERVAL_MS + 1 },
                undefined,
                now,
            ),
        ).toBe(true);
        expect(
            shouldSyncJwtWithDatabase({ token_version: undefined, lastSyncedAt: now - 1000 }, undefined, now),
        ).toBe(true);
        expect(
            shouldSyncJwtWithDatabase({ token_version: -1, lastSyncedAt: now - 1000 }, undefined, now),
        ).toBe(true);
    });

    test("authConfig.callbacks.jwt grava token_version e lastSyncedAt no login inicial", async () => {
        const before = Date.now();
        const withVersion = await authConfig.callbacks.jwt({
            token: {} as JWT,
            user: { id: "u1", token_version: 3 } as User,
            account: null,
        });
        const after = Date.now();

        expect(withVersion?.token_version).toBe(3);
        expect(typeof withVersion?.lastSyncedAt).toBe("number");
        expect(withVersion?.lastSyncedAt).toBeGreaterThanOrEqual(before);
        expect(withVersion?.lastSyncedAt).toBeLessThanOrEqual(after);

        const defaultVersion = await authConfig.callbacks.jwt({
            token: {} as JWT,
            user: { id: "u2" } as User,
            account: null,
        });

        expect(defaultVersion?.token_version).toBe(0);
        expect(typeof defaultVersion?.lastSyncedAt).toBe("number");
    });

    test("invariantes estruturais de schema, migration, changePassword e callback jwt", () => {
        const schema = readSrc("prisma/schema.prisma");
        const migration = readSrc(
            "prisma/migrations/20261222104500_add_user_token_version/migration.sql",
        );
        const userActions = readSrc("src/app/lib/user-actions.ts");
        const authTs = readSrc("src/auth.ts");
        const nextAuthDts = readSrc("src/next-auth.d.ts");

        const userModelBlock = schema.match(/model User \{[\s\S]*?\n\}/)?.[0] ?? "";
        expect(userModelBlock).toContain("token_version Int");
        expect(userModelBlock).toContain("@default(0)");

        expect(migration).toContain('ALTER TABLE "users" ADD COLUMN "token_version" INTEGER NOT NULL DEFAULT 0;');

        expect(userActions).toContain("token_version: { increment: 1 }");

        expect(authTs).toContain("shouldSyncJwtWithDatabase");
        expect(authTs).toContain("hydrateTokenFromDatabase");
        expect(authTs).toContain("if (!baseToken || !baseToken.sub)");
        expect(authTs).toContain("return null;");

        const sessionBlock = nextAuthDts.match(/interface Session \{[\s\S]*?\n    \}/)?.[0] ?? "";
        expect(sessionBlock).not.toContain("token_version");
        expect(sessionBlock).not.toContain("lastSyncedAt");
    });
});
