import { CredentialsSignin } from "@auth/core/errors";
import { z } from "zod";
import { InMemoryRateLimiter, authRateLimiter, getClientIpFromHeaders } from "./rate-limiter";

export const LOGIN_IP_LIMIT = 10;
export const LOGIN_EMAIL_LIMIT = 5;
export const LOGIN_RATE_LIMIT_WINDOW_SECONDS = 900;
export const CREDENTIALS_RATE_LIMIT_ERROR_CODE = "rate_limited";
export const MAX_RATE_LIMIT_EMAIL_LENGTH = 320;
// Pre-computed bcrypt hash (cost 12, matches BCRYPT_COST) used to equalize timing when user or password is missing.
export const DUMMY_BCRYPT_HASH =
    "$2b$12$tguGAVxdQXk98mhSjQUkteMrO8ZuIzyJrnwWPLV1Bhhjky/mo87o6";

const CredentialsSchema = z.object({
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(6),
});

export class CredentialsRateLimitError extends CredentialsSignin {
    code = CREDENTIALS_RATE_LIMIT_ERROR_CODE;
    readonly scope: "ip" | "email";
    readonly resetSeconds: number;

    constructor(scope: "ip" | "email", resetSeconds: number) {
        super();
        this.scope = scope;
        this.resetSeconds = resetSeconds;
    }
}

export function formatCredentialsRateLimitMessage(
    scope: "ip" | "email",
    resetSeconds: number,
): string {
    const minutes = Math.max(1, Math.ceil(resetSeconds / 60));
    if (scope === "ip") {
        return `Muitas tentativas de login. Tente novamente em ${minutes} minuto${minutes > 1 ? "s" : ""}.`;
    }
    return `Muitas tentativas de login sem sucesso para esta conta. Tente novamente em ${minutes} minuto${minutes > 1 ? "s" : ""}.`;
}

export function enforceCredentialsRateLimit(input: {
    email?: unknown;
    headers?: Pick<Headers, "get"> | null;
    limiter?: InMemoryRateLimiter;
}): { clientIp: string; normalizedEmail: string | null } {
    const limiter = input.limiter ?? authRateLimiter;
    const clientIp = getClientIpFromHeaders(input.headers);

    const ipLimit = limiter.check(
        `login:ip:${clientIp}`,
        LOGIN_IP_LIMIT,
        LOGIN_RATE_LIMIT_WINDOW_SECONDS,
    );
    if (!ipLimit.success) {
        throw new CredentialsRateLimitError("ip", ipLimit.resetSeconds);
    }

    const rawEmail =
        typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const normalizedEmail =
        rawEmail.length >= 1 && rawEmail.length <= MAX_RATE_LIMIT_EMAIL_LENGTH
            ? rawEmail
            : null;

    if (normalizedEmail) {
        const emailLimit = limiter.check(
            `login:email:${normalizedEmail}`,
            LOGIN_EMAIL_LIMIT,
            LOGIN_RATE_LIMIT_WINDOW_SECONDS,
        );
        if (!emailLimit.success) {
            throw new CredentialsRateLimitError("email", emailLimit.resetSeconds);
        }
    }

    return { clientIp, normalizedEmail };
}

export async function authorizeCredentials<TUser extends { password: string | null }>(
    credentials: Record<string, unknown> | undefined,
    request: Pick<Request, "headers"> | undefined,
    deps: {
        findUser: (email: string) => Promise<TUser | null>;
        verifyPassword: (plainPassword: string, hashedPassword: string) => Promise<boolean>;
        limiter?: InMemoryRateLimiter;
    },
): Promise<TUser | null> {
    enforceCredentialsRateLimit({
        email: credentials?.email,
        headers: request?.headers,
        limiter: deps.limiter,
    });

    const parsedCredentials = CredentialsSchema.safeParse(credentials);
    if (parsedCredentials.success) {
        const { email, password } = parsedCredentials.data;
        const user = await deps.findUser(email);
        const targetHash = user?.password ?? DUMMY_BCRYPT_HASH;
        const passwordsMatch = await deps.verifyPassword(password, targetHash);

        if (user && user.password && passwordsMatch) {
            return user;
        }
    }

    return null;
}
