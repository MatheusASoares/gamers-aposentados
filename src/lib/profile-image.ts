import { isValidScreenshotUrl } from "./file-validation";

export const PROFILE_IMAGE_UPDATE_ERROR_MESSAGE =
    "Falha ao atualizar a imagem de perfil. Tente novamente.";
export const INVALID_PROFILE_IMAGE_URL_ERROR_MESSAGE =
    "URL de imagem não permitida. Apenas imagens enviadas pelo sistema ou de provedores autorizados são aceitas.";

const VERCEL_BLOB_ROOT_DOMAIN = "blob.vercel-storage.com";
const VERCEL_BLOB_PUBLIC_SUFFIX = ".public.blob.vercel-storage.com";
const AVATARS_PATH_PREFIX = "/avatars/";

export type UpdateProfileImageResult =
    | { success: true }
    | { success: false; error: string };

export type UpdateProfileImageDeps = {
    getCurrentImage: (userId: string) => Promise<string | null | undefined>;
    saveNewImage: (userId: string, imageUrl: string) => Promise<void>;
    deleteBlob: (blobUrl: string) => Promise<void>;
    revalidateProfile?: () => void;
    logError?: (message: string, error: unknown) => void;
};

export function isVercelBlobHost(hostname: string): boolean {
    const normalized = hostname.toLowerCase();
    return (
        normalized === VERCEL_BLOB_ROOT_DOMAIN ||
        (normalized.endsWith(VERCEL_BLOB_PUBLIC_SUFFIX) &&
            normalized.length > VERCEL_BLOB_PUBLIC_SUFFIX.length)
    );
}

export function isDeletableUserAvatarBlobUrl(urlStr: unknown, userId: string): boolean {
    if (typeof urlStr !== "string" || typeof userId !== "string") {
        return false;
    }

    const trimmedUrl = urlStr.trim();
    const trimmedUserId = userId.trim();
    if (!trimmedUrl || !trimmedUserId) {
        return false;
    }

    if (
        trimmedUserId.includes("/") ||
        trimmedUserId.includes("\\") ||
        trimmedUserId.includes("..")
    ) {
        return false;
    }

    let parsed: URL;
    try {
        parsed = new URL(trimmedUrl);
    } catch {
        return false;
    }

    if (parsed.protocol !== "https:") {
        return false;
    }
    if (parsed.username || parsed.password) {
        return false;
    }
    if (parsed.port && parsed.port !== "443") {
        return false;
    }
    if (!isVercelBlobHost(parsed.hostname)) {
        return false;
    }

    let decodedPathname: string;
    try {
        decodedPathname = decodeURIComponent(parsed.pathname);
    } catch {
        return false;
    }

    if (
        parsed.pathname.includes("..") ||
        decodedPathname.includes("..") ||
        decodedPathname.includes("\\") ||
        decodedPathname.includes("//")
    ) {
        return false;
    }

    const expectedPrefix = `${AVATARS_PATH_PREFIX}${trimmedUserId}-`;
    if (!decodedPathname.startsWith(expectedPrefix)) {
        return false;
    }

    const fileSegment = decodedPathname.slice(AVATARS_PATH_PREFIX.length);
    if (fileSegment.includes("/")) {
        return false;
    }

    const filenameAfterPrefix = decodedPathname.slice(expectedPrefix.length);
    return filenameAfterPrefix.length > 0;
}

export function shouldDeletePreviousAvatarBlob(
    previousImageUrl: unknown,
    nextImageUrl: string,
    userId: string,
): previousImageUrl is string {
    if (typeof previousImageUrl !== "string") {
        return false;
    }

    const trimmedPrev = previousImageUrl.trim();
    const trimmedNext = nextImageUrl.trim();
    if (!trimmedPrev || trimmedPrev === trimmedNext) {
        return false;
    }

    try {
        const prevParsed = new URL(trimmedPrev);
        const nextParsed = new URL(trimmedNext);
        if (prevParsed.origin === nextParsed.origin && prevParsed.pathname === nextParsed.pathname) {
            return false;
        }
    } catch {
        // Fallback to strict deletable URL validation below.
    }

    return isDeletableUserAvatarBlobUrl(trimmedPrev, userId);
}

export async function updateUserProfileImage(
    params: { userId: string; imageUrl: string },
    deps: UpdateProfileImageDeps,
): Promise<UpdateProfileImageResult> {
    if (!isValidScreenshotUrl(params.imageUrl)) {
        return {
            success: false,
            error: INVALID_PROFILE_IMAGE_URL_ERROR_MESSAGE,
        };
    }

    const normalizedImageUrl = params.imageUrl.trim();
    const logError = deps.logError ?? ((message: string, error: unknown) => console.error(message, error));

    try {
        const previousImageUrl = await deps.getCurrentImage(params.userId);
        await deps.saveNewImage(params.userId, normalizedImageUrl);

        if (shouldDeletePreviousAvatarBlob(previousImageUrl, normalizedImageUrl, params.userId)) {
            try {
                await deps.deleteBlob(previousImageUrl.trim());
            } catch (deleteError) {
                logError("[updateProfileImage] Failed to delete previous avatar blob:", deleteError);
            }
        }

        deps.revalidateProfile?.();
        return { success: true };
    } catch (error) {
        logError("[updateProfileImage] Error:", error);
        return {
            success: false,
            error: PROFILE_IMAGE_UPDATE_ERROR_MESSAGE,
        };
    }
}
