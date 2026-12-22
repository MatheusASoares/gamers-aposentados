import type { NextAuthConfig } from "next-auth";

const AUTH_ROUTE_PREFIXES = ["/login", "/register"] as const;
const PUBLIC_PAGE_ROUTE_PREFIXES = ["/builds-lottery"] as const;
const PUBLIC_EXACT_ROUTES = new Set(["/", "/site.webmanifest", "/favicon.ico"]);
const DUMMY_ORIGIN = "http://localhost.invalid";

function hasControlCharacters(value: string): boolean {
    for (let i = 0; i < value.length; i += 1) {
        const code = value.charCodeAt(i);
        if (code <= 0x1f || code === 0x7f) {
            return true;
        }
    }
    return false;
}

export function matchesRoutePrefix(pathname: string, prefix: string): boolean {
    if (!pathname || !prefix) return false;
    const normalizedPrefix = prefix.length > 1 ? prefix.replace(/\/+$/, "") : prefix;
    if (normalizedPrefix === "/") return pathname === "/";
    return pathname === normalizedPrefix || pathname.startsWith(`${normalizedPrefix}/`);
}

function isAuthRoutePath(pathname: string): boolean {
    return AUTH_ROUTE_PREFIXES.some((prefix) => matchesRoutePrefix(pathname, prefix));
}

export function sanitizeCallbackUrl(rawUrl: string | null | undefined): string | null {
    if (typeof rawUrl !== "string" || rawUrl.length === 0) return null;
    if (hasControlCharacters(rawUrl) || rawUrl.includes("\\") || rawUrl !== rawUrl.trim()) {
        return null;
    }
    if (!rawUrl.startsWith("/") || rawUrl.startsWith("//")) return null;

    try {
        const parsed = new URL(rawUrl, DUMMY_ORIGIN);
        if (parsed.origin !== DUMMY_ORIGIN) return null;
        const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
        if (!normalized.startsWith("/") || normalized.startsWith("//")) return null;
        return normalized;
    } catch {
        return null;
    }
}

