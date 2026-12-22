export const MAX_UPLOAD_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_UPLOAD_MULTIPART_OVERHEAD_BYTES = 64 * 1024; // 64 KB
export const MAX_UPLOAD_CONTENT_LENGTH_BYTES =
    MAX_UPLOAD_FILE_BYTES + MAX_UPLOAD_MULTIPART_OVERHEAD_BYTES;

/**
 * MIME types de imagem permitidos no upload (Allowlist estrita; bloqueia SVG e outros tipos).
 */
export const ALLOWED_IMAGE_MIME_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
] as const;
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];
export type DetectedImageExtension = "png" | "jpg" | "webp" | "gif";

export type DetectedImageFormat = {
    mimeType: AllowedImageMimeType;
    extension: DetectedImageExtension;
};

export type ContentLengthValidationResult =
    | { ok: true }
    | { ok: false; status: 400 | 413; error: string };

export type UploadFileValidationResult =
    | {
          ok: true;
          buffer: Buffer;
          mimeType: AllowedImageMimeType;
          extension: DetectedImageExtension;
      }
    | { ok: false; status: 400 | 413; error: string };

/**
 * Normaliza o MIME type declarado para comparação consistente.
 */
export function normalizeMimeType(mimeType: unknown): string {
    return typeof mimeType === "string" ? mimeType.trim().toLowerCase() : "";
}

/**
 * Valida se o MIME type pertence à allowlist estrita de imagens suportadas.
 */
export function isAllowedImageMimeType(mimeType: unknown): mimeType is AllowedImageMimeType {
    return (
        typeof mimeType === "string" &&
        (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType)
    );
}

/**
 * Identifica o formato real de uma imagem pelos magic bytes.
 * Suporta: PNG, JPEG/JPG, GIF e WEBP. Não permite SVG por razões de segurança.
 */
export function detectImageFormatFromBytes(uint8: Uint8Array): DetectedImageFormat | null {
    if (uint8.length < 12) {
        return null;
    }

    // 1. PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        uint8[0] === 0x89 &&
        uint8[1] === 0x50 &&
        uint8[2] === 0x4E &&
        uint8[3] === 0x47 &&
        uint8[4] === 0x0D &&
        uint8[5] === 0x0A &&
        uint8[6] === 0x1A &&
        uint8[7] === 0x0A
    ) {
        return { mimeType: "image/png", extension: "png" };
    }

    // 2. JPEG: FF D8 FF
    if (
        uint8[0] === 0xff &&
        uint8[1] === 0xd8 &&
        uint8[2] === 0xff
    ) {
        return { mimeType: "image/jpeg", extension: "jpg" };
    }

    // 3. GIF: 47 49 46 38 [37 ou 39] 61 ("GIF87a" ou "GIF89a")
    if (
        uint8[0] === 0x47 && // G
        uint8[1] === 0x49 && // I
        uint8[2] === 0x46 && // F
        uint8[3] === 0x38 && // 8
        (uint8[4] === 0x37 || uint8[4] === 0x39) && // 7 ou 9
        uint8[5] === 0x61    // a
    ) {
        return { mimeType: "image/gif", extension: "gif" };
    }

    // 4. WEBP: RIFF (bytes 0-3) e WEBP (bytes 8-11)
    // RIFF: 52 49 46 46
    // WEBP: 57 45 42 50
    if (
        uint8[0] === 0x52 &&
        uint8[1] === 0x49 &&
        uint8[2] === 0x46 &&
        uint8[3] === 0x46 &&
        uint8[8] === 0x57 &&
        uint8[9] === 0x45 &&
        uint8[10] === 0x42 &&
        uint8[11] === 0x50
    ) {
        return { mimeType: "image/webp", extension: "webp" };
    }

    return null;
}

/**
 * Lê os primeiros 12 bytes de um Blob/File e retorna o formato de imagem detectado.
 */
export async function detectImageFormat(file: Blob): Promise<DetectedImageFormat | null> {
    try {
        const buffer = await file.slice(0, 12).arrayBuffer();
        const uint8 = new Uint8Array(buffer);
        return detectImageFormatFromBytes(uint8);
    } catch {
        return null;
    }
}

/**
 * Valida se os bytes iniciais de um arquivo correspondem a assinaturas conhecidas de imagens seguras.
 * Suporta: PNG, JPEG/JPG, GIF e WEBP. Não permite SVG por razões de segurança.
 */
export async function validateImageMagicBytes(file: File): Promise<boolean> {
    return (await detectImageFormat(file)) !== null;
}

/**
 * Valida o cabeçalho Content-Length antes do parse de multipart/form-data.
 */
export function validateContentLengthHeader(
    contentLengthHeader: string | null,
    maxBytes: number = MAX_UPLOAD_CONTENT_LENGTH_BYTES,
): ContentLengthValidationResult {
    if (contentLengthHeader === null) {
        return { ok: true };
    }

    const trimmed = contentLengthHeader.trim();
    if (!/^\d+$/.test(trimmed)) {
        return {
            ok: false,
            status: 400,
            error: "Cabeçalho Content-Length inválido.",
        };
    }

    const bytes = Number(trimmed);
    if (!Number.isSafeInteger(bytes) || bytes < 0) {
        return {
            ok: false,
            status: 400,
            error: "Cabeçalho Content-Length inválido.",
        };
    }

    if (bytes > maxBytes) {
        return {
            ok: false,
            status: 413,
            error: "Payload muito grande. O tamanho máximo permitido é 2 MB.",
        };
    }

    return { ok: true };
}

