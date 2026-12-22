import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import type { User } from "next-auth";
import type { AdapterUser } from "next-auth/adapters";
import type { JWT } from "next-auth/jwt";
import { authConfig } from "../src/auth.config";

const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

test.describe("M2 — Consolidação de handleSignOut, UserMenu e Alinhamento de Claims JWT", () => {
    test("jwt callback popula xp_points, level, username nullable e role segura", async () => {
        const jwtCallback = authConfig.callbacks.jwt;
        const cooldown = new Date("2026-12-25T12:00:00.000Z");

        const fullUser: User = {
            id: "user-1",
            name: "Jogador Um",
            email: "jogador@example.com",
            username: "jogador1",
            role: "GUILD_MASTER",
            notice_board_tokens: 4,
            ai_cooldown_until: cooldown,
            xp_points: 1250,
            level: 7,
            image: "https://example.com/avatar.png",
            equipped_frame: "frame-1",
            equipped_title: "Lenda",
            equipped_banner: "banner-1",
            equipped_theme: "matrix",
        };

        const fullToken = await jwtCallback({
            token: {} as JWT,
            user: fullUser,
            account: null,
        });

        expect(fullToken.sub).toBe("user-1");
        expect(fullToken.username).toBe("jogador1");
        expect(fullToken.role).toBe("GUILD_MASTER");
        expect(fullToken.notice_board_tokens).toBe(4);
        expect(fullToken.ai_cooldown_until).toBe(cooldown.toISOString());
        expect(fullToken.xp_points).toBe(1250);
        expect(fullToken.level).toBe(7);
        expect(fullToken.equipped_theme).toBe("matrix");

        const oauthMinimalUser: User = {
            id: "user-oauth",
            name: "OAuth User",
            email: "oauth@example.com",
        };

        const minimalToken = await jwtCallback({
            token: {} as JWT,
            user: oauthMinimalUser,
            account: null,
        });

        expect(minimalToken.username).toBeNull();
        expect(minimalToken.role).toBe("MEMBER");
        expect(minimalToken.notice_board_tokens).toBe(2);
        expect(minimalToken.ai_cooldown_until).toBeNull();
        expect(minimalToken.xp_points).toBe(0);
        expect(minimalToken.level).toBe(1);
        expect(minimalToken.equipped_theme).toBe("cyberpunk");
    });

    test("session callback aplica narrowing seguro de username, role, xp_points e level", async () => {
        const sessionCallback = authConfig.callbacks.session;
        type SessionParams = Parameters<typeof sessionCallback>[0];

        const baseSession = (): SessionParams["session"] =>
            ({
                expires: "2027-01-01T00:00:00.000Z",
                sessionToken: "test-session-token",
                userId: "user-test",
                user: {
                    id: "",
                    name: "Fallback Name",
                    email: "fallback@example.com",
                    emailVerified: null,
                    image: null,
                },
            }) as unknown as SessionParams["session"];

        const validResult = await sessionCallback({
            session: baseSession(),
            token: {
                sub: "user-42",
                name: "Nome Real",
                username: "nick_real",
                role: "GUILD_MASTER",
                notice_board_tokens: 5,
                ai_cooldown_until: "2026-12-30T00:00:00.000Z",
                xp_points: 980,
                level: 5,
                image: "https://example.com/a.png",
                email: "real@example.com",
                equipped_frame: "gold",
                equipped_title: "Veterano",
                equipped_banner: "neon",
                equipped_theme: "synthwave",
            } as JWT,
            user: {} as AdapterUser,
            newSession: undefined,
            trigger: "update",
        });

        expect(validResult.user.id).toBe("user-42");
        expect(validResult.user.username).toBe("nick_real");
        expect(validResult.user.role).toBe("GUILD_MASTER");
        expect(validResult.user.xp_points).toBe(980);
        expect(validResult.user.level).toBe(5);
        expect(validResult.user.equipped_theme).toBe("synthwave");

        const unsafeToken = {
            sub: "user-99",
            username: 12345,
            role: "SUPER_ADMIN",
            notice_board_tokens: "invalid",
            ai_cooldown_until: 999,
            xp_points: "invalid",
            level: null,
            equipped_frame: 42,
            equipped_title: false,
            equipped_banner: {},
            equipped_theme: "",
        } as unknown as JWT;

        const narrowedResult = await sessionCallback({
            session: baseSession(),
            token: unsafeToken,
            user: {} as AdapterUser,
            newSession: undefined,
            trigger: "update",
        });

        expect(narrowedResult.user.username).toBeNull();
        expect(narrowedResult.user.role).toBe("MEMBER");
        expect(narrowedResult.user.notice_board_tokens).toBe(2);
        expect(narrowedResult.user.ai_cooldown_until).toBeNull();
        expect(narrowedResult.user.xp_points).toBe(0);
        expect(narrowedResult.user.level).toBe(1);
        expect(narrowedResult.user.equipped_frame).toBeNull();
        expect(narrowedResult.user.equipped_title).toBeNull();
        expect(narrowedResult.user.equipped_banner).toBeNull();
        expect(narrowedResult.user.equipped_theme).toBe("cyberpunk");
    });

    test("invariantes estruturais: handleSignOut consolidado, UserMenu sem email cru e claims alinhadas", () => {
        expect(fs.existsSync(path.join(process.cwd(), "src/lib/actions.ts"))).toBe(false);

        const actionsSrc = readSrc("src/app/lib/actions.ts");
        const sidebarSrc = readSrc("src/components/layout/sidebar.tsx");
        const userMenuSrc = readSrc("src/components/auth/user-menu.tsx");
        const authConfigSrc = readSrc("src/auth.config.ts");
        const jwtSyncSrc = readSrc("src/lib/jwt-session-sync.ts");

        expect(actionsSrc).toContain("export async function handleSignOut()");
        expect(sidebarSrc).toContain('from "@/app/lib/actions"');
        expect(sidebarSrc).not.toContain('from "@/lib/actions"');

        expect(userMenuSrc).toContain('from "@/app/lib/actions"');
        expect(userMenuSrc).toContain("handleSignOut");
        expect(userMenuSrc).not.toContain('"use server"');
        expect(userMenuSrc).not.toContain("session.user.email");

        expect(authConfigSrc).not.toContain("token.username as string");

        const customClaims = [
            "username",
            "role",
            "notice_board_tokens",
            "ai_cooldown_until",
            "xp_points",
            "level",
            "equipped_title",
            "equipped_frame",
            "equipped_banner",
            "equipped_theme",
        ];

        for (const claim of customClaims) {
            expect(authConfigSrc).toContain(`session.user.${claim}`);
            expect(authConfigSrc).toContain(`token.${claim}`);
            expect(jwtSyncSrc).toContain(`${claim}: true`);
            expect(jwtSyncSrc).toContain(`token.${claim}`);
        }
    });
});
