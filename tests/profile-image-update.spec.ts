import { test, expect } from "@playwright/test";
import {
    INVALID_PROFILE_IMAGE_URL_ERROR_MESSAGE,
    PROFILE_IMAGE_UPDATE_ERROR_MESSAGE,
    isDeletableUserAvatarBlobUrl,
    shouldDeletePreviousAvatarBlob,
    updateUserProfileImage,
} from "../src/lib/profile-image";

const USER_ID = "user_1";
const OLD_AVATAR_URL =
    "https://abc123.public.blob.vercel-storage.com/avatars/user_1-1700000000000-old.webp";
const NEW_AVATAR_URL =
    "https://abc123.public.blob.vercel-storage.com/avatars/user_1-1700000009999-new.webp";

test.describe("Security: Profile Image Update & Blob Cleanup (A1)", () => {
    test("isDeletableUserAvatarBlobUrl only allows HTTPS Vercel Blob avatar URLs owned by the user", () => {
        // Allowed
        expect(isDeletableUserAvatarBlobUrl(OLD_AVATAR_URL, USER_ID)).toBe(true);
        expect(
            isDeletableUserAvatarBlobUrl(
                "https://blob.vercel-storage.com/avatars/user_1-123.png",
                USER_ID,
            ),
        ).toBe(true);

        // Other users & prefix collision
        expect(
            isDeletableUserAvatarBlobUrl(
                "https://abc123.public.blob.vercel-storage.com/avatars/user_2-123.png",
                USER_ID,
            ),
        ).toBe(false);
        expect(
            isDeletableUserAvatarBlobUrl(
                "https://abc123.public.blob.vercel-storage.com/avatars/user_10-123.png",
                USER_ID,
            ),
        ).toBe(false);

        // Non-avatar folders
        expect(
            isDeletableUserAvatarBlobUrl(
                "https://abc123.public.blob.vercel-storage.com/screenshots/user_1-123.png",
                USER_ID,
            ),
        ).toBe(false);
        expect(
            isDeletableUserAvatarBlobUrl(
                "https://abc123.public.blob.vercel-storage.com/covers/user_1-123.png",
                USER_ID,
            ),
        ).toBe(false);

        // External providers and local paths
        expect(
            isDeletableUserAvatarBlobUrl("https://lh3.googleusercontent.com/a/avatar", USER_ID),
        ).toBe(false);
        expect(
            isDeletableUserAvatarBlobUrl("https://images.igdb.com/igdb/image/upload/co1.jpg", USER_ID),
        ).toBe(false);
        expect(
            isDeletableUserAvatarBlobUrl("https://cdn.cloudflare.steamstatic.com/app/1.jpg", USER_ID),
        ).toBe(false);
        expect(
            isDeletableUserAvatarBlobUrl("https://images.unsplash.com/photo-1", USER_ID),
        ).toBe(false);
        expect(isDeletableUserAvatarBlobUrl("/uploads/avatars/user_1-123.png", USER_ID)).toBe(false);

        // Non-TLS, non-443 ports, credentials
        expect(
            isDeletableUserAvatarBlobUrl(
                "http://abc123.public.blob.vercel-storage.com/avatars/user_1-123.png",
                USER_ID,
            ),
        ).toBe(false);
        expect(
            isDeletableUserAvatarBlobUrl(
                "https://abc123.public.blob.vercel-storage.com:8443/avatars/user_1-123.png",
                USER_ID,
            ),
        ).toBe(false);
        expect(
            isDeletableUserAvatarBlobUrl(
                "https://user:pass@abc123.public.blob.vercel-storage.com/avatars/user_1-123.png",
                USER_ID,
            ),
        ).toBe(false);

        // Path traversal & nested subpaths
        expect(
            isDeletableUserAvatarBlobUrl(
                "https://abc123.public.blob.vercel-storage.com/avatars/user_1-../secret.png",
                USER_ID,
            ),
        ).toBe(false);
        expect(
            isDeletableUserAvatarBlobUrl(
                "https://abc123.public.blob.vercel-storage.com/avatars/user_1-%2e%2e/secret.png",
                USER_ID,
            ),
        ).toBe(false);
        expect(
            isDeletableUserAvatarBlobUrl(
                "https://abc123.public.blob.vercel-storage.com/avatars/user_1-nested/file.png",
                USER_ID,
            ),
        ).toBe(false);
        expect(
            isDeletableUserAvatarBlobUrl(
                "https://abc123.public.blob.vercel-storage.com/avatars/user_1-",
                USER_ID,
            ),
        ).toBe(false);

        // Empty / invalid inputs
        expect(isDeletableUserAvatarBlobUrl("", USER_ID)).toBe(false);
        expect(isDeletableUserAvatarBlobUrl(null, USER_ID)).toBe(false);
        expect(isDeletableUserAvatarBlobUrl(undefined, USER_ID)).toBe(false);
        expect(isDeletableUserAvatarBlobUrl(12345, USER_ID)).toBe(false);
        expect(isDeletableUserAvatarBlobUrl(OLD_AVATAR_URL, "")).toBe(false);
        expect(isDeletableUserAvatarBlobUrl(OLD_AVATAR_URL, "user/1")).toBe(false);
    });

    test("updateUserProfileImage sanitizes database errors and never deletes blob on DB failure", async () => {
        const logged: Array<{ message: string; error: unknown }> = [];
        let deleteCalled = false;
        let revalidated = false;

        const dbError = new Error(
            "PrismaClientKnownRequestError: Unique constraint failed on users_email_key",
        );

        const saveResult = await updateUserProfileImage(
            { userId: USER_ID, imageUrl: NEW_AVATAR_URL },
            {
                getCurrentImage: async () => OLD_AVATAR_URL,
                saveNewImage: async () => {
                    throw dbError;
                },
                deleteBlob: async () => {
                    deleteCalled = true;
                },
                revalidateProfile: () => {
                    revalidated = true;
                },
                logError: (message, error) => logged.push({ message, error }),
            },
        );

        expect(saveResult).toEqual({
            success: false,
            error: PROFILE_IMAGE_UPDATE_ERROR_MESSAGE,
        });
        if (!saveResult.success) {
            expect(saveResult.error).not.toContain("DB error");
            expect(saveResult.error).not.toContain("Prisma");
            expect(saveResult.error).not.toContain("users_email_key");
        }
        expect(deleteCalled).toBe(false);
        expect(revalidated).toBe(false);
        expect(logged).toHaveLength(1);
        expect(logged[0]?.error).toBe(dbError);

        const readResult = await updateUserProfileImage(
            { userId: USER_ID, imageUrl: NEW_AVATAR_URL },
            {
                getCurrentImage: async () => {
                    throw dbError;
                },
                saveNewImage: async () => {},
                deleteBlob: async () => {
                    deleteCalled = true;
                },
                revalidateProfile: () => {
                    revalidated = true;
                },
                logError: () => {},
            },
        );

        expect(readResult).toEqual({
            success: false,
            error: PROFILE_IMAGE_UPDATE_ERROR_MESSAGE,
        });
        expect(deleteCalled).toBe(false);
        expect(revalidated).toBe(false);
    });

    test("updateUserProfileImage deletes previous eligible blob strictly after saveNewImage succeeds", async () => {
        const callOrder: string[] = [];
        let deletedUrl: string | null = null;

        const result = await updateUserProfileImage(
            { userId: USER_ID, imageUrl: NEW_AVATAR_URL },
            {
                getCurrentImage: async () => {
                    callOrder.push("getCurrentImage");
                    return OLD_AVATAR_URL;
                },
                saveNewImage: async () => {
                    callOrder.push("saveNewImage");
                },
                deleteBlob: async (blobUrl) => {
                    callOrder.push("deleteBlob");
                    deletedUrl = blobUrl;
                },
                revalidateProfile: () => {
                    callOrder.push("revalidateProfile");
                },
            },
        );

        expect(result).toEqual({ success: true });
        expect(deletedUrl).toBe(OLD_AVATAR_URL);
        expect(callOrder).toEqual([
            "getCurrentImage",
            "saveNewImage",
            "deleteBlob",
            "revalidateProfile",
        ]);
    });

    test("shouldDeletePreviousAvatarBlob skips null, identical URLs, same origin+pathname, external and foreign blobs", () => {
        expect(shouldDeletePreviousAvatarBlob(null, NEW_AVATAR_URL, USER_ID)).toBe(false);
        expect(shouldDeletePreviousAvatarBlob(NEW_AVATAR_URL, NEW_AVATAR_URL, USER_ID)).toBe(false);
        expect(
            shouldDeletePreviousAvatarBlob(
                `${NEW_AVATAR_URL}?v=1`,
                `${NEW_AVATAR_URL}?v=2`,
                USER_ID,
            ),
        ).toBe(false);
        expect(
            shouldDeletePreviousAvatarBlob(
                "https://lh3.googleusercontent.com/a/avatar",
                NEW_AVATAR_URL,
                USER_ID,
            ),
        ).toBe(false);
        expect(
            shouldDeletePreviousAvatarBlob("/uploads/avatars/user_1-123.png", NEW_AVATAR_URL, USER_ID),
        ).toBe(false);
        expect(
            shouldDeletePreviousAvatarBlob(
                "https://abc123.public.blob.vercel-storage.com/avatars/user_2-123.png",
                NEW_AVATAR_URL,
                USER_ID,
            ),
        ).toBe(false);
        expect(shouldDeletePreviousAvatarBlob(OLD_AVATAR_URL, NEW_AVATAR_URL, USER_ID)).toBe(true);
    });

    test("updateUserProfileImage treats deleteBlob failures as best-effort after DB update", async () => {
        const logged: Array<{ message: string; error: unknown }> = [];
        let revalidated = false;
        const deleteError = new Error("Blob delete timeout");

        const result = await updateUserProfileImage(
            { userId: USER_ID, imageUrl: NEW_AVATAR_URL },
            {
                getCurrentImage: async () => OLD_AVATAR_URL,
                saveNewImage: async () => {},
                deleteBlob: async () => {
                    throw deleteError;
                },
                revalidateProfile: () => {
                    revalidated = true;
                },
                logError: (message, error) => logged.push({ message, error }),
            },
        );

        expect(result).toEqual({ success: true });
        expect(revalidated).toBe(true);
        expect(logged).toHaveLength(1);
        expect(logged[0]?.error).toBe(deleteError);
    });

    test("updateUserProfileImage rejects unauthorized new imageUrl before touching DB or Blob", async () => {
        let called = false;

        const result = await updateUserProfileImage(
            { userId: USER_ID, imageUrl: "https://attacker.com/x.png" },
            {
                getCurrentImage: async () => {
                    called = true;
                    return OLD_AVATAR_URL;
                },
                saveNewImage: async () => {
                    called = true;
                },
                deleteBlob: async () => {
                    called = true;
                },
            },
        );

        expect(result).toEqual({
            success: false,
            error: INVALID_PROFILE_IMAGE_URL_ERROR_MESSAGE,
        });
        expect(called).toBe(false);
    });
});
