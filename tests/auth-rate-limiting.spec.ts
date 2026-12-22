import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
    InMemoryRateLimiter,
    authRateLimiter,
    getClientIpFromHeaders,
} from "../src/lib/rate-limiter";
import {
    CREDENTIALS_RATE_LIMIT_ERROR_CODE,
    CredentialsRateLimitError,
    LOGIN_EMAIL_LIMIT,
    LOGIN_IP_LIMIT,
    authorizeCredentials,
    formatCredentialsRateLimitMessage,
} from "../src/lib/credentials-rate-limit";

test.describe("Security: Authentication Rate Limiting & Brute Force Defense (Audit 2.4 / CWE-307)", () => {
    test.beforeEach(() => {
        // Clear all rate limiting state before each test
        authRateLimiter.reset();
    });

    test("1. Sliding Window allows requests within the configured threshold", () => {
        const limiter = new InMemoryRateLimiter();
        const key = "test:ip:192.168.1.100";
        const limit = 5;
        const windowSeconds = 60;

        for (let i = 1; i <= limit; i++) {
            const res = limiter.check(key, limit, windowSeconds);
            expect(res.success).toBe(true);
            expect(res.remaining).toBe(limit - i);
            expect(res.resetSeconds).toBe(windowSeconds);
        }
    });

    test("2. Sliding Window blocks requests once the limit is exceeded", () => {
        const limiter = new InMemoryRateLimiter();
        const key = "test:ip:10.0.0.1";
        const limit = 3;
        const windowSeconds = 60;

        // Consume all quota
        for (let i = 0; i < limit; i++) {
            const res = limiter.check(key, limit, windowSeconds);
            expect(res.success).toBe(true);
        }

        // 4th attempt should be blocked
        const blockedRes = limiter.check(key, limit, windowSeconds);
        expect(blockedRes.success).toBe(false);
        expect(blockedRes.remaining).toBe(0);
        expect(blockedRes.resetSeconds).toBeGreaterThan(0);
        expect(blockedRes.resetSeconds).toBeLessThanOrEqual(windowSeconds);
    });

    test("3. Independent tracking across distinct IP addresses (No cross-talk)", () => {
        const limiter = new InMemoryRateLimiter();
        const limit = 2;
        const windowSeconds = 60;

        const ipA = "test:ip:1.1.1.1";
        const ipB = "test:ip:2.2.2.2";

        // Exhaust IP A
        limiter.check(ipA, limit, windowSeconds);
        limiter.check(ipA, limit, windowSeconds);
        expect(limiter.check(ipA, limit, windowSeconds).success).toBe(false);

        // IP B should still be completely unblocked
        const resB1 = limiter.check(ipB, limit, windowSeconds);
        expect(resB1.success).toBe(true);
        expect(resB1.remaining).toBe(1);

        const resB2 = limiter.check(ipB, limit, windowSeconds);
        expect(resB2.success).toBe(true);
        expect(resB2.remaining).toBe(0);

        // Now IP B is also exhausted
        expect(limiter.check(ipB, limit, windowSeconds).success).toBe(false);
    });

    test("4. Dual-Key Protection: Email and IP limits operate independently", () => {
        const ipKey = "login:ip:192.168.0.50";
        const emailA = "login:email:victim_a@example.com";
        const emailB = "login:email:victim_b@example.com";

        // IP Limit: 10, Email Limit: 5
        const ipLimit = 10;
        const emailLimit = 5;
        const windowSeconds = 900;

        // Target Email A 5 times (Credential stuffing against single account)
        for (let i = 0; i < emailLimit; i++) {
            authRateLimiter.check(ipKey, ipLimit, windowSeconds);
            const emailRes = authRateLimiter.check(emailA, emailLimit, windowSeconds);
            expect(emailRes.success).toBe(true);
        }

        // Email A is now rate-limited
        const emailABlocked = authRateLimiter.check(emailA, emailLimit, windowSeconds);
        expect(emailABlocked.success).toBe(false);

        // Attacker switches to Email B from the same IP:
        // Email B quota is fresh (0/5 used)
        const emailBRes = authRateLimiter.check(emailB, emailLimit, windowSeconds);
        expect(emailBRes.success).toBe(true);

        // However, IP count has already accumulated 5 attempts
        const currentIpRes = authRateLimiter.check(ipKey, ipLimit, windowSeconds);
        expect(currentIpRes.success).toBe(true);
        // After 5 previous + 1 current = 6 attempts used, 4 remaining out of 10
        expect(currentIpRes.remaining).toBe(4);
    });

    test("5. Reset clears single key or entire cache cleanly", () => {
        const limiter = new InMemoryRateLimiter();
        const keyA = "test:reset:userA";
        const keyB = "test:reset:userB";

        limiter.check(keyA, 1, 60);
        limiter.check(keyB, 1, 60);

        expect(limiter.check(keyA, 1, 60).success).toBe(false);
        expect(limiter.check(keyB, 1, 60).success).toBe(false);

        // Reset only keyA
        limiter.reset(keyA);
        expect(limiter.check(keyA, 1, 60).success).toBe(true);
        // keyB remains blocked
        expect(limiter.check(keyB, 1, 60).success).toBe(false);

        // Reset all
        limiter.reset();
        expect(limiter.check(keyB, 1, 60).success).toBe(true);
    });

    test("6. Sliding Window expiration permits requests after window elapses and prune cleans stale records", async () => {
        const limiter = new InMemoryRateLimiter();
        const key = "test:sliding:aging";
        const limit = 1;
        const windowSeconds = 1; // 1 second window

        expect(limiter.check(key, limit, windowSeconds).success).toBe(true);
        expect(limiter.check(key, limit, windowSeconds).success).toBe(false);

        // Wait for window to expire (1.1s)
        await new Promise((resolve) => setTimeout(resolve, 1100));

        // After window expiry, request succeeds
        const retryRes = limiter.check(key, limit, windowSeconds);
        expect(retryRes.success).toBe(true);

        // Pruning with simulated future (> 1 hour) cleans up records
        limiter.prune(Date.now() + 4000 * 1000);
        // Next check starts with completely fresh empty record
        expect(limiter.check("fresh-key", limit, windowSeconds).success).toBe(true);
    });

    test("7. authorizeCredentials blocks after 5 invalid attempts for the same email (normalized) across rotating IPs", async () => {
        const limiter = new InMemoryRateLimiter();
        let findUserCalls = 0;
        let verifyPasswordCalls = 0;

        const findUser = async () => {
            findUserCalls++;
            return { id: "u1", email: "victim@example.com", password: "hashed-password" };
        };
        const verifyPassword = async () => {
            verifyPasswordCalls++;
            return false;
        };

        const emailVariants = [
            "victim@example.com",
            "  VICTIM@example.com ",
            "Victim@EXAMPLE.com",
            " victim@Example.Com",
            "VICTIM@EXAMPLE.COM",
        ];

        for (let i = 0; i < LOGIN_EMAIL_LIMIT; i++) {
            const headers = new Headers({ "x-real-ip": `198.51.100.${i + 1}` });
            const result = await authorizeCredentials(
                { email: emailVariants[i], password: "wrong-password" },
                { headers },
                { findUser, verifyPassword, limiter },
            );
            expect(result).toBeNull();
        }

        expect(findUserCalls).toBe(LOGIN_EMAIL_LIMIT);
        expect(verifyPasswordCalls).toBe(LOGIN_EMAIL_LIMIT);

        let caught: unknown;
        try {
            await authorizeCredentials(
                { email: "  victim@example.com  ", password: "wrong-password" },
                { headers: new Headers({ "x-real-ip": "198.51.100.99" }) },
                { findUser, verifyPassword, limiter },
            );
        } catch (error) {
            caught = error;
        }

        expect(caught).toBeInstanceOf(CredentialsRateLimitError);
        const rateError = caught as CredentialsRateLimitError;
        expect(rateError.code).toBe(CREDENTIALS_RATE_LIMIT_ERROR_CODE);
        expect(rateError.scope).toBe("email");
        expect(rateError.resetSeconds).toBeGreaterThan(0);

        // Must short-circuit before hitting DB or bcrypt on blocked attempt
        expect(findUserCalls).toBe(LOGIN_EMAIL_LIMIT);
        expect(verifyPasswordCalls).toBe(LOGIN_EMAIL_LIMIT);
    });

    test("8. authorizeCredentials blocks after 10 attempts from the same IP across distinct emails", async () => {
        const limiter = new InMemoryRateLimiter();
        let findUserCalls = 0;
        let verifyPasswordCalls = 0;
        const headers = new Headers({ "x-vercel-forwarded-for": "203.0.113.10, 10.0.0.1" });

        const findUser = async () => {
            findUserCalls++;
            return null;
        };
        const verifyPassword = async () => {
            verifyPasswordCalls++;
            return false;
        };

        for (let i = 0; i < LOGIN_IP_LIMIT; i++) {
            const result = await authorizeCredentials(
                { email: `user${i}@example.com`, password: "wrong-password" },
                { headers },
                { findUser, verifyPassword, limiter },
            );
            expect(result).toBeNull();
        }

        expect(findUserCalls).toBe(LOGIN_IP_LIMIT);
        expect(verifyPasswordCalls).toBe(LOGIN_IP_LIMIT);

        let caught: unknown;
        try {
            await authorizeCredentials(
                { email: "user999@example.com", password: "wrong-password" },
                { headers },
                { findUser, verifyPassword, limiter },
            );
        } catch (error) {
            caught = error;
        }

        expect(caught).toBeInstanceOf(CredentialsRateLimitError);
        const rateError = caught as CredentialsRateLimitError;
        expect(rateError.code).toBe(CREDENTIALS_RATE_LIMIT_ERROR_CODE);
        expect(rateError.scope).toBe("ip");
        expect(findUserCalls).toBe(LOGIN_IP_LIMIT);
        expect(verifyPasswordCalls).toBe(LOGIN_IP_LIMIT);
    });

    test("9. Safe fallback without proxy headers or with malformed/spoofed IPs and valid header priority", async () => {
        expect(getClientIpFromHeaders(undefined)).toBe("unknown");
        expect(getClientIpFromHeaders(null)).toBe("unknown");
        expect(getClientIpFromHeaders(new Headers())).toBe("unknown");
        expect(getClientIpFromHeaders(new Headers({ "x-real-ip": "not-an-ip!!" }))).toBe("unknown");
        expect(getClientIpFromHeaders(new Headers({ "x-real-ip": "a".repeat(60) }))).toBe("unknown");

        // Header priority: x-vercel-forwarded-for > cf-connecting-ip > x-real-ip > last valid x-forwarded-for
        expect(
            getClientIpFromHeaders(
                new Headers({
                    "x-vercel-forwarded-for": "203.0.113.1, 10.0.0.2",
                    "cf-connecting-ip": "203.0.113.2",
                    "x-real-ip": "203.0.113.3",
                    "x-forwarded-for": "203.0.113.4, 203.0.113.5",
                }),
            ),
        ).toBe("203.0.113.1");
        expect(
            getClientIpFromHeaders(
                new Headers({
                    "cf-connecting-ip": "2001:db8::1",
                    "x-real-ip": "203.0.113.3",
                    "x-forwarded-for": "203.0.113.4",
                }),
            ),
        ).toBe("2001:db8::1");
        expect(
            getClientIpFromHeaders(
                new Headers({
                    "x-real-ip": "203.0.113.3",
                    "x-forwarded-for": "203.0.113.4",
                }),
            ),
        ).toBe("203.0.113.3");
        expect(
            getClientIpFromHeaders(
                new Headers({
                    "x-forwarded-for": "198.51.100.1, 203.0.113.5, garbage",
                }),
            ),
        ).toBe("203.0.113.5");

        // Without request headers, both email (5) and fallback "unknown" IP (10) limits remain active
        const limiter = new InMemoryRateLimiter();
        for (let i = 0; i < LOGIN_EMAIL_LIMIT; i++) {
            await authorizeCredentials(
                { email: "no-headers@example.com", password: "wrong-password" },
                undefined,
                {
                    findUser: async () => null,
                    verifyPassword: async () => false,
                    limiter,
                },
            );
        }

        await expect(
            authorizeCredentials(
                { email: "no-headers@example.com", password: "wrong-password" },
                undefined,
                {
                    findUser: async () => null,
                    verifyPassword: async () => false,
                    limiter,
                },
            ),
        ).rejects.toBeInstanceOf(CredentialsRateLimitError);

        // The 6th attempt above already consumed 1 more IP slot before hitting the email limit.
        // Consume remaining 4 IP attempts with distinct emails under fallback "unknown".
        for (let i = 0; i < LOGIN_IP_LIMIT - (LOGIN_EMAIL_LIMIT + 1); i++) {
            await authorizeCredentials(
                { email: `fallback${i}@example.com`, password: "wrong-password" },
                { headers: new Headers() },
                {
                    findUser: async () => null,
                    verifyPassword: async () => false,
                    limiter,
                },
            );
        }

        let ipBlocked: unknown;
        try {
            await authorizeCredentials(
                { email: "fallback-final@example.com", password: "wrong-password" },
                { headers: new Headers() },
                {
                    findUser: async () => null,
                    verifyPassword: async () => false,
                    limiter,
                },
            );
        } catch (error) {
            ipBlocked = error;
        }
        expect(ipBlocked).toBeInstanceOf(CredentialsRateLimitError);
        expect((ipBlocked as CredentialsRateLimitError).scope).toBe("ip");
    });

    test("10. formatCredentialsRateLimitMessage handles singular/plural and single authorize consumes 1 quota per key", async () => {
        expect(formatCredentialsRateLimitMessage("ip", 60)).toBe(
            "Muitas tentativas de login. Tente novamente em 1 minuto.",
        );
        expect(formatCredentialsRateLimitMessage("ip", 121)).toBe(
            "Muitas tentativas de login. Tente novamente em 3 minutos.",
        );
        expect(formatCredentialsRateLimitMessage("email", 10)).toBe(
            "Muitas tentativas de login sem sucesso para esta conta. Tente novamente em 1 minuto.",
        );
        expect(formatCredentialsRateLimitMessage("email", 900)).toBe(
            "Muitas tentativas de login sem sucesso para esta conta. Tente novamente em 15 minutos.",
        );

        const limiter = new InMemoryRateLimiter();
        const headers = new Headers({ "x-real-ip": "192.0.2.55" });
        await authorizeCredentials(
            { email: "quota@example.com", password: "wrong-password" },
            { headers },
            {
                findUser: async () => null,
                verifyPassword: async () => false,
                limiter,
            },
        );

        // Next check shows exactly 1 attempt consumed on IP (10 -> 2nd leaves 8) and email (5 -> 2nd leaves 3)
        expect(limiter.check("login:ip:192.0.2.55", LOGIN_IP_LIMIT, 900).remaining).toBe(
            LOGIN_IP_LIMIT - 2,
        );
        expect(limiter.check("login:email:quota@example.com", LOGIN_EMAIL_LIMIT, 900).remaining).toBe(
            LOGIN_EMAIL_LIMIT - 2,
        );
    });

    test("11. Credentials.authorize() wires authorizeCredentials with authRateLimiter and authenticate() does not double-count (C2/M3)", () => {
        const authSrc = fs.readFileSync(path.join(process.cwd(), "src/auth.ts"), "utf8");
        const actionsSrc = fs.readFileSync(
            path.join(process.cwd(), "src/app/lib/actions.ts"),
            "utf8",
        );

        const authorizeStart = authSrc.indexOf("async authorize(credentials, request)");
        expect(authorizeStart).toBeGreaterThan(-1);
        const authorizeBlock = authSrc.slice(authorizeStart);
        expect(authorizeBlock).toContain("authorizeCredentials(credentials, request,");
        expect(authorizeBlock).toContain("limiter: authRateLimiter");

        const authenticateStart = actionsSrc.indexOf("export async function authenticate(");
        const handleSignOutStart = actionsSrc.indexOf("export async function handleSignOut(");
        expect(authenticateStart).toBeGreaterThan(-1);
        expect(handleSignOutStart).toBeGreaterThan(authenticateStart);

        const authenticateBlock = actionsSrc.slice(authenticateStart, handleSignOutStart);
        expect(authenticateBlock).not.toContain("authRateLimiter.check(");
        expect(authenticateBlock).toContain("CredentialsRateLimitError");
        expect(authenticateBlock).toContain("CREDENTIALS_RATE_LIMIT_ERROR_CODE");
    });
});
