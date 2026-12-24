import { DefaultSession } from "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
    interface Session {
        user: {
            id: string;
            username?: string | null;
            role?: "GUILD_MASTER" | "MEMBER";
            notice_board_tokens?: number;
            ai_cooldown_until?: string | Date | null;
            xp_points?: number;
            level?: number;
            equipped_title?: string | null;
            equipped_frame?: string | null;
            equipped_banner?: string | null;
            equipped_theme?: string | null;
            hasPassword?: boolean;
        } & DefaultSession["user"];
    }

    interface User {
        username?: string | null;
        role?: "GUILD_MASTER" | "MEMBER";
        notice_board_tokens?: number;
        ai_cooldown_until?: string | Date | null;
        xp_points?: number;
        level?: number;
        equipped_title?: string | null;
        equipped_frame?: string | null;
        equipped_banner?: string | null;
        equipped_theme?: string | null;
        token_version?: number;
        hasPassword?: boolean;
    }
}

declare module "next-auth/jwt" {
    interface JWT {
        username?: string | null;
        role?: "GUILD_MASTER" | "MEMBER";
        notice_board_tokens?: number;
        ai_cooldown_until?: string | Date | null;
        xp_points?: number;
        level?: number;
        equipped_title?: string | null;
        equipped_frame?: string | null;
        equipped_banner?: string | null;
        equipped_theme?: string | null;
        token_version?: number;
        lastSyncedAt?: number;
        hasPassword?: boolean;
    }
}

