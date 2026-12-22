import NextAuth from "next-auth";
import { authConfig } from "./auth.config";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { hydrateTokenFromDatabase, shouldSyncJwtWithDatabase } from "@/lib/jwt-session-sync";
import { evaluateGoogleOAuthSignIn } from "@/lib/oauth-account-linking";
import { authorizeCredentials } from "@/lib/credentials-rate-limit";
import { authRateLimiter } from "@/lib/rate-limiter";

// const prisma = new PrismaClient(); // Removed

async function getUser(email: string) {
    try {
        const normalizedEmail = email.toLowerCase().trim();
        const user = await prisma.user.findFirst({
            where: { email: { equals: normalizedEmail, mode: "insensitive" } },
        });
        return user;
    } catch (error) {
        console.error("Failed to fetch user:", error);
        throw new Error("Failed to fetch user.");
    }
}

export const { auth, signIn, signOut, handlers } = NextAuth({
    ...authConfig,
    adapter: PrismaAdapter(prisma),
    session: {
        strategy: "jwt",
        maxAge: 30 * 24 * 60 * 60, // 30 dias de inatividade
        updateAge: 24 * 60 * 60, // renova o token 1x por dia
    },
    callbacks: {
        ...authConfig.callbacks,
        async signIn({ user, account, profile }) {
            if (account?.provider !== "google") {
                return true;
            }

            const rawEmail = (typeof profile?.email === "string" ? profile.email : null) ?? user?.email ?? null;
            const normalizedEmail = rawEmail?.toLowerCase().trim() ?? null;
            const profileEmailVerified = profile?.email_verified === true;
            const providerAccountId = account.providerAccountId;

            if (!normalizedEmail || !profileEmailVerified || !providerAccountId) {
                const decision = evaluateGoogleOAuthSignIn({
                    provider: account.provider,
                    providerAccountId,
                    profileEmail: normalizedEmail,
                    profileEmailVerified,
                    existingUsers: [],
                });
                return decision.allowed ? true : decision.redirectTo;
            }

            try {
                const existingUsers = await prisma.user.findMany({
                    where: {
                        OR: [
                            {
                                accounts: {
                                    some: {
                                        provider: "google",
                                        providerAccountId,
                                    },
                                },
                            },
                            {
                                email: {
                                    equals: normalizedEmail,
                                    mode: "insensitive",
                                },
                            },
                        ],
                    },
                    select: {
                        id: true,
                        email: true,
                        emailVerified: true,
                        password: true,
                        accounts: {
                            where: { provider: "google" },
                            select: {
                                provider: true,
                                providerAccountId: true,
                            },
                        },
                    },
                });

                const decision = evaluateGoogleOAuthSignIn({
                    provider: account.provider,
                    providerAccountId,
                    profileEmail: normalizedEmail,
                    profileEmailVerified,
                    existingUsers,
                });

                return decision.allowed ? true : decision.redirectTo;
            } catch (error) {
                console.error("Failed to verify Google OAuth account linking policy:", error);
                return false;
            }
        },
        async jwt(params) {
            const baseToken = authConfig.callbacks.jwt
                ? await authConfig.callbacks.jwt(params)
                : params.token;

            if (!baseToken || !baseToken.sub) {
                return null;
            }

            if (params.user) {
                return baseToken;
            }

            // Zero Trust: em trigger === "update" ou expiração do intervalo de revalidação,
            // ignora payload de sessão do cliente e re-hidrata claims exclusivamente do PostgreSQL (fail-closed).
            if (params.trigger === "update" || shouldSyncJwtWithDatabase(baseToken, params.trigger)) {
                return hydrateTokenFromDatabase(baseToken);
            }

            return baseToken;
        },
    },
    providers: [
        Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
        }),
        Credentials({
            async authorize(credentials, request) {
                const authenticatedUser = await authorizeCredentials(credentials, request, {
                    findUser: getUser,
                    verifyPassword: bcrypt.compare,
                    limiter: authRateLimiter,
                });

                if (!authenticatedUser) {
                    return null;
                }

                const { password, ...safeUser } = authenticatedUser;
                return {
                    ...safeUser,
                    hasPassword: Boolean(password),
                };
            },
        }),
    ],
});
