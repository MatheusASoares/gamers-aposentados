import { prisma } from "./prisma";

export interface SyncableJwtToken extends Record<string, unknown> {
    sub?: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string;
    notice_board_tokens?: number;
    ai_cooldown_until?: string | Date | null;
    equipped_frame?: string | null;
    equipped_title?: string | null;
    equipped_banner?: string | null;
    equipped_theme?: string | null;
}

/**
 * Re-hydrates JWT claims strictly from PostgreSQL (authoritative source of truth).
 * Never trusts or reads client-supplied session update payloads.
 */
export async function hydrateTokenFromDatabase<T extends SyncableJwtToken>(token: T): Promise<T> {
    if (!token.sub) {
        return token;
    }

    const dbUser = await prisma.user.findUnique({
        where: { id: token.sub },
        select: {
            name: true,
            username: true,
            email: true,
            image: true,
            role: true,
            notice_board_tokens: true,
            ai_cooldown_until: true,
            equipped_frame: true,
            equipped_title: true,
            equipped_banner: true,
            equipped_theme: true,
        },
    });

    if (!dbUser) {
        return token;
    }

    token.name = dbUser.name;
    token.username = dbUser.username;
    token.email = dbUser.email;
    token.image = dbUser.image;
    token.role = dbUser.role || "MEMBER";
    token.notice_board_tokens = typeof dbUser.notice_board_tokens === "number" ? dbUser.notice_board_tokens : 2;
    token.ai_cooldown_until = dbUser.ai_cooldown_until ? dbUser.ai_cooldown_until.toISOString() : null;
    token.equipped_frame = dbUser.equipped_frame || null;
    token.equipped_title = dbUser.equipped_title || null;
    token.equipped_banner = dbUser.equipped_banner || null;
    token.equipped_theme = dbUser.equipped_theme || "cyberpunk";

    return token;
}
