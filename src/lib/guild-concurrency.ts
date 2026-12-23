export const MAX_GUILD_SLUG_RETRY_ATTEMPTS = 5;

export const GUILD_MEMBER_NOT_FOUND_ERROR = "Membro não encontrado na guilda.";
export const GUILD_NOT_FOUND_ERROR = "Guilda não encontrada.";
export const GUILD_SLUG_CONFLICT_ERROR =
    "Não foi possível gerar um identificador único para a guilda. Tente novamente.";

export type PrismaUniqueTargetField = "slug" | "invite_code" | "guild_id_user_id";

export type UpdateGuildSettingsTxOutcome =
    | { status: "ok" }
    | { status: "error"; error: string };

export type UpdateGuildSettingsRetryResult =
    | { success: true }
    | { success: false; error: string };

export function isPrismaErrorCode(error: unknown, code: string): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === code
    );
}

export function getPrismaUniqueTargets(error: unknown): string[] {
    if (typeof error !== "object" || error === null || !("meta" in error)) {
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

export function isPrismaUniqueTargetMatch(
    error: unknown,
    field: PrismaUniqueTargetField
): boolean {
    if (!isPrismaErrorCode(error, "P2002")) {
        return false;
    }

    const targets = getPrismaUniqueTargets(error);
    if (targets.length === 0) {
        return false;
    }

    if (field === "guild_id_user_id") {
        const hasComposite = targets.some((t) => t.includes("guild_id_user_id"));
        const hasGuildId = targets.some((t) => t === "guild_id" || t.includes("guild_id"));
        const hasUserId = targets.some((t) => t === "user_id" || t.includes("user_id"));
        return hasComposite || (hasGuildId && hasUserId);
    }

    return targets.some((t) => t === field || t.includes(field));
}

export function buildGuildBaseSlug(name: string): string {
    return (
        name
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || "guild"
    );
}

export function formatInviteCodeConflictError(cleanCode: string): string {
    return `O código de convite ${cleanCode} já está em uso por outra guilda.`;
}

function defaultSlugSuffix(): string {
    return Math.floor(100000 + Math.random() * 900000).toString(16);
}

export async function executeUpdateGuildSettingsWithRetry(params: {
    baseSlug: string | null;
    inviteCode?: string;
    maxAttempts?: number;
    generateSuffix?: () => string;
    runAttempt: (
        attempt: number,
        candidateSlug: string | undefined
    ) => Promise<UpdateGuildSettingsTxOutcome>;
    isInviteCodeTaken?: (cleanCode: string) => Promise<boolean>;
}): Promise<UpdateGuildSettingsRetryResult> {
    const {
        baseSlug,
        inviteCode,
        maxAttempts = MAX_GUILD_SLUG_RETRY_ATTEMPTS,
        generateSuffix = defaultSlugSuffix,
        runAttempt,
        isInviteCodeTaken,
    } = params;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const candidateSlug =
            baseSlug === null
                ? undefined
                : attempt === 0
                  ? baseSlug
                  : `${baseSlug}-${generateSuffix()}`;

        try {
            const outcome = await runAttempt(attempt, candidateSlug);
            if (outcome.status === "ok") {
                return { success: true };
            }
            return { success: false, error: outcome.error };
        } catch (err) {
            if (isPrismaErrorCode(err, "P2025")) {
                return { success: false, error: GUILD_NOT_FOUND_ERROR };
            }

            if (isPrismaErrorCode(err, "P2002")) {
                if (inviteCode !== undefined && isPrismaUniqueTargetMatch(err, "invite_code")) {
                    return {
                        success: false,
                        error: formatInviteCodeConflictError(inviteCode),
                    };
                }

                if (baseSlug !== null && isPrismaUniqueTargetMatch(err, "slug")) {
                    if (attempt < maxAttempts - 1) {
                        continue;
                    }
                    return { success: false, error: GUILD_SLUG_CONFLICT_ERROR };
                }

                // Fallback when meta.target is missing or ambiguous
                if (inviteCode !== undefined) {
                    const taken =
                        baseSlug === null ||
                        (isInviteCodeTaken ? await isInviteCodeTaken(inviteCode) : false);
                    if (taken) {
                        return {
                            success: false,
                            error: formatInviteCodeConflictError(inviteCode),
                        };
                    }
                }

                if (baseSlug !== null) {
                    if (attempt < maxAttempts - 1) {
                        continue;
                    }
                    return { success: false, error: GUILD_SLUG_CONFLICT_ERROR };
                }
            }

            throw err;
        }
    }

    return { success: false, error: GUILD_SLUG_CONFLICT_ERROR };
}
