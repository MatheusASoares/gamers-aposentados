import { randomBytes } from "node:crypto";
import { isValidScreenshotUrl } from "./file-validation";
import { isPrismaErrorCode } from "./guild-concurrency";
import type { InMemoryRateLimiter } from "./rate-limiter";

export const ACTIVE_GUILD_COOKIE_NAME = "active_guild_id";
export const ACTIVE_GUILD_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

export const GUILD_INVITE_RANDOM_BYTES = 6; // 12 hex chars = 48 bits of entropy per prefix
export const GUILD_SLUG_SUFFIX_BYTES = 3; // 6 hex chars = 24 bits of entropy

export const GUILD_JOIN_RATE_LIMIT = 10;
export const GUILD_JOIN_RATE_WINDOW_SECONDS = 15 * 60; // 15 min

export const GUILD_LOOKUP_RATE_LIMIT = 30;
export const GUILD_LOOKUP_RATE_WINDOW_SECONDS = 5 * 60; // 5 min

export const MAX_INVITE_CODE_LENGTH = 32;

export const INVALID_GUILD_AVATAR_URL_ERROR =
    "URL de avatar da guilda inválida. Utilize apenas imagens hospedadas em origens autorizadas.";

export interface ActiveGuildCookieOptions {
    path: string;
    maxAge: number;
    sameSite: "lax";
    httpOnly: boolean;
    secure: boolean;
}

export interface ActiveGuildCookieStoreLike {
    get(name: string): { value: string } | undefined;
    set(name: string, value: string, options: ActiveGuildCookieOptions): void;
    delete(name: string): void;
}

export interface GuildInviteSessionLike {
    user?: {
        id?: string | null;
    } | null;
}

export interface JoinGuildLookupRow {
    id: string;
    name: string;
    members: Array<{ user_id: string }>;
}

export interface PublicGuildInviteRow {
    name: string;
    description: string | null;
    invite_code: string;
    level: number;
    equipped_title: string | null;
    equipped_banner: string | null;
    equipped_emblem: string | null;
    _count: {
        members: number;
        pools: number;
    };
}

export interface PublicGuildInviteDTO {
    name: string;
    description: string | null;
    inviteCode: string;
    level: number;
    equippedTitle: string | null;
    equippedBanner: string | null;
    equippedEmblem: string | null;
    memberCount: number;
    poolsCount: number;
}

export type ValidateGuildAvatarUrlResult =
    | { ok: true; value: string | null }
    | { ok: false; error: string };

export type JoinGuildInviteRateLimitResult =
    | { allowed: true }
    | { allowed: false; error: string; resetSeconds: number };

export type JoinGuildByInviteCodeResult =
    | { success: true; alreadyMember?: true; guildId: string; guildName: string }
    | { success: false; error: string };

export function buildActiveGuildCookieOptions(
    isProduction: boolean = process.env.NODE_ENV === "production"
): ActiveGuildCookieOptions {
    return {
        path: "/",
        maxAge: ACTIVE_GUILD_COOKIE_MAX_AGE,
        sameSite: "lax",
        httpOnly: true,
        secure: isProduction,
    };
}

export function setActiveGuildCookie(
    cookieStore: ActiveGuildCookieStoreLike,
    guildId: string,
    isProduction: boolean = process.env.NODE_ENV === "production"
): void {
    cookieStore.set(
        ACTIVE_GUILD_COOKIE_NAME,
        guildId,
        buildActiveGuildCookieOptions(isProduction)
    );
}

export function clearActiveGuildCookieIfMatches(
    cookieStore: ActiveGuildCookieStoreLike,
    guildId: string
): boolean {
    const currentGuildId = cookieStore.get(ACTIVE_GUILD_COOKIE_NAME)?.value;
    if (currentGuildId !== guildId) {
        return false;
    }

    cookieStore.delete(ACTIVE_GUILD_COOKIE_NAME);
    return true;
}

export function sanitizeInviteCodePrefix(baseSlug: string): string {
    const normalized = baseSlug
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .slice(0, 4)
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "G");

    return normalized || "G";
}

export function generateSecureInviteCode(
    baseSlug: string,
    randomBytesFn: (size: number) => Buffer = randomBytes
): string {
    const prefix = sanitizeInviteCodePrefix(baseSlug);
    const randomHex = randomBytesFn(GUILD_INVITE_RANDOM_BYTES).toString("hex").toUpperCase();
    return `${prefix}-${randomHex}`;
}

export function generateSlugSuffix(
    randomBytesFn: (size: number) => Buffer = randomBytes
): string {
    return randomBytesFn(GUILD_SLUG_SUFFIX_BYTES).toString("hex").toLowerCase();
}

export function validateGuildAvatarUrl(avatarUrl: unknown): ValidateGuildAvatarUrlResult {
    if (avatarUrl === undefined || avatarUrl === null) {
        return { ok: true, value: null };
    }

    if (typeof avatarUrl !== "string") {
        return { ok: false, error: INVALID_GUILD_AVATAR_URL_ERROR };
    }

    const trimmed = avatarUrl.trim();
    if (trimmed.length === 0) {
        return { ok: true, value: null };
    }

    if (!isValidScreenshotUrl(trimmed)) {
        return { ok: false, error: INVALID_GUILD_AVATAR_URL_ERROR };
    }

    return { ok: true, value: trimmed };
}

