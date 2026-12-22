"use server";

import { signIn, signOut } from "@/auth";
import { AuthError } from "next-auth";
import {
    BCRYPT_COST,
    type RegisterActionState,
} from "@/lib/auth-validation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { authRateLimiter, getClientIp } from "@/lib/rate-limiter";
import {
    CREDENTIALS_RATE_LIMIT_ERROR_CODE,
    CredentialsRateLimitError,
    DUMMY_BCRYPT_HASH,
    LOGIN_RATE_LIMIT_WINDOW_SECONDS,
    formatCredentialsRateLimitMessage,
} from "@/lib/credentials-rate-limit";
import { registerUserAccount } from "@/lib/register-user";

export async function register(
    _prevState: RegisterActionState | undefined,
    formData: FormData,
): Promise<RegisterActionState> {
    return registerUserAccount(Object.fromEntries(formData.entries()), {
        getClientIp,
        limiter: authRateLimiter,
        findExistingUser: ({ email, username }) =>
            prisma.user.findFirst({
                where: {
                    OR: [
                        { email: { equals: email, mode: "insensitive" } },
                        { username: { equals: username, mode: "insensitive" } },
                    ],
                },
                select: { id: true },
            }),
        createUser: ({ username, email, password }) =>
            prisma.user.create({
                data: {
                    username,
                    email,
                    password,
                },
            }),
        hashPassword: (password) => bcrypt.hash(password, BCRYPT_COST),
        verifyDummyPassword: (password) => bcrypt.compare(password, DUMMY_BCRYPT_HASH),
    });
}

export async function authenticate(prevState: string | undefined, formData: FormData) {
    try {
        await signIn("credentials", formData);
    } catch (error) {
        if (error instanceof CredentialsRateLimitError) {
            return formatCredentialsRateLimitMessage(error.scope, error.resetSeconds);
        }
        if (error instanceof AuthError) {
            if (
                error.type === "CredentialsSignin" &&
                "code" in error &&
                error.code === CREDENTIALS_RATE_LIMIT_ERROR_CODE
            ) {
                return formatCredentialsRateLimitMessage("ip", LOGIN_RATE_LIMIT_WINDOW_SECONDS);
            }
            switch (error.type) {
                case "CredentialsSignin":
                    return "E-mail ou senha inválidos.";
                default:
                    return "Algo deu errado. Tente novamente.";
            }
        }
        throw error;
    }
}

export async function handleSignOut() {
    await signOut({ redirectTo: "/" });
}
