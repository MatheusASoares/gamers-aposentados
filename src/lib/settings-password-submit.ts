import {
    PASSWORD_MIN_LENGTH,
    isWithinBcryptByteLimit,
    type ChangePasswordInput,
} from "@/lib/auth-validation";

export const CURRENT_PASSWORD_REQUIRED_MESSAGE = "Informe a sua senha atual.";
export const NEW_PASSWORD_MIN_LENGTH_MESSAGE =
    "A nova senha precisa ter no mínimo 6 caracteres.";
export const INITIAL_PASSWORD_MIN_LENGTH_MESSAGE =
    "A senha inicial precisa ter no mínimo 6 caracteres.";
export const NEW_PASSWORD_MAX_BYTES_MESSAGE =
    "A nova senha excede o limite máximo de 72 bytes.";
export const INITIAL_PASSWORD_MAX_BYTES_MESSAGE =
    "A senha inicial excede o limite máximo de 72 bytes.";
export const PASSWORD_CHANGED_SUCCESS_MESSAGE = "Senha alterada com sucesso!";
export const INITIAL_PASSWORD_SET_SUCCESS_MESSAGE =
    "Senha inicial definida com sucesso! Por segurança, sua sessão poderá exigir novo login em breve.";
export const PASSWORD_CHANGE_GENERIC_ERROR_MESSAGE =
    "Ocorreu um erro ao alterar a senha.";
export const INITIAL_PASSWORD_GENERIC_ERROR_MESSAGE =
    "Ocorreu um erro ao definir a senha inicial.";
export const PASSWORD_CHANGE_NETWORK_ERROR_MESSAGE =
    "Falha ao processar solicitação de troca de senha.";
export const INITIAL_PASSWORD_NETWORK_ERROR_MESSAGE =
    "Falha ao processar solicitação de definição de senha inicial.";

export interface PasswordStatusSource {
    hasPassword?: boolean | null;
}

export interface SubmitPasswordChangeParams {
    hasPassword: boolean;
    currentPassword: string;
    newPassword: string;
}

export interface SubmitPasswordChangeDeps {
    savePassword: (
        input: ChangePasswordInput,
    ) => Promise<{ success: boolean; error?: string }>;
}

export interface SubmitPasswordChangeResult {
    success: boolean;
    message: string;
    hasPasswordAfter: boolean;
}

/**
 * Resolves whether the current user already has a local password.
 * Defaults to true (fail-safe) when status is unavailable so accounts are not
 * accidentally allowed to skip currentPassword validation.
 */
export function resolveHasPassword(
    sessionUser?: PasswordStatusSource | null,
    fallbackUser?: PasswordStatusSource | null,
): boolean {
    if (typeof sessionUser?.hasPassword === "boolean") {
        return sessionUser.hasPassword;
    }

    if (typeof fallbackUser?.hasPassword === "boolean") {
        return fallbackUser.hasPassword;
    }

    return true;
}

export async function submitPasswordChange(
    params: SubmitPasswordChangeParams,
    deps: SubmitPasswordChangeDeps,
): Promise<SubmitPasswordChangeResult> {
    const { hasPassword, currentPassword, newPassword } = params;

    if (hasPassword && !currentPassword) {
        return {
            success: false,
            message: CURRENT_PASSWORD_REQUIRED_MESSAGE,
            hasPasswordAfter: hasPassword,
        };
    }

    if (newPassword.length < PASSWORD_MIN_LENGTH) {
        return {
            success: false,
            message: hasPassword
                ? NEW_PASSWORD_MIN_LENGTH_MESSAGE
                : INITIAL_PASSWORD_MIN_LENGTH_MESSAGE,
            hasPasswordAfter: hasPassword,
        };
    }

    if (!isWithinBcryptByteLimit(newPassword)) {
        return {
            success: false,
            message: hasPassword
                ? NEW_PASSWORD_MAX_BYTES_MESSAGE
                : INITIAL_PASSWORD_MAX_BYTES_MESSAGE,
            hasPasswordAfter: hasPassword,
        };
    }

    const payload: ChangePasswordInput = hasPassword
        ? { currentPassword, newPassword }
        : { newPassword };

    try {
        const result = await deps.savePassword(payload);
        if (result?.success) {
            return {
                success: true,
                message: hasPassword
                    ? PASSWORD_CHANGED_SUCCESS_MESSAGE
                    : INITIAL_PASSWORD_SET_SUCCESS_MESSAGE,
                hasPasswordAfter: true,
            };
        }

        return {
            success: false,
            message:
                result?.error ||
                (hasPassword
                    ? PASSWORD_CHANGE_GENERIC_ERROR_MESSAGE
                    : INITIAL_PASSWORD_GENERIC_ERROR_MESSAGE),
            hasPasswordAfter: hasPassword,
        };
    } catch (err) {
        console.error("[changePassword] Submission error:", err);
        return {
            success: false,
            message: hasPassword
                ? PASSWORD_CHANGE_NETWORK_ERROR_MESSAGE
                : INITIAL_PASSWORD_NETWORK_ERROR_MESSAGE,
            hasPasswordAfter: hasPassword,
        };
    }
}
