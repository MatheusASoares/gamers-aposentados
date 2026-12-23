import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
    GUILD_INVITE_CODE_MAX,
    GUILD_INVITE_CODE_MIN,
    deriveInviteCodeFromGuildName,
} from "../src/lib/guild-validation";

const GUILD_COMPONENTS_DIR = path.resolve(process.cwd(), "src/components/guild");

function readGuildComponent(fileName: string): string {
    return fs.readFileSync(path.join(GUILD_COMPONENTS_DIR, fileName), "utf8");
}

test.describe("UX03 — Proteção de inviteCode ao renomear guilda e a11y dos modais M2", () => {
    test("deriveInviteCodeFromGuildName normaliza acentos, símbolos e respeita limites de A1", () => {
        expect(deriveInviteCodeFromGuildName("Guilda dos Fundadores")).toBe("GUILDADOSFUNDADORES");
        expect(deriveInviteCodeFromGuildName("Esquadrão Ação #01!")).toBe("ESQUADRAOACAO01");
        expect(deriveInviteCodeFromGuildName("a".repeat(40))).toBe("A".repeat(GUILD_INVITE_CODE_MAX));
        expect(deriveInviteCodeFromGuildName("a".repeat(GUILD_INVITE_CODE_MIN))).toBe(
            "A".repeat(GUILD_INVITE_CODE_MIN)
        );
        expect(deriveInviteCodeFromGuildName("ab")).toBeNull();
        expect(deriveInviteCodeFromGuildName("   ")).toBeNull();
        expect(deriveInviteCodeFromGuildName("!@#$")).toBeNull();
    });

    test("GuildSettingsModal preserva inviteCode ao renomear e oferece ações explícitas (Decisão 1A)", () => {
        const settings = readGuildComponent("GuildSettingsModal.tsx");

        expect(settings).not.toContain("isCustomCode");
        expect(settings).not.toContain("Reativo ao nome");
        expect(settings).toContain("deriveInviteCodeFromGuildName(name)");
        expect(settings).toContain("Derivar do nome");
        expect(settings).toContain("Restaurar atual");
        expect(settings).toContain(
            "Alterar o código invalida links de convite compartilhados anteriormente."
        );
        expect(settings).toContain("maxLength={GUILD_INVITE_CODE_MAX}");

        // handleNameChange apenas atualiza o nome
        expect(settings).toMatch(
            /const handleNameChange = \(newName: string\) => \{\s*setName\(newName\);\s*\};/
        );

        // Erros principal e de exclusão usam role="alert"
        expect((settings.match(/role="alert"/g) ?? []).length).toBeGreaterThanOrEqual(2);
    });

    test("CreateGuildModal associa htmlFor/id, adiciona role='group'/aria-pressed, role='alert' e reseta ao fechar/reabrir (Decisão 2A)", () => {
        const createModal = readGuildComponent("CreateGuildModal.tsx");

        for (const fieldId of [
            "create-guild-name",
            "create-guild-description",
            "create-guild-main-nominations",
            "create-guild-side-nominations",
        ]) {
            expect(createModal).toContain(`htmlFor="${fieldId}"`);
            expect(createModal).toContain(`id="${fieldId}"`);
        }

        // Nenhum <label> solto sem htmlFor
        const labels = createModal.match(/<label\b[^>]*>/g) ?? [];
        expect(labels.length).toBe(4);
        for (const labelTag of labels) {
            expect(labelTag).toContain("htmlFor=");
        }

        expect(createModal).toContain('id="create-guild-quest-mode-label"');
        expect(createModal).toContain('role="group"');
        expect(createModal).toContain('aria-labelledby="create-guild-quest-mode-label"');
        expect(createModal).toContain('aria-pressed={questMode === "ONLY_MAIN"}');
        expect(createModal).toContain('aria-pressed={questMode === "MAIN_AND_SIDE"}');
        expect(createModal).toContain('role="alert"');
        expect(createModal).toContain("const resetForm = () => {");
        expect(createModal).toContain("const handleClose = () => {");
        expect(createModal).toContain("if (isOpen) {");
        expect(createModal).toContain("onOpenChange={(open) => !open && handleClose()}");
    });

    test("JoinGuildModal alinha maxLength com A1, associa htmlFor/id, role='alert' e reseta ao fechar/reabrir (Decisões 2A e 3A)", () => {
        const joinModal = readGuildComponent("JoinGuildModal.tsx");

        expect(joinModal).toContain('htmlFor="join-guild-invite-code"');
        expect(joinModal).toContain('id="join-guild-invite-code"');
        expect(joinModal).toContain("maxLength={GUILD_INVITE_CODE_MAX}");
        expect(joinModal).not.toContain("maxLength={20}");
        expect(joinModal).toContain('role="alert"');
        expect(joinModal).toContain("const resetForm = () => {");
        expect(joinModal).toContain("const handleClose = () => {");
        expect(joinModal).toContain("if (isOpen) {");
        expect(joinModal).toContain("onOpenChange={(open) => !open && handleClose()}");
    });

    test("AcceptInviteButton exibe erro com role='alert', aria-busy e focus-visible:ring-2", () => {
        const acceptBtn = readGuildComponent("AcceptInviteButton.tsx");

        expect(acceptBtn).toContain('role="alert"');
        expect(acceptBtn).toContain("aria-busy={isLoading}");
        expect(acceptBtn).toContain("focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bd0df2]");
    });
});