function isSafeNonAuthCallback(callbackPath: string | null): callbackPath is string {
    if (callbackPath === null) return false;
    const pathnameOnly = callbackPath.split(/[?#]/, 1)[0];
    return !isAuthRoutePath(pathnameOnly);
}

export function resolveSafeRedirectUrl(url: string, baseUrl: string): string {
    let parsedBase: URL;
    try {
        parsedBase = new URL(baseUrl);
    } catch {
        return "/";
    }

    const fallback = `${parsedBase.origin}/`;

    if (
        typeof url !== "string" ||
        url.length === 0 ||
        hasControlCharacters(url) ||
        url.includes("\\") ||
        url !== url.trim()
    ) {
        return fallback;
    }

    if (url.startsWith("/")) {
        const safeRelative = sanitizeCallbackUrl(url);
        return safeRelative ? `${parsedBase.origin}${safeRelative}` : fallback;
    }

    try {
        const parsedTarget = new URL(url);
        if (parsedTarget.protocol !== parsedBase.protocol || parsedTarget.origin !== parsedBase.origin) {
            return fallback;
        }
        const safeRelative = sanitizeCallbackUrl(
            `${parsedTarget.pathname}${parsedTarget.search}${parsedTarget.hash}`,
        );
        return safeRelative ? `${parsedBase.origin}${safeRelative}` : fallback;
    } catch {
        return fallback;
    }
}

function resolveUserHasPassword(user: unknown): boolean | undefined {
    if (!user || typeof user !== "object") {
        return undefined;
    }

    if (typeof (user as { hasPassword?: unknown }).hasPassword === "boolean") {
        return (user as { hasPassword: boolean }).hasPassword;
    }

    if ("password" in user) {
        const rawPassword = (user as { password?: unknown }).password;
        return typeof rawPassword === "string" && rawPassword.length > 0;
    }

    return undefined;
}

export const authConfig = {
    pages: {
        signIn: "/login",
    },
    callbacks: {
        authorized({ auth, request: { nextUrl } }) {
            const isLoggedIn = !!auth?.user;
            const isAuthRoute = isAuthRoutePath(nextUrl.pathname);
            const isApiRoute = matchesRoutePrefix(nextUrl.pathname, "/api");
            const isAuthApiRoute = matchesRoutePrefix(nextUrl.pathname, "/api/auth");
            const isPublicRoute =
                isAuthRoute ||
                isAuthApiRoute ||
                PUBLIC_PAGE_ROUTE_PREFIXES.some((prefix) => matchesRoutePrefix(nextUrl.pathname, prefix)) ||
                PUBLIC_EXACT_ROUTES.has(nextUrl.pathname);

            if (!isPublicRoute) {
                if (isLoggedIn) return true;

                if (isApiRoute) {
                    return Response.json({ error: "Unauthorized" }, { status: 401 });
                }

                const loginUrl = new URL("/login", nextUrl);
                const safeCallback = sanitizeCallbackUrl(`${nextUrl.pathname}${nextUrl.search}`);
                if (isSafeNonAuthCallback(safeCallback) && safeCallback !== "/") {
                    loginUrl.searchParams.set("callbackUrl", safeCallback);
                }
                return Response.redirect(loginUrl);
            }

            if (isAuthRoute && isLoggedIn) {
                const safeCallback = sanitizeCallbackUrl(nextUrl.searchParams.get("callbackUrl"));
                const target = isSafeNonAuthCallback(safeCallback) ? safeCallback : "/";
                return Response.redirect(new URL(target, nextUrl));
            }

            if (isAuthRoute && !isLoggedIn && nextUrl.searchParams.has("callbackUrl")) {
                const safeCallback = sanitizeCallbackUrl(nextUrl.searchParams.get("callbackUrl"));
                if (!isSafeNonAuthCallback(safeCallback)) {
                    const cleanUrl = new URL(nextUrl);
                    cleanUrl.searchParams.delete("callbackUrl");
                    return Response.redirect(cleanUrl);
                }
            }

            return true;
        },
        async redirect({ url, baseUrl }) {
            return resolveSafeRedirectUrl(url, baseUrl);
        },
        async session({ session, token }) {
            if (token?.sub && session.user) {
                session.user.id = token.sub;
                if (token.name !== undefined) {
                    session.user.name = typeof token.name === "string" ? token.name : session.user.name ?? null;
                }
                session.user.username = typeof token.username === "string" ? token.username : null;
                session.user.role = token.role === "GUILD_MASTER" ? "GUILD_MASTER" : "MEMBER";
                session.user.notice_board_tokens = typeof token.notice_board_tokens === "number" ? token.notice_board_tokens : 2;
                session.user.ai_cooldown_until =
                    typeof token.ai_cooldown_until === "string" || token.ai_cooldown_until instanceof Date
                        ? token.ai_cooldown_until
                        : null;
                session.user.xp_points = typeof token.xp_points === "number" ? token.xp_points : 0;
                session.user.level = typeof token.level === "number" ? token.level : 1;
                session.user.image = typeof token.image === "string" ? token.image : (session.user.image ?? null);
                session.user.email = typeof token.email === "string" ? token.email : session.user.email;
                session.user.equipped_frame = typeof token.equipped_frame === "string" ? token.equipped_frame : null;
                session.user.equipped_title = typeof token.equipped_title === "string" ? token.equipped_title : null;
                session.user.equipped_banner = typeof token.equipped_banner === "string" ? token.equipped_banner : null;
                session.user.equipped_theme =
                    typeof token.equipped_theme === "string" && token.equipped_theme.length > 0
                        ? token.equipped_theme
                        : "cyberpunk";
                session.user.hasPassword =
                    typeof token.hasPassword === "boolean" ? token.hasPassword : undefined;
            }
            return session;
        },
        async jwt({ token, user }) {
            if (user) {
                token.sub = user.id;
                token.name = user.name;
                token.username = user.username ?? null;
                token.role = user.role === "GUILD_MASTER" ? "GUILD_MASTER" : "MEMBER";
                token.notice_board_tokens = typeof user.notice_board_tokens === "number" ? user.notice_board_tokens : 2;
                token.ai_cooldown_until =
                    user.ai_cooldown_until instanceof Date
                        ? user.ai_cooldown_until.toISOString()
                        : typeof user.ai_cooldown_until === "string"
                          ? user.ai_cooldown_until
                          : null;
                token.xp_points = typeof user.xp_points === "number" ? user.xp_points : 0;
                token.level = typeof user.level === "number" ? user.level : 1;
                token.image = user.image;
                token.email = user.email;
                token.equipped_frame = user.equipped_frame || null;
                token.equipped_title = user.equipped_title || null;
                token.equipped_banner = user.equipped_banner || null;
                token.equipped_theme = user.equipped_theme || "cyberpunk";
                token.token_version = typeof user.token_version === "number" ? user.token_version : 0;
                const resolvedHasPassword = resolveUserHasPassword(user);
                if (typeof resolvedHasPassword === "boolean") {
                    token.hasPassword = resolvedHasPassword;
                }
                token.lastSyncedAt = Date.now();
            }
            return token;
        },
    },
    providers: [], // Providers added in auth.ts
} satisfies NextAuthConfig;
