import bcrypt from "bcryptjs";
import {
    BCRYPT_COST,
    REGISTER_CONFLICT_ERROR_MESSAGE,
    REGISTER_SUCCESS_MESSAGE,
    RegisterSchema,
    type RegisterActionState,
    getUniqueConstraintConflictMessage,
    isPrismaUniqueConstraintError,
} from "./auth-validation";
import { DUMMY_BCRYPT_HASH } from "./credentials-rate-limit";
import type { InMemoryRateLimiter } from "./rate-limiter";

export const REGISTER_RATE_LIMIT = 5;
export const REGISTER_RATE_LIMIT_WINDOW_SECONDS = 900;

export interface RegisterUserDeps {
    getClientIp: () => Promise<string>;
    limiter: Pick<InMemoryRateLimiter, "check">;
    findExistingUser: (params: { email: string; username: string }) => Promise<{ id: string } | null>;
    createUser: (data: { username: string; email: string; password: string }) => Promise<unknown>;
    hashPassword?: (password: string) => Promise<string>;
    verifyDummyPassword?: (password: string) => Promise<boolean>;
    logError?: (message: string, error: unknown) => void;
}

export async function registerUserAccount(
    rawInput: Record<string, unknown>,
    deps: RegisterUserDeps,
): Promise<RegisterActionState> {
    const clientIp = await deps.getClientIp();

    const rateLimit = deps.limiter.check(
        `register:ip:${clientIp}`,
        REGISTER_RATE_LIMIT,
        REGISTER_RATE_LIMIT_WINDOW_SECONDS,
    );
    if (!rateLimit.success) {
        const minutes = Math.max(1, Math.ceil(rateLimit.resetSeconds / 60));
        return {
            status: "error",
            message: `Muitas tentativas de cadastro. Tente novamente em ${minutes} minuto${minutes > 1 ? "s" : ""}.`,
        };
    }

    const validatedFields = RegisterSchema.safeParse(rawInput);
    if (!validatedFields.success) {
        return {
            status: "error",
            message:
                validatedFields.error.issues[0]?.message ||
                "Campos inválidos. Verifique os dados informados.",
        };
    }

    const { email, password, username } = validatedFields.data;
    const hashPassword = deps.hashPassword ?? ((plain: string) => bcrypt.hash(plain, BCRYPT_COST));
    const verifyDummyPassword =
        deps.verifyDummyPassword ?? ((plain: string) => bcrypt.compare(plain, DUMMY_BCRYPT_HASH));
    const logError = deps.logError ?? console.error;

    try {
        const existingUser = await deps.findExistingUser({ email, username });

        if (existingUser) {
            await verifyDummyPassword(password);
            return { status: "error", message: REGISTER_CONFLICT_ERROR_MESSAGE };
        }

        const hashedPassword = await hashPassword(password);
        await deps.createUser({
            username,
            email,
            password: hashedPassword,
        });
    } catch (error) {
        if (isPrismaUniqueConstraintError(error)) {
            return {
                status: "error",
                message: getUniqueConstraintConflictMessage(error, "register"),
            };
        }
        logError("Registration error:", error);
        return {
            status: "error",
            message: "Não foi possível concluir o cadastro. Tente novamente.",
        };
    }

    return { status: "success", message: REGISTER_SUCCESS_MESSAGE };
}
