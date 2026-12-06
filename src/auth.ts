import NextAuth from "next-auth";
import { authConfig } from "./auth.config";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { hydrateTokenFromDatabase } from "@/lib/jwt-session-sync";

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
        async jwt(params) {
            const baseToken = authConfig.callbacks.jwt
                ? await authConfig.callbacks.jwt(params)
                : params.token;

            // Zero Trust: em trigger === "update", ignora completamente `params.session` do cliente
            // e re-hidrata claims exclusivamente a partir do PostgreSQL.
            if (params.trigger === "update" && baseToken.sub) {
                return hydrateTokenFromDatabase(baseToken);
            }

            return baseToken;
        },
    },
    providers: [
        Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            allowDangerousEmailAccountLinking: true,
        }),
        Credentials({
            async authorize(credentials) {
                const parsedCredentials = z
                    .object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(6) })
                    .safeParse(credentials);

                if (parsedCredentials.success) {
                    const { email, password } = parsedCredentials.data;
                    const user = await getUser(email);
                    if (!user) return null;
                    if (!user.password) return null; // User might exist but set up via OAuth originally (handled elsewhere usually)

                    const passwordsMatch = await bcrypt.compare(password, user.password);
                    if (passwordsMatch) return user;
                }

                console.log("Invalid credentials");
                return null;
            },
        }),
    ],
});
