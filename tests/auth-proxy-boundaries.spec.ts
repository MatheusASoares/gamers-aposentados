import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
import {
    authConfig,
    matchesRoutePrefix,
    resolveSafeRedirectUrl,
    sanitizeCallbackUrl,
} from "../src/auth.config";

const require = createRequire(import.meta.url);
const { getMiddlewareMatchers } = require("next/dist/build/analysis/get-page-static-info") as {
    getMiddlewareMatchers: (
        matcher: string[],
        nextConfig: Record<string, unknown>,
    ) => Array<{ regexp: string; originalSource: string }>;
};

function readProxyMatcherFromSource(): string[] {
    const filePath = path.join(process.cwd(), "src/proxy.ts");
    const sourceText = fs.readFileSync(filePath, "utf-8");
    const sourceFile = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true);
    const matchers: string[] = [];

    function visit(node: ts.Node) {
        if (
            ts.isPropertyAssignment(node) &&
            ts.isIdentifier(node.name) &&
            node.name.text === "matcher" &&
            ts.isArrayLiteralExpression(node.initializer)
        ) {
            for (const element of node.initializer.elements) {
                if (ts.isStringLiteral(element) || ts.isNoSubstitutionTemplateLiteral(element)) {
                    matchers.push(element.text);
                }
            }
        }
        ts.forEachChild(node, visit);
    }

    visit(sourceFile);
    return matchers;
}

const BASE_ORIGIN = "http://localhost:3000";

type AuthorizedParams = Parameters<typeof authConfig.callbacks.authorized>[0];

function makeNextUrl(path: string): AuthorizedParams["request"]["nextUrl"] {
    return new URL(path, BASE_ORIGIN) as unknown as AuthorizedParams["request"]["nextUrl"];
}

function callAuthorized(path: string, isLoggedIn: boolean) {
    return authConfig.callbacks.authorized({
        auth: isLoggedIn ? ({ user: { id: "user-1" }, expires: "2027-01-01T00:00:00.000Z" } as AuthorizedParams["auth"]) : null,
        request: { nextUrl: makeNextUrl(path) } as AuthorizedParams["request"],
    });
}

