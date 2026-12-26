import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
    DEFAULT_MASCOT_BASE_PATH,
    pickRandomMascotPhrase,
    resolveMascotMediaSources,
    shouldEnableMascotParallax,
    copyTextSafely,
} from "../src/lib/guild-client-ux";

function readRepoFile(relativePath: string): string {
    return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
}

test.describe("M2 — Vídeo/motion do mascote, clipboard seguro e select-none", () => {
    test("resolveMascotMediaSources normaliza extensões e aplica fallback padrão", () => {
        expect(resolveMascotMediaSources("/assets/guild/mascots/palico-felyne.webm")).toEqual({
            baseAssetPath: "/assets/guild/mascots/palico-felyne",
            videoWebmSrc: "/assets/guild/mascots/palico-felyne.webm",
            videoMp4Src: "/assets/guild/mascots/palico-felyne.mp4",
            imagePngSrc: "/assets/guild/mascots/palico-felyne.png",
        });

        expect(resolveMascotMediaSources("/assets/guild/mascots/alduin-dragon.MP4")).toEqual({
            baseAssetPath: "/assets/guild/mascots/alduin-dragon",
            videoWebmSrc: "/assets/guild/mascots/alduin-dragon.webm",
            videoMp4Src: "/assets/guild/mascots/alduin-dragon.mp4",
            imagePngSrc: "/assets/guild/mascots/alduin-dragon.png",
        });

        expect(resolveMascotMediaSources("/assets/guild/mascots/kuro-bot.webp")).toEqual({
            baseAssetPath: "/assets/guild/mascots/kuro-bot",
            videoWebmSrc: "/assets/guild/mascots/kuro-bot.webm",
            videoMp4Src: "/assets/guild/mascots/kuro-bot.mp4",
            imagePngSrc: "/assets/guild/mascots/kuro-bot.png",
        });

        expect(resolveMascotMediaSources("  /assets/guild/mascots/luna-lovegood.png  ")).toEqual({
            baseAssetPath: "/assets/guild/mascots/luna-lovegood",
            videoWebmSrc: "/assets/guild/mascots/luna-lovegood.webm",
            videoMp4Src: "/assets/guild/mascots/luna-lovegood.mp4",
            imagePngSrc: "/assets/guild/mascots/luna-lovegood.png",
        });

        expect(resolveMascotMediaSources(null)).toEqual({
            baseAssetPath: DEFAULT_MASCOT_BASE_PATH,
            videoWebmSrc: `${DEFAULT_MASCOT_BASE_PATH}.webm`,
            videoMp4Src: `${DEFAULT_MASCOT_BASE_PATH}.mp4`,
            imagePngSrc: `${DEFAULT_MASCOT_BASE_PATH}.png`,
        });

        expect(resolveMascotMediaSources("   ")).toEqual({
            baseAssetPath: DEFAULT_MASCOT_BASE_PATH,
            videoWebmSrc: `${DEFAULT_MASCOT_BASE_PATH}.webm`,
            videoMp4Src: `${DEFAULT_MASCOT_BASE_PATH}.mp4`,
            imagePngSrc: `${DEFAULT_MASCOT_BASE_PATH}.png`,
        });
    });

    test("shouldEnableMascotParallax habilita apenas com interactive, ponteiro fino e sem reduced-motion", () => {
        expect(
            shouldEnableMascotParallax({
                interactive: true,
                hasFinePointer: true,
                prefersReducedMotion: false,
            })
        ).toBe(true);

        expect(
            shouldEnableMascotParallax({
                interactive: true,
                hasFinePointer: false,
                prefersReducedMotion: false,
            })
        ).toBe(false);

        expect(
            shouldEnableMascotParallax({
                interactive: true,
                hasFinePointer: true,
                prefersReducedMotion: true,
            })
        ).toBe(false);

        expect(
            shouldEnableMascotParallax({
                interactive: false,
                hasFinePointer: true,
                prefersReducedMotion: false,
            })
        ).toBe(false);
    });

    test("copyTextSafely retorna ok:true no sucesso e ok:false sem lançar em falhas ou clipboard ausente", async () => {
        const calls: string[] = [];
        const okResult = await copyTextSafely("https://example.com/invite/ABC-123", {
            writeText: async (text: string) => {
                calls.push(text);
            },
        });
        expect(okResult).toEqual({ ok: true });
        expect(calls).toEqual(["https://example.com/invite/ABC-123"]);

        const rejectedResult = await copyTextSafely("https://example.com/invite/ABC-123", {
            writeText: async () => {
                throw new Error("Permission denied");
            },
        });
        expect(rejectedResult).toEqual({ ok: false });

        expect(await copyTextSafely("test", null)).toEqual({ ok: false });
        expect(await copyTextSafely("test", undefined)).toEqual({ ok: false });
    });

    test("GuildMascotCompanion renderiza vídeo .webm vivo com autoplay/poster e respeita parallax pointer/reduced-motion", () => {
        const content = readRepoFile("src/components/guild/GuildMascotCompanion.tsx");
        const wardrobe = readRepoFile("src/components/guild/GuildRewardsCustomizationModule.tsx");

        const videoTagMatch = content.match(/<video[\s\S]*?\/>/);
        expect(videoTagMatch, "Tag <video> não encontrada").not.toBeNull();
        expect(videoTagMatch?.[0]).toContain("src={mediaSources.videoWebmSrc}");
        expect(videoTagMatch?.[0]).toContain("poster={mediaSources.imagePngSrc}");
        expect(videoTagMatch?.[0]).toContain("autoPlay");
        expect(videoTagMatch?.[0]).toContain("loop");
        expect(videoTagMatch?.[0]).toContain("muted");
        expect(videoTagMatch?.[0]).toContain("playsInline");
        expect(videoTagMatch?.[0]).toContain("onError={() => setVideoErrorMascotId(mascot.id)}");
        expect(content).not.toContain("<source");
        expect(content).toContain("videoRef");
        expect(content).toContain("video.play()");
        expect(content).toContain('"(pointer: fine)"');
        expect(content).toContain('"(prefers-reduced-motion: reduce)"');
        expect(content).toContain("shouldEnableMascotParallax");
        // Decisão 3A: preserva select-none apenas no widget clicável do mascote
        expect(content).toContain("relative flex flex-col items-center select-none");

        const wardrobeMascotMatch = wardrobe.match(/<GuildMascotCompanion[\s\S]*?\/>/);
        expect(wardrobeMascotMatch, "GuildMascotCompanion no armário não encontrado").not.toBeNull();
        expect(wardrobeMascotMatch?.[0]).toContain("animated={false}");
        expect(wardrobeMascotMatch?.[0]).not.toContain("animated={true}");
        expect(content).toContain("animated = true");
        expect(content).toContain("const shouldPlayVideo = Boolean(animated && !hasVideoError && mediaSources);");
    });

    test("pickRandomMascotPhrase sorteia aleatoriamente sem repetir a frase anterior", () => {
        expect(pickRandomMascotPhrase([])).toBeNull();
        expect(pickRandomMascotPhrase(["Única"])).toBe("Única");

        const phrases = ["A", "B", "C"];
        expect(pickRandomMascotPhrase(phrases, null, () => 0)).toBe("A");
        expect(pickRandomMascotPhrase(phrases, null, () => 0.99)).toBe("C");
        // Excluindo "A", pool vira ["B", "C"]
        expect(pickRandomMascotPhrase(phrases, "A", () => 0)).toBe("B");
        expect(pickRandomMascotPhrase(phrases, "A", () => 0.9)).toBe("C");

        const content = readRepoFile("src/components/guild/GuildMascotCompanion.tsx");
        expect(content).toContain("pickRandomMascotPhrase(phrases, lastPhraseRef.current)");
        expect(content).not.toContain("phraseIndex % phrases.length");
    });

    test("GuildHeader usa copyTextSafely, faz cleanup do timer e exibe erro inline acessível", () => {
        const content = readRepoFile("src/components/guild/GuildHeader.tsx");

        expect(content).toContain("copyTextSafely");
        expect(content).toContain("copyTimeoutRef");
        expect(content).toContain("clearTimeout(copyTimeoutRef.current)");
        expect(content).not.toContain("navigator.clipboard.writeText(");
        expect(content).toContain('role="alert"');
        expect(content).toContain("{copyError}");
    });

    test("containers de página em guild/page.tsx, invite/[code]/page.tsx e GuildEmptyState.tsx não usam select-none", () => {
        const guildPage = readRepoFile("src/app/(main)/guild/page.tsx");
        const invitePage = readRepoFile("src/app/(main)/invite/[code]/page.tsx");
        const emptyState = readRepoFile("src/components/guild/GuildEmptyState.tsx");

        expect(guildPage).not.toContain("select-none");
        expect(invitePage).not.toContain("select-none");
        expect(emptyState).not.toContain("select-none");
    });
});
