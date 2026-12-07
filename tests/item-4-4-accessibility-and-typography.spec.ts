import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function readSrc(relPath: string): string {
    return fs.readFileSync(path.join(ROOT, relPath), "utf-8");
}

test.describe("Item 4.4 - Acessibilidade (WCAG) & Política Anti-Microtexto", () => {
    test("GuildMascotCompanion e GuildSettingsModal expõem atributos WCAG obrigatórios", () => {
        const mascot = readSrc("src/components/guild/GuildMascotCompanion.tsx");
        expect(mascot).toContain('role={interactive ? "button" : undefined}');
        expect(mascot).toContain("tabIndex={interactive ? 0 : undefined}");
        expect(mascot).toContain("onKeyDown={");
        expect(mascot).toContain("aria-label={");

        const guildSettings = readSrc("src/components/guild/GuildSettingsModal.tsx");
        expect(guildSettings).toContain('htmlFor="guild-settings-name"');
        expect(guildSettings).toContain('id="guild-settings-name"');
        expect(guildSettings).toContain('htmlFor="guild-settings-invite-code"');
        expect(guildSettings).toContain('id="guild-settings-invite-code"');
        expect(guildSettings).toContain('htmlFor="guild-settings-description"');
        expect(guildSettings).toContain('id="guild-settings-description"');
        expect(guildSettings).toContain('htmlFor="guild-settings-main-nominations"');
        expect(guildSettings).toContain('id="guild-settings-main-nominations"');
        expect(guildSettings).toContain('htmlFor="guild-settings-side-nominations"');
        expect(guildSettings).toContain('id="guild-settings-side-nominations"');
        expect(guildSettings).toContain('aria-label="Indicações por Membro (Main Quest)"');
        expect(guildSettings).toContain('aria-label="Indicações por Membro (Side Quest)"');
        expect(guildSettings).toContain("aria-pressed={");
    });

    test("componentes corrigidos respeitam o mínimo tipográfico text-xs (sem text-[9px] ou text-[10px])", () => {
        const files = [
            "src/components/guild/GuildMascotCompanion.tsx",
            "src/components/guild/GuildSettingsModal.tsx",
            "src/components/game/PersonalQuestHub.tsx",
            "src/components/contracts/NoticeBoardMuralClient.tsx",
            "src/components/auth/settings-modal.tsx",
        ];

        for (const file of files) {
            const src = readSrc(file);
            expect(src, `${file} não deve conter text-[9px]`).not.toContain("text-[9px]");
            expect(src, `${file} não deve conter text-[10px]`).not.toContain("text-[10px]");
        }
    });
});
