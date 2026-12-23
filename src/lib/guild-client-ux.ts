export const DEFAULT_MASCOT_BASE_PATH = "/assets/guild/mascots/kuro-bot";

export interface MascotMediaSources {
    baseAssetPath: string;
    videoWebmSrc: string;
    videoMp4Src: string;
    imagePngSrc: string;
}

export function resolveMascotMediaSources(assetUrl?: string | null): MascotMediaSources {
    const trimmed = assetUrl?.trim();
    const normalizedBase = trimmed
        ? trimmed.replace(/\.(webm|mp4|png|webp)$/i, "")
        : DEFAULT_MASCOT_BASE_PATH;
    const baseAssetPath = normalizedBase || DEFAULT_MASCOT_BASE_PATH;

    return {
        baseAssetPath,
        videoWebmSrc: `${baseAssetPath}.webm`,
        videoMp4Src: `${baseAssetPath}.mp4`,
        imagePngSrc: `${baseAssetPath}.png`,
    };
}

export function shouldEnableMascotParallax(options: {
    interactive: boolean;
    hasFinePointer: boolean;
    prefersReducedMotion: boolean;
}): boolean {
    return options.interactive && options.hasFinePointer && !options.prefersReducedMotion;
}

export async function copyTextSafely(
    text: string,
    clipboard?: Pick<Clipboard, "writeText"> | null
): Promise<{ ok: boolean }> {
    if (!clipboard || typeof clipboard.writeText !== "function") {
        return { ok: false };
    }

    try {
        await clipboard.writeText(text);
        return { ok: true };
    } catch {
        return { ok: false };
    }
}
