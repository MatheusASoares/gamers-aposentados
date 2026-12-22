import { prisma } from "./prisma";

export const JWT_SYNC_INTERVAL_MS = 5 * 60 * 1000;

export interface SyncableJwtToken extends Record<string, unknown> {
    sub?: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
    image?: string | null;
    role?: "GUILD_MASTER" | "MEMBER";
    notice_board_tokens?: number;
    ai_cooldown_until?: string | Date | null;
    xp_points?: number;
    level?: number;
    equipped_frame?: string | null;
    equipped_title?: string | null;
    equipped_banner?: string | null;
    equipped_theme?: string | null;
    token_version?: number;
    lastSyncedAt?: number;
    hasPassword?: boolean;
}

export interface DbUserSyncRecord {
    name: string | null;
    username: string | null;
    email: string | null;
    image: string | null;
    role: string;
    notice_board_tokens: number;
    ai_cooldown_until: Date | null;
    xp_points: number;
    level: number;
    equipped_frame: string | null;
    equipped_title: string | null;
    equipped_banner: string | null;
    equipped_theme: string | null;
    token_version: number;
    hasPassword?: boolean;
}

export interface HydrateTokenDeps {
    findUserById?: (userId: string) => Promise<DbUserSyncRecord | null>;
    now?: () => number;
}

const defaultFindUserById = async (userId: string): Promise<DbUserSyncRecord | null> => {
    const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            name: true,
            username: true,
            email: true,
            image: true,
            role: true,
            notice_board_tokens: true,
            ai_cooldown_until: true,
            xp_points: true,
            level: true,
            equipped_frame: true,
            equipped_title: true,
            equipped_banner: true,
            equipped_theme: true,
            token_version: true,
            password: true,
        },
    });

    if (!dbUser) {
        return null;
    }

    const { password, ...rest } = dbUser;
    return {
        ...rest,
        hasPassword: Boolean(password),
    };
};

/**
 * Determines whether a JWT should be revalidated against PostgreSQL.
 */
export function shouldSyncJwtWithDatabase(
    token: Pick<SyncableJwtToken, "lastSyncedAt" | "token_version">,
    trigger?: string,
    now: number = Date.now(),
    syncIntervalMs: number = JWT_SYNC_INTERVAL_MS,
): boolean {
    if (trigger === "update") {
        return true;
    }

    if (
        typeof token.token_version !== "number" ||
        !Number.isInteger(token.token_version) ||
        token.token_version < 0
    ) {
        return true;
    }

    if (typeof token.lastSyncedAt !== "number" || !Number.isFinite(token.lastSyncedAt)) {
        return true;
    }

    if (token.lastSyncedAt > now + syncIntervalMs) {
        return true;
    }

    return now - token.lastSyncedAt >= syncIntervalMs;
}

/**
 * Re-hydrates JWT claims strictly from PostgreSQL (authoritative source of truth).
 * Never trusts or reads client-supplied session update payloads.
 * Fail-closed: returns null when sub/token_version is missing or invalid, user does not exist,
 * token_version diverges, or database lookup fails.
 */
export async function hydrateTokenFromDatabase<T extends SyncableJwtToken>(
    token: T,
    deps?: HydrateTokenDeps,
): Promise<T | null> {
    if (!token.sub) {
        return null;
    }

    if (typeof token.token_version !== "number" || !Number.isInteger(token.token_version)) {
        return null;
    }

    const findUserById = deps?.findUserById ?? defaultFindUserById;
    const now = deps?.now ?? Date.now;

    let dbUser: DbUserSyncRecord | null;
    try {
        dbUser = await findUserById(token.sub);
    } catch (error) {
        console.error("Failed to hydrate JWT token from database:", error);
        return null;
    }

    if (!dbUser) {
        return null;
    }

    if (dbUser.token_version !== token.token_version) {
        return null;
    }

    token.name = dbUser.name;
    token.username = dbUser.username;
    token.email = dbUser.email;
    token.image = dbUser.image;
    token.role = dbUser.role === "GUILD_MASTER" ? "GUILD_MASTER" : "MEMBER";
    token.notice_board_tokens = typeof dbUser.notice_board_tokens === "number" ? dbUser.notice_board_tokens : 2;
    token.ai_cooldown_until = dbUser.ai_cooldown_until ? dbUser.ai_cooldown_until.toISOString() : null;
    token.xp_points = typeof dbUser.xp_points === "number" ? dbUser.xp_points : 0;
    token.level = typeof dbUser.level === "number" ? dbUser.level : 1;
    token.equipped_frame = dbUser.equipped_frame || null;
    token.equipped_title = dbUser.equipped_title || null;
    token.equipped_banner = dbUser.equipped_banner || null;
    token.equipped_theme = dbUser.equipped_theme || "cyberpunk";
    token.token_version = dbUser.token_version;
    if (typeof dbUser.hasPassword === "boolean") {
        token.hasPassword = dbUser.hasPassword;
    }
    token.lastSyncedAt = now();

    return token;
}
