const MAX_POSTGRES_INT4 = 2147483647;

export function parseOptionalSteamAppId(
    value: unknown,
): { valid: true; value: number | null } | { valid: false } {
    if (value === undefined || value === null || value === "") {
        return { valid: true, value: null };
    }
    if (typeof value === "boolean") {
        return { valid: false };
    }
    const parsed = typeof value === "number" ? value : Number(String(value).trim());
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > MAX_POSTGRES_INT4) {
        return { valid: false };
    }
    return { valid: true, value: parsed };
}
