export const OAUTH_ACCOUNT_NOT_LINKED_REDIRECT = "/login?error=OAuthAccountNotLinked";
export const OAUTH_ACCESS_DENIED_REDIRECT = "/login?error=AccessDenied";

export interface GoogleOAuthUserCandidate {
    id: string;
    email: string | null;
    emailVerified: Date | null;
    password: string | null;
    accounts: Array<{
        provider: string;
        providerAccountId: string;
    }>;
}

export interface GoogleOAuthSignInInput {
    provider: string;
    providerAccountId?: string | null;
    profileEmail?: string | null;
    profileEmailVerified?: boolean | null;
    existingUsers: GoogleOAuthUserCandidate[];
}

export type GoogleOAuthSignInDecision =
    | { allowed: true }
    | {
          allowed: false;
          redirectTo: string;
          reason:
              | "unverified_oauth_email"
              | "missing_provider_account_id"
              | "existing_unlinked_account";
      };

/**
 * Pure policy preventing Pre-Account Takeover via Google OAuth email linking.
 * - Allows non-Google providers untouched.
 * - Fails closed when Google does not provide a providerAccountId or a verified email.
 * - Allows returning Google users whose (provider, providerAccountId) is already linked.
 * - Blocks automatic linking to any pre-existing user matching the email without that Google link.
 */
export function evaluateGoogleOAuthSignIn(
    input: GoogleOAuthSignInInput,
): GoogleOAuthSignInDecision {
    if (input.provider !== "google") {
        return { allowed: true };
    }

    const providerAccountId = input.providerAccountId?.trim();
    if (!providerAccountId) {
        return {
            allowed: false,
            redirectTo: OAUTH_ACCESS_DENIED_REDIRECT,
            reason: "missing_provider_account_id",
        };
    }

    const normalizedEmail = input.profileEmail?.trim().toLowerCase();
    if (!normalizedEmail || input.profileEmailVerified !== true) {
        return {
            allowed: false,
            redirectTo: OAUTH_ACCESS_DENIED_REDIRECT,
            reason: "unverified_oauth_email",
        };
    }

    const isAlreadyLinked = input.existingUsers.some((user) =>
        user.accounts.some(
            (acc) => acc.provider === "google" && acc.providerAccountId === providerAccountId,
        ),
    );

    if (isAlreadyLinked) {
        return { allowed: true };
    }

    if (input.existingUsers.length > 0) {
        return {
            allowed: false,
            redirectTo: OAUTH_ACCOUNT_NOT_LINKED_REDIRECT,
            reason: "existing_unlinked_account",
        };
    }

    return { allowed: true };
}