export function checkJoinGuildInviteRateLimit(
    limiter: InMemoryRateLimiter,
    userId: string,
    clientIp: string
): JoinGuildInviteRateLimitResult {
    const userLimit = limiter.check(
        `guild-join:user:${userId}`,
        GUILD_JOIN_RATE_LIMIT,
        GUILD_JOIN_RATE_WINDOW_SECONDS
    );
    const ipLimit = limiter.check(
        `guild-join:ip:${clientIp}`,
        GUILD_JOIN_RATE_LIMIT,
        GUILD_JOIN_RATE_WINDOW_SECONDS
    );

    if (!userLimit.success || !ipLimit.success) {
        const resetSeconds = Math.max(
            userLimit.success ? 0 : userLimit.resetSeconds,
            ipLimit.success ? 0 : ipLimit.resetSeconds
        );
        return {
            allowed: false,
            resetSeconds,
            error: `Muitas tentativas de convite. Aguarde ${resetSeconds} segundos e tente novamente.`,
        };
    }

    return { allowed: true };
}

export async function executeJoinGuildByInviteCode(
    inviteCode: string,
    deps: {
        getSession: () => Promise<GuildInviteSessionLike | null>;
        getClientIp: () => Promise<string>;
        rateLimiter: InMemoryRateLimiter;
        findGuildByInviteCode: (cleanCode: string) => Promise<JoinGuildLookupRow | null>;
        createMembership: (guildId: string, userId: string) => Promise<void>;
        setCookie: (guildId: string) => Promise<void> | void;
        revalidatePaths?: () => void;
        logError?: (error: unknown) => void;
    }
): Promise<JoinGuildByInviteCodeResult> {
    const session = await deps.getSession();
    const userId = session?.user?.id;
    if (!userId) {
        return { success: false, error: "Não autenticado." };
    }

    const clientIp = await deps.getClientIp();
    const rateLimit = checkJoinGuildInviteRateLimit(deps.rateLimiter, userId, clientIp);
    if (!rateLimit.allowed) {
        return { success: false, error: rateLimit.error };
    }

    const cleanCode = typeof inviteCode === "string" ? inviteCode.trim().toUpperCase() : "";
    if (!cleanCode || cleanCode.length > MAX_INVITE_CODE_LENGTH) {
        return { success: false, error: "Código de convite inválido." };
    }

    try {
        const guild = await deps.findGuildByInviteCode(cleanCode);
        if (!guild) {
            return { success: false, error: "Guilda não encontrada com este código de convite." };
        }

        let alreadyMember = guild.members.some((m) => m.user_id === userId);
        if (alreadyMember) {
            await deps.setCookie(guild.id);
            deps.revalidatePaths?.();
            return {
                success: true,
                alreadyMember: true,
                guildId: guild.id,
                guildName: guild.name,
            };
        }

        try {
            await deps.createMembership(guild.id, userId);
        } catch (createError) {
            if (isPrismaErrorCode(createError, "P2002")) {
                alreadyMember = true;
            } else if (isPrismaErrorCode(createError, "P2003")) {
                return { success: false, error: "Guilda não encontrada com este código de convite." };
            } else {
                throw createError;
            }
        }

        await deps.setCookie(guild.id);
        deps.revalidatePaths?.();
        return {
            success: true,
            ...(alreadyMember ? { alreadyMember: true as const } : {}),
            guildId: guild.id,
            guildName: guild.name,
        };
    } catch (error) {
        const logger =
            deps.logError ?? ((err: unknown) => console.error("Erro ao entrar na guilda via convite:", err));
        logger(error);
        return { success: false, error: "Erro ao entrar na guilda. Tente novamente." };
    }
}

export function mapToPublicGuildInviteDTO(guild: PublicGuildInviteRow): PublicGuildInviteDTO {
    return {
        name: guild.name,
        description: guild.description,
        inviteCode: guild.invite_code,
        level: guild.level,
        equippedTitle: guild.equipped_title,
        equippedBanner: guild.equipped_banner,
        equippedEmblem: guild.equipped_emblem,
        memberCount: guild._count.members,
        poolsCount: guild._count.pools,
    };
}

export async function executeGetGuildByInviteCode(
    inviteCode: string,
    deps: {
        getClientIp: () => Promise<string>;
        rateLimiter: InMemoryRateLimiter;
        findGuildByInviteCode: (cleanCode: string) => Promise<PublicGuildInviteRow | null>;
        logError?: (error: unknown) => void;
    }
): Promise<PublicGuildInviteDTO | null> {
    try {
        const clientIp = await deps.getClientIp();
        const rateLimit = deps.rateLimiter.check(
            `guild-lookup:ip:${clientIp}`,
            GUILD_LOOKUP_RATE_LIMIT,
            GUILD_LOOKUP_RATE_WINDOW_SECONDS
        );
        if (!rateLimit.success) {
            return null;
        }

        const cleanCode = typeof inviteCode === "string" ? inviteCode.trim().toUpperCase() : "";
        if (!cleanCode || cleanCode.length > MAX_INVITE_CODE_LENGTH) {
            return null;
        }

        const guild = await deps.findGuildByInviteCode(cleanCode);
        if (!guild) {
            return null;
        }

        return mapToPublicGuildInviteDTO(guild);
    } catch (error) {
        const logger =
            deps.logError ?? ((err: unknown) => console.error("Erro ao buscar guilda por convite:", err));
        logger(error);
        return null;
    }
}
