import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { InMemoryRateLimiter } from "../src/lib/rate-limiter";
import {
    ACTIVE_GUILD_COOKIE_MAX_AGE,
    ACTIVE_GUILD_COOKIE_NAME,
    GUILD_JOIN_RATE_LIMIT,
    GUILD_LOOKUP_RATE_LIMIT,
    buildActiveGuildCookieOptions,
    clearActiveGuildCookieIfMatches,
    executeGetGuildByInviteCode,
    executeJoinGuildByInviteCode,
    generateSecureInviteCode,
    setActiveGuildCookie,
    validateGuildAvatarUrl,
    type ActiveGuildCookieOptions,
    type ActiveGuildCookieStoreLike,
} from "../src/lib/guild-security";

function createFakeCookieStore(initial: Record<string, string> = {}) {
    const store = new Map<string, string>(Object.entries(initial));
    const setCalls: Array<{ name: string; value: string; options: ActiveGuildCookieOptions }> = [];
    const deleteCalls: string[] = [];

    const cookieStore: ActiveGuildCookieStoreLike = {
        get: (name) => {
            const value = store.get(name);
            return value !== undefined ? { value } : undefined;
        },
        set: (name, value, options) => {
            store.set(name, value);
            setCalls.push({ name, value, options });
        },
        delete: (name) => {
            store.delete(name);
            deleteCalls.push(name);
        },
    };

    return { cookieStore, store, setCalls, deleteCalls };
}