/**
 * Valida tamanho, MIME declarado (allowlist estrita), magic bytes e correspondência anti-spoofing.
 * Retorna o Buffer validado junto com mimeType e extensão derivados exclusivamente dos magic bytes.
 */
export async function validateUploadFile(
    file: File,
    maxBytes: number = MAX_UPLOAD_FILE_BYTES,
): Promise<UploadFileValidationResult> {
    if (file.size === 0) {
        return {
            ok: false,
            status: 400,
            error: "Arquivo vazio não é permitido.",
        };
    }

    if (file.size > maxBytes) {
        return {
            ok: false,
            status: 413,
            error: "Arquivo muito grande. O tamanho máximo permitido é 2 MB.",
        };
    }

    const declaredMime = normalizeMimeType(file.type);
    if (!isAllowedImageMimeType(declaredMime)) {
        return {
            ok: false,
            status: 400,
            error: "Tipo de imagem não permitido. Use PNG, JPEG, WEBP ou GIF.",
        };
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);

    if (bytes.byteLength === 0) {
        return {
            ok: false,
            status: 400,
            error: "Arquivo vazio não é permitido.",
        };
    }

    if (bytes.byteLength > maxBytes) {
        return {
            ok: false,
            status: 413,
            error: "Arquivo muito grande. O tamanho máximo permitido é 2 MB.",
        };
    }

    const detected = detectImageFormatFromBytes(bytes);
    if (!detected) {
        return {
            ok: false,
            status: 400,
            error: "Conteúdo de imagem inválido ou não suportado.",
        };
    }

    if (detected.mimeType !== declaredMime) {
        return {
            ok: false,
            status: 400,
            error: "Tipo de arquivo declarado não corresponde ao conteúdo da imagem.",
        };
    }

    return {
        ok: true,
        buffer: Buffer.from(arrayBuffer),
        mimeType: detected.mimeType,
        extension: detected.extension,
    };
}

/**
 * Pastas permitidas para armazenamento de uploads (Allowlist de segurança)
 */
export const ALLOWED_UPLOAD_FOLDERS = ["avatars", "screenshots", "covers"] as const;
export type AllowedUploadFolder = (typeof ALLOWED_UPLOAD_FOLDERS)[number];

/**
 * Valida se a pasta informada pertence à allowlist de pastas permitidas.
 */
export function isValidUploadFolder(folder: unknown): folder is AllowedUploadFolder {
    return typeof folder === "string" && (ALLOWED_UPLOAD_FOLDERS as readonly string[]).includes(folder);
}

/**
 * Extensões de imagem permitidas no upload.
 */
export const ALLOWED_IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp"] as const;
export type AllowedImageExtension = (typeof ALLOWED_IMAGE_EXTENSIONS)[number];

/**
 * Extrai e sanitiza a extensão do arquivo garantindo apenas extensões válidas e seguras.
 */
export function sanitizeFileExtension(filename: string): string {
    const rawExtension = filename.split(".").pop()?.toLowerCase() || "";
    const cleanExtension = rawExtension.replace(/[^a-z0-9]/g, "");
    if ((ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(cleanExtension)) {
        return cleanExtension;
    }
    return "webp";
}

/**
 * Domínios e padrões de host autorizados para URLs de screenshots e imagens (Allowlist contra SSRF e IP tracking)
 */
export const ALLOWED_IMAGE_HOSTS = [
    "blob.vercel-storage.com",
    "images.igdb.com",
    "images.unsplash.com",
    "steamcdn-a.akamaihd.net",
] as const;

/**
 * Valida se uma URL de screenshot informada é segura e pertence a uma origem autorizada.
 * Proteção contra CWE-20, IP Tracking não consentido e SSRF.
 */
export function isValidScreenshotUrl(urlStr: unknown): boolean {
    if (typeof urlStr !== "string") {
        return false;
    }

    const trimmed = urlStr.trim();
    if (!trimmed) {
        return false;
    }

    // 1. Caminhos relativos locais seguros (/uploads/...)
    if (trimmed.startsWith("/uploads/")) {
        // Bloquear path traversal e caracteres perigosos
        if (
            trimmed.includes("..") ||
            trimmed.includes(":") ||
            trimmed.includes("//") ||
            trimmed.includes("\\")
        ) {
            return false;
        }
        return true;
    }

    // 2. URLs absolutas
    try {
        const parsed = new URL(trimmed);

        const isLocalhost =
            parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";

        // Protocolo deve ser HTTPS (ou HTTP estritamente para localhost em ambiente de teste/dev)
        if (parsed.protocol !== "https:") {
            if (!isLocalhost || parsed.protocol !== "http:") {
                return false;
            }
        }

        // Portas não padronizadas são restritas a localhost em dev/test
        if (parsed.port && parsed.port !== "443" && parsed.port !== "80") {
            if (!isLocalhost || process.env.NODE_ENV === "production") {
                return false;
            }
        }

        const hostname = parsed.hostname.toLowerCase();

        // Vercel Blob Storage (*.public.blob.vercel-storage.com ou blob.vercel-storage.com)
        if (
            hostname === "blob.vercel-storage.com" ||
            hostname.endsWith(".public.blob.vercel-storage.com")
        ) {
            return true;
        }

        // CDNs da Steam
        if (
            hostname.endsWith(".steamstatic.com") ||
            hostname === "steamcdn-a.akamaihd.net"
        ) {
            return true;
        }

        // IGDB e Unsplash
        if (
            hostname === "images.igdb.com" ||
            hostname === "images.unsplash.com"
        ) {
            return true;
        }

        // Localhost em ambiente de desenvolvimento ou testes
        if (isLocalhost && process.env.NODE_ENV !== "production") {
            return true;
        }

        return false;
    } catch {
        return false;
    }
}


