import type { NextAuthConfig } from "next-auth";

export const authConfig = {
    pages: {
        signIn: "/login",
    },
    callbacks: {
        authorized({ auth, request: { nextUrl } }) {
            const isLoggedIn = !!auth?.user;
            const isAuthRoute =
                nextUrl.pathname.startsWith("/login") || nextUrl.pathname.startsWith("/register");
            const isApiRoute = nextUrl.pathname.startsWith("/api");
            const isAuthApiRoute = nextUrl.pathname.startsWith("/api/auth");
            const isHomeRoute = nextUrl.pathname === "/";
            const isPublicRoute =
                isAuthRoute ||
                (isApiRoute && isAuthApiRoute) ||
                isHomeRoute ||
                nextUrl.pathname.startsWith("/builds-lottery") ||
                nextUrl.pathname === "/site.webmanifest" ||
                nextUrl.pathname === "/favicon.ico";

            if (!isPublicRoute) {
                // Se a rota não for pública e o usuário não estiver logado, bloqueia
                if (isLoggedIn) return true;

                // Se for uma rota de API, retorna JSON 401 em vez de redirecionar para HTML
                if (isApiRoute) {
                    return Response.json({ error: "Unauthorized" }, { status: 401 });
                }
                return false; // Vai ser redirecionado para /login
            } else if (isLoggedIn && isAuthRoute) {
                // Se já está logado e tenta acessar login/register, redireciona para home
                return Response.redirect(new URL("/", nextUrl));
            }
            return true;
        },
        async session({ session, token }) {
            if (token.sub && session.user) {
                session.user.id = token.sub;
                if (token.name !== undefined) session.user.name = (token.name as string | null) ?? session.user.name;
                session.user.username = token.username as string;
                session.user.role = (token.role as "GUILD_MASTER" | "MEMBER") || "MEMBER";
                session.user.notice_board_tokens = typeof token.notice_board_tokens === "number" ? token.notice_board_tokens : 2;
                session.user.ai_cooldown_until = token.ai_cooldown_until as string | Date | null;
                session.user.image = (token.image as string) ?? session.user.image;
                session.user.email = (token.email as string) ?? session.user.email;
                session.user.equipped_frame = token.equipped_frame as string | null;
                session.user.equipped_title = token.equipped_title as string | null;
                session.user.equipped_banner = token.equipped_banner as string | null;
                session.user.equipped_theme = (token.equipped_theme as string) || "cyberpunk";
            }
            return session;
        },
        async jwt({ token, user }) {
            if (user) {
                token.sub = user.id;
                token.name = user.name;
                token.username = user.username;
                token.role = user.role || "MEMBER";
                token.notice_board_tokens = typeof user.notice_board_tokens === "number" ? user.notice_board_tokens : 2;
                token.ai_cooldown_until = user.ai_cooldown_until || null;
                token.image = user.image;
                token.email = user.email;
                token.equipped_frame = user.equipped_frame || null;
                token.equipped_title = user.equipped_title || null;
                token.equipped_banner = user.equipped_banner || null;
                token.equipped_theme = user.equipped_theme || "cyberpunk";
            }
            return token;
        },
    },
    providers: [], // Providers added in auth.ts
} satisfies NextAuthConfig;
