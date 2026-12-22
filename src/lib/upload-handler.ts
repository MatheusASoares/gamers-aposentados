import {
    ALLOWED_UPLOAD_FOLDERS,
    isValidUploadFolder,
    MAX_UPLOAD_CONTENT_LENGTH_BYTES,
    MAX_UPLOAD_FILE_BYTES,
    type AllowedImageMimeType,
    validateContentLengthHeader,
    validateUploadFile,
} from "./file-validation";
import type { InMemoryRateLimiter } from "./rate-limiter";

export const UPLOAD_RATE_LIMIT = 10;
export const UPLOAD_RATE_LIMIT_WINDOW_SECONDS = 60;

export interface UploadRequestLike {
    headers: Pick<Headers, "get">;
    formData: () => Promise<FormData>;
}

export type UploadHandlerResult =
    | { status: 200; body: { url: string } }
    | { status: 400 | 401 | 413 | 429 | 500; body: { error: string } };

export interface UploadHandlerDeps {
    getUserId: () => Promise<string | null | undefined>;
    limiter: Pick<InMemoryRateLimiter, "check">;
    putBlob: (
        filename: string,
        body: Buffer,
        options: {
            access: "public";
            addRandomSuffix: true;
            contentType: AllowedImageMimeType;
        },
    ) => Promise<{ url: string }>;
    now?: () => number;
    logError?: (message: string, error: unknown) => void;
}

export async function handleUploadRequest(
    request: UploadRequestLike,
    deps: UploadHandlerDeps,
): Promise<UploadHandlerResult> {
    const now = deps.now ?? Date.now;
    const logError = deps.logError ?? console.error;

    try {
        const userId = await deps.getUserId();
        if (!userId) {
            return { status: 401, body: { error: "Não autorizado." } };
        }

        const rl = deps.limiter.check(
            `upload:user:${userId}`,
            UPLOAD_RATE_LIMIT,
            UPLOAD_RATE_LIMIT_WINDOW_SECONDS,
        );
        if (!rl.success) {
            return {
                status: 429,
                body: { error: "Limite de uploads excedido. Aguarde 1 minuto." },
            };
        }

        const contentLengthCheck = validateContentLengthHeader(
            request.headers.get("content-length"),
            MAX_UPLOAD_CONTENT_LENGTH_BYTES,
        );
        if (!contentLengthCheck.ok) {
            return {
                status: contentLengthCheck.status,
                body: { error: contentLengthCheck.error },
            };
        }

        const formData = await request.formData();
        const rawFile = formData.get("file");

        if (!(rawFile instanceof File)) {
            return { status: 400, body: { error: "Nenhum arquivo válido foi enviado." } };
        }

        const validation = await validateUploadFile(rawFile, MAX_UPLOAD_FILE_BYTES);
        if (!validation.ok) {
            return {
                status: validation.status,
                body: { error: validation.error },
            };
        }

        const rawFolder = formData.get("folder");
        if (rawFolder !== null && rawFolder !== undefined && rawFolder !== "") {
            if (!isValidUploadFolder(rawFolder)) {
                return {
                    status: 400,
                    body: {
                        error: `Pasta de upload inválida. Pastas permitidas: ${ALLOWED_UPLOAD_FOLDERS.join(", ")}.`,
                    },
                };
            }
        }

        const folder = typeof rawFolder === "string" && rawFolder ? rawFolder : "avatars";
        const filename = `${folder}/${userId}-${now()}.${validation.extension}`;

        const blob = await deps.putBlob(filename, validation.buffer, {
            access: "public",
            addRandomSuffix: true,
            contentType: validation.mimeType,
        });

        return { status: 200, body: { url: blob.url } };
    } catch (error) {
        logError("[/api/upload] Error:", error);
        return { status: 500, body: { error: "Falha ao enviar arquivo." } };
    }
}