test.describe("C3 — Endurecimento de invite_code, cookie active_guild_id e avatarUrl", () => {
    test("generateSecureInviteCode usa CSPRNG, formato PREFIX-12HEX e cabe em maxLength 20", () => {
        const deterministic = generateSecureInviteCode("cyber-guild", (size) => {
            expect(size).toBe(6);
            return Buffer.from([0x9f, 0x4a, 0x2c, 0x81, 0xe0, 0xb3]);
        });
        expect(deterministic).toBe("CYBE-9F4A2C81E0B3");
        expect(deterministic.length).toBeLessThanOrEqual(20);

        const accented = generateSecureInviteCode("ação-épic", () => Buffer.alloc(6, 0xab));
        expect(accented).toMatch(/^[A-Z0-9]{1,4}-ABABABABABAB$/);
        expect(accented.length).toBeLessThanOrEqual(20);

        const empty = generateSecureInviteCode("", () => Buffer.alloc(6, 0x0f));
        expect(empty).toBe("G-0F0F0F0F0F0F");

        const generated = new Set<string>();
        for (let i = 0; i < 200; i++) {
            const code = generateSecureInviteCode("guild");
            expect(code).toMatch(/^GUIL-[0-9A-F]{12}$/);
            expect(code.length).toBe(17);
            generated.add(code);
        }
        expect(generated.size).toBe(200);
    });

    test("guild-actions.ts centraliza cookie, remove Math.random em createGuild e valida avatarUrl", () => {
        const filePath = path.join(process.cwd(), "src/app/lib/guild-actions.ts");
        const src = fs.readFileSync(filePath, "utf8");

        const createGuildBlock = src.slice(
            src.indexOf("export async function createGuild"),
            src.indexOf("export async function joinGuildByInviteCode")
        );
        expect(createGuildBlock).not.toContain("Math.random");
        expect(createGuildBlock).toContain("generateSecureInviteCode(baseSlug)");
        expect(createGuildBlock).toContain("validateGuildAvatarUrl(data.avatarUrl)");
        expect(createGuildBlock).toContain("avatar_url: avatarValidation.value");

        expect(src).not.toContain('cookieStore.set("active_guild_id"');
        expect(src).not.toContain('cookieStore.delete("active_guild_id"');
        expect(src).toContain("setActiveGuildCookie(cookieStore");
        expect(src).toContain("clearActiveGuildCookieIfMatches(cookieStore, guildId)");
    });

    test("cookie active_guild_id usa flags seguras e limpeza condicional em leaveGuild", () => {
        const prodOptions = buildActiveGuildCookieOptions(true);
        expect(prodOptions).toEqual({
            path: "/",
            maxAge: ACTIVE_GUILD_COOKIE_MAX_AGE,
            sameSite: "lax",
            httpOnly: true,
            secure: true,
        });

        const devOptions = buildActiveGuildCookieOptions(false);
        expect(devOptions).toEqual({
            path: "/",
            maxAge: ACTIVE_GUILD_COOKIE_MAX_AGE,
            sameSite: "lax",
            httpOnly: true,
            secure: false,
        });

        const { cookieStore, store, setCalls, deleteCalls } = createFakeCookieStore();
        setActiveGuildCookie(cookieStore, "guild-a", true);
        expect(store.get(ACTIVE_GUILD_COOKIE_NAME)).toBe("guild-a");
        expect(setCalls).toHaveLength(1);
        expect(setCalls[0].options.httpOnly).toBe(true);
        expect(setCalls[0].options.sameSite).toBe("lax");
        expect(setCalls[0].options.secure).toBe(true);

        // Não deve limpar quando o cookie aponta para outra guilda
        const clearedOther = clearActiveGuildCookieIfMatches(cookieStore, "guild-b");
        expect(clearedOther).toBe(false);
        expect(store.get(ACTIVE_GUILD_COOKIE_NAME)).toBe("guild-a");
        expect(deleteCalls).toHaveLength(0);

        // Deve limpar quando coincide com guildId
        const clearedMatch = clearActiveGuildCookieIfMatches(cookieStore, "guild-a");
        expect(clearedMatch).toBe(true);
        expect(store.get(ACTIVE_GUILD_COOKIE_NAME)).toBeUndefined();
        expect(deleteCalls).toEqual([ACTIVE_GUILD_COOKIE_NAME]);

        // Sem cookie presente, não deve invocar delete
        const clearedMissing = clearActiveGuildCookieIfMatches(cookieStore, "guild-a");
        expect(clearedMissing).toBe(false);
        expect(deleteCalls).toHaveLength(1);
    });

    test("validateGuildAvatarUrl aceita origens permitidas e rejeita esquemas inseguros", () => {
        expect(validateGuildAvatarUrl(undefined)).toEqual({ ok: true, value: null });
        expect(validateGuildAvatarUrl(null)).toEqual({ ok: true, value: null });
        expect(validateGuildAvatarUrl("")).toEqual({ ok: true, value: null });
        expect(validateGuildAvatarUrl("   ")).toEqual({ ok: true, value: null });

        expect(validateGuildAvatarUrl("/uploads/avatars/guild.webp")).toEqual({
            ok: true,
            value: "/uploads/avatars/guild.webp",
        });
        expect(
            validateGuildAvatarUrl("https://abc.public.blob.vercel-storage.com/avatars/g.png")
        ).toEqual({
            ok: true,
            value: "https://abc.public.blob.vercel-storage.com/avatars/g.png",
        });
        expect(validateGuildAvatarUrl("https://images.igdb.com/cover.jpg")).toEqual({
            ok: true,
            value: "https://images.igdb.com/cover.jpg",
        });

        const rejectedInputs: unknown[] = [
            "javascript:alert(1)",
            "JAVASCRIPT:alert(1)",
            "data:text/html,<script>alert(1)</script>",
            "data:image/svg+xml;base64,PHN2Zz4=",
            "vbscript:msgbox(1)",
            "http://evil.com/x.png",
            "https://evil.com/x.png",
            "/uploads/../../etc/passwd",
            123,
            {},
        ];

        for (const invalid of rejectedInputs) {
            const result = validateGuildAvatarUrl(invalid);
            expect(result.ok).toBe(false);
        }
    });

    test("executeJoinGuildByInviteCode exige sessão e aplica rate-limit por userId e por IP", async () => {
        const limiter = new InMemoryRateLimiter();
        let dbLookups = 0;

        const unauth = await executeJoinGuildByInviteCode("CODE-123", {
            getSession: async () => null,
            getClientIp: async () => "10.0.0.1",
            rateLimiter: limiter,
            findGuildByInviteCode: async () => {
                dbLookups += 1;
                return null;
            },
            createMembership: async () => undefined,
            setCookie: async () => undefined,
        });
        expect(unauth).toEqual({ success: false, error: "Não autenticado." });
        expect(dbLookups).toBe(0);

        // 10 tentativas inválidas pelo mesmo userId (IPs distintos)
        for (let i = 0; i < GUILD_JOIN_RATE_LIMIT; i++) {
            const res = await executeJoinGuildByInviteCode(`BAD-${i}`, {
                getSession: async () => ({ user: { id: "user-flood" } }),
                getClientIp: async () => `10.0.1.${i}`,
                rateLimiter: limiter,
                findGuildByInviteCode: async () => {
                    dbLookups += 1;
                    return null;
                },
                createMembership: async () => undefined,
                setCookie: async () => undefined,
            });
            expect(res.success).toBe(false);
        }
        expect(dbLookups).toBe(GUILD_JOIN_RATE_LIMIT);

        const blockedUser = await executeJoinGuildByInviteCode("VALID-CODE", {
            getSession: async () => ({ user: { id: "user-flood" } }),
            getClientIp: async () => "10.0.99.1",
            rateLimiter: limiter,
            findGuildByInviteCode: async () => {
                dbLookups += 1;
                return null;
            },
            createMembership: async () => undefined,
            setCookie: async () => undefined,
        });
        expect(blockedUser.success).toBe(false);
        if (!blockedUser.success) {
            expect(blockedUser.error).toContain("Muitas tentativas de convite");
        }
        expect(dbLookups).toBe(GUILD_JOIN_RATE_LIMIT);

        // 10 tentativas pelo mesmo IP com múltiplos userIds
        const ipLimiter = new InMemoryRateLimiter();
        let ipLookups = 0;
        for (let i = 0; i < GUILD_JOIN_RATE_LIMIT; i++) {
            await executeJoinGuildByInviteCode(`BAD-${i}`, {
                getSession: async () => ({ user: { id: `user-${i}` } }),
                getClientIp: async () => "203.0.113.10",
                rateLimiter: ipLimiter,
                findGuildByInviteCode: async () => {
                    ipLookups += 1;
                    return null;
                },
                createMembership: async () => undefined,
                setCookie: async () => undefined,
            });
        }
        expect(ipLookups).toBe(GUILD_JOIN_RATE_LIMIT);

        const blockedIp = await executeJoinGuildByInviteCode("VALID-CODE", {
            getSession: async () => ({ user: { id: "user-fresh" } }),
            getClientIp: async () => "203.0.113.10",
            rateLimiter: ipLimiter,
            findGuildByInviteCode: async () => {
                ipLookups += 1;
                return null;
            },
            createMembership: async () => undefined,
            setCookie: async () => undefined,
        });
        expect(blockedIp.success).toBe(false);
        if (!blockedIp.success) {
            expect(blockedIp.error).toContain("Muitas tentativas de convite");
        }
        expect(ipLookups).toBe(GUILD_JOIN_RATE_LIMIT);
    });

    test("executeJoinGuildByInviteCode define cookie em nova entrada e alreadyMember", async () => {
        const limiter = new InMemoryRateLimiter();
        const cookiesSet: string[] = [];
        let created = 0;

        const joined = await executeJoinGuildByInviteCode("  abc-123  ", {
            getSession: async () => ({ user: { id: "u-new" } }),
            getClientIp: async () => "198.51.100.1",
            rateLimiter: limiter,
            findGuildByInviteCode: async (code) => {
                expect(code).toBe("ABC-123");
                return { id: "guild-1", name: "Alpha", members: [] };
            },
            createMembership: async (guildId, userId) => {
                expect(guildId).toBe("guild-1");
                expect(userId).toBe("u-new");
                created += 1;
            },
            setCookie: async (guildId) => {
                cookiesSet.push(guildId);
            },
        });
        expect(joined).toEqual({
            success: true,
            guildId: "guild-1",
            guildName: "Alpha",
        });
        expect(created).toBe(1);
        expect(cookiesSet).toEqual(["guild-1"]);

        const existing = await executeJoinGuildByInviteCode("ABC-123", {
            getSession: async () => ({ user: { id: "u-old" } }),
            getClientIp: async () => "198.51.100.2",
            rateLimiter: limiter,
            findGuildByInviteCode: async () => ({
                id: "guild-1",
                name: "Alpha",
                members: [{ user_id: "u-old" }],
            }),
            createMembership: async () => {
                created += 1;
            },
            setCookie: async (guildId) => {
                cookiesSet.push(guildId);
            },
        });
        expect(existing).toEqual({
            success: true,
            alreadyMember: true,
            guildId: "guild-1",
            guildName: "Alpha",
        });
        expect(created).toBe(1);
        expect(cookiesSet).toEqual(["guild-1", "guild-1"]);
    });

    test("executeGetGuildByInviteCode reduz projeção pública e aplica rate-limit por IP", async () => {
        const limiter = new InMemoryRateLimiter();
        let dbLookups = 0;

        const dto = await executeGetGuildByInviteCode("cybe-9f4a2c81e0b3", {
            getClientIp: async () => "192.0.2.1",
            rateLimiter: limiter,
            findGuildByInviteCode: async (code) => {
                dbLookups += 1;
                expect(code).toBe("CYBE-9F4A2C81E0B3");
                return {
                    name: "Cyber Guild",
                    description: "Esquadrão de teste",
                    invite_code: "CYBE-9F4A2C81E0B3",
                    level: 3,
                    equipped_title: "Veteranos",
                    equipped_banner: "Cyber Banner",
                    equipped_emblem: "Escudo",
                    _count: { members: 4, pools: 7 },
                };
            },
        });

        expect(dto).toEqual({
            name: "Cyber Guild",
            description: "Esquadrão de teste",
            inviteCode: "CYBE-9F4A2C81E0B3",
            level: 3,
            equippedTitle: "Veteranos",
            equippedBanner: "Cyber Banner",
            equippedEmblem: "Escudo",
            memberCount: 4,
            poolsCount: 7,
        });
        expect(Object.keys(dto ?? {}).sort()).toEqual([
            "description",
            "equippedBanner",
            "equippedEmblem",
            "equippedTitle",
            "inviteCode",
            "level",
            "memberCount",
            "name",
            "poolsCount",
        ]);
        expect("id" in (dto ?? {})).toBe(false);
        expect("slug" in (dto ?? {})).toBe(false);
        expect("xpPoints" in (dto ?? {})).toBe(false);
        expect("ownerName" in (dto ?? {})).toBe(false);
        expect("ownerImage" in (dto ?? {})).toBe(false);

        // Código inválido/vazio ou longo demais não consulta banco
        const emptyResult = await executeGetGuildByInviteCode("   ", {
            getClientIp: async () => "192.0.2.1",
            rateLimiter: limiter,
            findGuildByInviteCode: async () => {
                dbLookups += 1;
                return null;
            },
        });
        const tooLongResult = await executeGetGuildByInviteCode("A".repeat(33), {
            getClientIp: async () => "192.0.2.1",
            rateLimiter: limiter,
            findGuildByInviteCode: async () => {
                dbLookups += 1;
                return null;
            },
        });
        expect(emptyResult).toBeNull();
        expect(tooLongResult).toBeNull();
        expect(dbLookups).toBe(1);

        // Exaustão das 30 consultas do mesmo IP (já consumiu 3 acima)
        for (let i = 3; i < GUILD_LOOKUP_RATE_LIMIT; i++) {
            await executeGetGuildByInviteCode(`TRY-${i}`, {
                getClientIp: async () => "192.0.2.1",
                rateLimiter: limiter,
                findGuildByInviteCode: async () => {
                    dbLookups += 1;
                    return null;
                },
            });
        }
        const lookupsBeforeBlock = dbLookups;

        const blocked = await executeGetGuildByInviteCode("CYBE-9F4A2C81E0B3", {
            getClientIp: async () => "192.0.2.1",
            rateLimiter: limiter,
            findGuildByInviteCode: async () => {
                dbLookups += 1;
                return null;
            },
        });
        expect(blocked).toBeNull();
        expect(dbLookups).toBe(lookupsBeforeBlock);
    });
});