test.describe("A5 — Proxy matcher, fronteiras de segmento e sanitização de callbackUrl", () => {
    test("proxy.ts matcher captura todas as rotas /api/* (inclusive com extensão de mídia) e isenta assets estáticos públicos", () => {
        const matchers = getMiddlewareMatchers(readProxyMatcherFromSource(), {});
        expect(matchers.length).toBeGreaterThanOrEqual(2);

        const matchesProxy = (pathname: string) =>
            matchers.some((entry) => new RegExp(entry.regexp).test(pathname));

        const mustCapture = [
            "/api",
            "/api/",
            "/api/upload",
            "/api/qualquer-coisa/x.png",
            "/api/qualquer-coisa/x.svg",
            "/api/auth/session",
            "/api/auth-admin",
            "/login-admin",
            "/quests",
            "/_next/static-admin",
            "/favicon.ico-admin",
            "/site.webmanifest-admin",
        ];

        for (const pathname of mustCapture) {
            expect(matchesProxy(pathname), `Esperava que proxy capturasse ${pathname}`).toBe(true);
        }

        const mustExempt = [
            "/_next/static/chunks/main.js",
            "/_next/image",
            "/favicon.ico",
            "/site.webmanifest",
            "/logo.png",
            "/images/banner.webp",
            "/videos/clip.mp4",
        ];

        for (const pathname of mustExempt) {
            expect(matchesProxy(pathname), `Esperava que proxy isentasse ${pathname}`).toBe(false);
        }
    });

    test("matchesRoutePrefix respeita fronteira de segmento", () => {
        expect(matchesRoutePrefix("/login", "/login")).toBe(true);
        expect(matchesRoutePrefix("/login/", "/login")).toBe(true);
        expect(matchesRoutePrefix("/login/callback", "/login")).toBe(true);
        expect(matchesRoutePrefix("/register", "/register")).toBe(true);
        expect(matchesRoutePrefix("/builds-lottery", "/builds-lottery")).toBe(true);
        expect(matchesRoutePrefix("/builds-lottery/123", "/builds-lottery")).toBe(true);
        expect(matchesRoutePrefix("/api", "/api")).toBe(true);
        expect(matchesRoutePrefix("/api/qualquer-coisa/x.png", "/api")).toBe(true);
        expect(matchesRoutePrefix("/api/auth", "/api/auth")).toBe(true);
        expect(matchesRoutePrefix("/api/auth/session", "/api/auth")).toBe(true);

        expect(matchesRoutePrefix("/login-admin", "/login")).toBe(false);
        expect(matchesRoutePrefix("/login2", "/login")).toBe(false);
        expect(matchesRoutePrefix("/register-admin", "/register")).toBe(false);
        expect(matchesRoutePrefix("/builds-lottery-admin", "/builds-lottery")).toBe(false);
        expect(matchesRoutePrefix("/api-docs", "/api")).toBe(false);
        expect(matchesRoutePrefix("/api/auth-admin", "/api/auth")).toBe(false);
        expect(matchesRoutePrefix("/api/authorization", "/api/auth")).toBe(false);
    });

    test("sanitizeCallbackUrl e resolveSafeRedirectUrl rejeitam //, URLs externas, backslashes e caracteres de controle", () => {
        expect(sanitizeCallbackUrl("/")).toBe("/");
        expect(sanitizeCallbackUrl("/quests")).toBe("/quests");
        expect(sanitizeCallbackUrl("/quests?tab=1&page=2#top")).toBe("/quests?tab=1&page=2#top");

        const rejectedRelative = [
            null,
            undefined,
            "",
            "   ",
            "//evil.com",
            "///evil.com",
            "/\\evil.com",
            "\\evil.com",
            "https://evil.com",
            "http://localhost:3000/quests",
            "javascript:alert(1)",
            "data:text/html,hi",
            " //evil.com",
            "/quests\r\nSet-Cookie:a=1",
            "/quests\u0000",
        ];

        for (const value of rejectedRelative) {
            expect(sanitizeCallbackUrl(value), `Esperava rejeitar ${String(value)}`).toBeNull();
        }

        const baseUrl = "https://gamers.example.com";
        expect(resolveSafeRedirectUrl("/quests?a=1", baseUrl)).toBe("https://gamers.example.com/quests?a=1");
        expect(resolveSafeRedirectUrl("https://gamers.example.com/quests?a=1", baseUrl)).toBe(
            "https://gamers.example.com/quests?a=1",
        );

        const rejectedRedirects = [
            "https://evil.com",
            "http://gamers.example.com/quests",
            "//evil.com",
            "/\\evil.com",
            "javascript:alert(1)",
            "https://gamers.example.com.evil.com/",
            "/quests\r\nX-Test:1",
        ];

        for (const value of rejectedRedirects) {
            expect(resolveSafeRedirectUrl(value, baseUrl), `Esperava fallback para ${value}`).toBe(
                "https://gamers.example.com/",
            );
        }
    });

    test("callbacks.authorized protege /api/qualquer-coisa/x.png, /api/auth-admin e rotas com prefixo enganoso", async () => {
        const apiMediaRes = callAuthorized("/api/qualquer-coisa/x.png", false);
        expect(apiMediaRes).toBeInstanceOf(Response);
        expect((apiMediaRes as Response).status).toBe(401);
        expect(await (apiMediaRes as Response).json()).toEqual({ error: "Unauthorized" });

        const apiAuthAdminRes = callAuthorized("/api/auth-admin", false);
        expect(apiAuthAdminRes).toBeInstanceOf(Response);
        expect((apiAuthAdminRes as Response).status).toBe(401);

        const apiAuth2Res = callAuthorized("/api/auth2", false);
        expect(apiAuth2Res).toBeInstanceOf(Response);
        expect((apiAuth2Res as Response).status).toBe(401);

        expect(callAuthorized("/api/auth/session", false)).toBe(true);
        expect(callAuthorized("/login", false)).toBe(true);
        expect(callAuthorized("/register", false)).toBe(true);
        expect(callAuthorized("/builds-lottery", false)).toBe(true);
        expect(callAuthorized("/builds-lottery/round-1", false)).toBe(true);
        expect(callAuthorized("/", false)).toBe(true);
        expect(callAuthorized("/favicon.ico", false)).toBe(true);
        expect(callAuthorized("/site.webmanifest", false)).toBe(true);

        for (const protectedPath of [
            "/login-admin",
            "/login-admin?tab=security",
            "/register-admin",
            "/builds-lottery-admin",
            "/api-docs",
        ]) {
            const res = callAuthorized(protectedPath, false);
            expect(res, `Esperava redirect para ${protectedPath}`).toBeInstanceOf(Response);
            const response = res as Response;
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBe(
                `${BASE_ORIGIN}/login?callbackUrl=${encodeURIComponent(protectedPath)}`,
            );
        }
    });

    test("callbacks.authorized descarta callbackUrl inválido/externo e callbacks.redirect bloqueia open redirect", async () => {
        const evilLogin = callAuthorized("/login?callbackUrl=https://evil.com&error=OAuthAccountNotLinked", false);
        expect(evilLogin).toBeInstanceOf(Response);
        expect((evilLogin as Response).headers.get("location")).toBe(
            `${BASE_ORIGIN}/login?error=OAuthAccountNotLinked`,
        );

        for (const dirtyPath of [
            "/login?callbackUrl=//evil.com",
            "/register?callbackUrl=/\\evil.com",
            "/login?callbackUrl=/login",
        ]) {
            const res = callAuthorized(dirtyPath, false);
            expect(res, `Esperava limpeza de callbackUrl para ${dirtyPath}`).toBeInstanceOf(Response);
            const location = new URL((res as Response).headers.get("location") ?? "");
            expect(location.searchParams.has("callbackUrl")).toBe(false);
        }

        expect(callAuthorized("/login?callbackUrl=/quests", false)).toBe(true);

        expect(callAuthorized("/api/qualquer-coisa/x.png", true)).toBe(true);

        const loggedInLogin = callAuthorized("/login", true);
        expect(loggedInLogin).toBeInstanceOf(Response);
        expect((loggedInLogin as Response).headers.get("location")).toBe(`${BASE_ORIGIN}/`);

        const loggedInEvil = callAuthorized("/login?callbackUrl=https://evil.com", true);
        expect(loggedInEvil).toBeInstanceOf(Response);
        expect((loggedInEvil as Response).headers.get("location")).toBe(`${BASE_ORIGIN}/`);

        const loggedInProtocolRel = callAuthorized("/login?callbackUrl=//evil.com", true);
        expect(loggedInProtocolRel).toBeInstanceOf(Response);
        expect((loggedInProtocolRel as Response).headers.get("location")).toBe(`${BASE_ORIGIN}/`);

        const loggedInSafe = callAuthorized("/login?callbackUrl=/quests?tab=1", true);
        expect(loggedInSafe).toBeInstanceOf(Response);
        expect((loggedInSafe as Response).headers.get("location")).toBe(`${BASE_ORIGIN}/quests?tab=1`);

        expect(
            await authConfig.callbacks.redirect({ url: "/quests?tab=1", baseUrl: BASE_ORIGIN }),
        ).toBe(`${BASE_ORIGIN}/quests?tab=1`);
        expect(
            await authConfig.callbacks.redirect({ url: `${BASE_ORIGIN}/profile`, baseUrl: BASE_ORIGIN }),
        ).toBe(`${BASE_ORIGIN}/profile`);
        expect(
            await authConfig.callbacks.redirect({ url: "https://evil.com", baseUrl: BASE_ORIGIN }),
        ).toBe(`${BASE_ORIGIN}/`);
        expect(
            await authConfig.callbacks.redirect({ url: "//evil.com", baseUrl: BASE_ORIGIN }),
        ).toBe(`${BASE_ORIGIN}/`);
    });
});
