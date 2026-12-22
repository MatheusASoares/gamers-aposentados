import { z } from "zod";

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
export const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,30}$/;

export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 80;

export const EMAIL_MAX_LENGTH = 254;

export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 72;
export const CURRENT_PASSWORD_MAX_LENGTH = 256;
export const BCRYPT_COST = 12;
export const REGISTER_CONFLICT_ERROR_MESSAGE =
    "Não foi possível concluir o cadastro com os dados informados.";
export const REGISTER_SUCCESS_MESSAGE =
    "Conta criada com sucesso! Entre com seu e-mail e senha.";
export const USERNAME_TAKEN_ERROR_MESSAGE = "Este nome de usuário já está em uso.";

export type RegisterActionState =
    | { status: "idle" }
    | { status: "error"; message: string }
    | { status: "success"; message: string };

export const INITIAL_REGISTER_STATE: RegisterActionState = { status: "idle" };

const utf8Encoder = new TextEncoder();

export function isWithinBcryptByteLimit(password: string): boolean {
    return utf8Encoder.encode(password).length <= PASSWORD_MAX_LENGTH;
}

export const UsernameSchema = z
    .string()
    .trim()
    .min(USERNAME_MIN_LENGTH, "O nome de usuário deve ter pelo menos 3 caracteres.")
    .max(USERNAME_MAX_LENGTH, "O nome de usuário deve ter no máximo 30 caracteres.")
    .regex(
        USERNAME_REGEX,
        "O nome de usuário deve conter apenas letras, números, ponto, hífen ou underscore.",
    );

export const NameSchema = z
    .string()
    .trim()
    .min(NAME_MIN_LENGTH, "O nome deve ter pelo menos 2 caracteres.")
    .max(NAME_MAX_LENGTH, "O nome deve ter no máximo 80 caracteres.");

export const EmailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .max(EMAIL_MAX_LENGTH, "O e-mail excede o limite máximo permitido.")
    .email("Informe um e-mail válido.");

export const PasswordSchema = z
    .string()
    .min(PASSWORD_MIN_LENGTH, "A senha deve ter pelo menos 6 caracteres.")
    .max(PASSWORD_MAX_LENGTH, "A senha deve ter no máximo 72 caracteres.")
    .refine(isWithinBcryptByteLimit, "A senha excede o limite máximo de 72 bytes.");

export const RegisterSchema = z.object({
    username: UsernameSchema,
    email: EmailSchema,
    password: PasswordSchema,
});

export const UpdateProfileSchema = z.object({
    name: NameSchema,
    username: UsernameSchema,
});

export const ChangePasswordSchema = z.object({
    currentPassword: z
        .string()
        .max(CURRENT_PASSWORD_MAX_LENGTH, "A senha atual excede o limite máximo permitido.")
        .optional(),
    newPassword: z
        .string()
        .min(PASSWORD_MIN_LENGTH, "A nova senha deve ter pelo menos 6 caracteres.")
        .max(PASSWORD_MAX_LENGTH, "A nova senha deve ter no máximo 72 caracteres.")
        .refine(isWithinBcryptByteLimit, "A nova senha excede o limite máximo de 72 bytes."),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export function isPrismaUniqueConstraintError(error: unknown): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === "P2002"
    );
}

export function getPrismaUniqueConstraintFields(error: unknown): string[] {
    if (!isPrismaUniqueConstraintError(error)) {
        return [];
    }

    const meta = (error as { meta?: unknown }).meta;
    if (typeof meta !== "object" || meta === null || !("target" in meta)) {
        return [];
    }

    const target = (meta as { target?: unknown }).target;
    if (typeof target === "string") {
        return [target.toLowerCase()];
    }

    if (Array.isArray(target)) {
        return target
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.toLowerCase());
    }

    return [];
}

export function getUniqueConstraintConflictMessage(
    error: unknown,
    scope: "register" | "profile",
): string {
    void getPrismaUniqueConstraintFields(error);
    if (scope === "register") {
        return REGISTER_CONFLICT_ERROR_MESSAGE;
    }
    return USERNAME_TAKEN_ERROR_MESSAGE;
}
