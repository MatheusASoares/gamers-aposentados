export type UserRole = "GUILD_MASTER" | "MEMBER";

export interface UserPermissionContext {
    id?: string | null;
    email?: string | null;
    role?: UserRole | string | null;
}

/**
 * Checks if a user has the GUILD_MASTER role.
 * Uses the database-backed role as the single authoritative source of truth.
 */
export function isGuildMaster(user: UserPermissionContext | null | undefined): boolean {
    return user?.role === "GUILD_MASTER";
}

/**
 * Checks if a user is an authenticated member of the platform.
 */
export function isMember(user: UserPermissionContext | null | undefined): boolean {
    return !!user?.id;
}
