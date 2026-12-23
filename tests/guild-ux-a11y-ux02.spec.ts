import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const GUILD_COMPONENTS_DIR = path.resolve(process.cwd(), "src/components/guild");
const GUILD_PAGE_PATH = path.resolve(process.cwd(), "src/app/(main)/guild/page.tsx");

function readFile(filePath: string): string {
    return fs.readFileSync(filePath, "utf8");
}

function readGuildComponent(fileName: string): string {
    return readFile(path.join(GUILD_COMPONENTS_DIR, fileName));
}

test.describe("UX02 — Feedback de erro, sincronização de estado e a11y (Armário / Roster / Switcher)", () => {
    test("não existe nenhum alert() nativo nos componentes de guilda", () => {
        const files = fs
            .readdirSync(GUILD_COMPONENTS_DIR)
            .filter((file) => file.endsWith(".ts") || file.endsWith(".tsx"))
            .sort();

        const violations: string[] = [];

        for (const file of files) {
            const content = readGuildComponent(file);
            const lines = content.split(/\r?\n/);

            lines.forEach((line, index) => {
                if (/\balert\s*\(/.test(line)) {
                    violations.push(`${file}:${index + 1} -> ${line.trim()}`);
                }
            });
        }

        expect(violations, `Chamadas alert() encontradas:\n${violations.join("\n")}`).toEqual([]);
    });

    test("GuildRoster, GuildSwitcher e GuildRewardsCustomizationModule exibem banners inline role='alert' e tratam falhas", () => {
        const wardrobe = readGuildComponent("GuildRewardsCustomizationModule.tsx");
        const roster = readGuildComponent("GuildRoster.tsx");
        const switcher = readGuildComponent("GuildSwitcher.tsx");

        // Wardrobe
        expect(wardrobe).toContain('role="alert"');
        expect(wardrobe).toContain('aria-label="Fechar aviso de erro"');
        expect(wardrobe).toContain("if (res.success)");
        expect(wardrobe).toContain("} catch {");
        expect(wardrobe).toContain("setActionErrorState({");

        // Roster
        expect(roster).toContain('role="alert"');
        expect(roster).toContain('aria-label="Fechar aviso de erro"');
        expect(roster).toContain("if (!res.success)");
        expect(roster).toContain("} catch {");

        // Switcher (Decisão 1A: banner flutuante ancorado sob o trigger)
        expect(switcher).toContain('role="alert"');
        expect(switcher).toContain('aria-label="Fechar aviso de erro ao trocar de guilda"');
        expect(switcher).toContain("if (!res.success)");
        expect(switcher).toContain("} catch {");
        expect(switcher).toContain("top-full");
    });

    test("sincroniza o Armário e o Roster ao trocar de guilda (Decisão 2A: key + derivação de props)", () => {
        const pageSrc = readFile(GUILD_PAGE_PATH);
        const wardrobe = readGuildComponent("GuildRewardsCustomizationModule.tsx");

        expect(pageSrc).toMatch(/<GuildRewardsCustomizationModule[\s\S]*?key=\{activeGuild\.id\}/);
        expect(pageSrc).toMatch(/<GuildRoster[\s\S]*?key=\{activeGuild\.id\}/);

        expect(wardrobe).toContain("const resolveEquipped = (");
        expect(wardrobe).toContain("slot.guildId === guildId && slot.baseValue === serverValue");
        expect(wardrobe).not.toContain("useState<string | null>(equippedBanner)");
        expect(wardrobe).not.toContain("useState<string | null>(equippedEmblem)");
        expect(wardrobe).not.toContain("useState<string | null>(equippedTitle)");
        expect(wardrobe).not.toContain("useState<string | null>(equippedMascot");
        expect(wardrobe).not.toContain("useEffect");
    });

    test("preview HD de banner usa Dialog acessível e botão HD é acessível em mobile e foco (Decisão 3A)", () => {
        const wardrobe = readGuildComponent("GuildRewardsCustomizationModule.tsx");

        // Dialog acessível em vez de overlay cru
        expect(wardrobe).toContain('from "@/components/ui/dialog"');
        expect(wardrobe).toContain("<DialogContent");
        expect(wardrobe).toContain("<DialogTitle");
        expect(wardrobe).toContain("<DialogDescription");
        expect(wardrobe).toContain("Visualização em tela cheia do banner");
        expect(wardrobe).not.toContain("fixed inset-0 z-50");

        // Botão HD visível em mobile e acessível por foco
        expect(wardrobe).not.toContain("opacity-0 group-hover:opacity-100");
        expect(wardrobe).toContain("opacity-100 md:opacity-80 md:group-hover:opacity-100 md:group-focus-within:opacity-100 focus-visible:opacity-100");
        expect(wardrobe).toContain("px-3 py-1.5");
        expect(wardrobe).toContain("aria-label={`Visualizar banner ${item.name} em tela cheia (HD)`}");
        expect(wardrobe).toContain("focus-visible:ring-2");
    });

    test("abas do Armário implementam WAI-ARIA tablist/tab/tabpanel com navegação por teclado", () => {
        const wardrobe = readGuildComponent("GuildRewardsCustomizationModule.tsx");

        expect(wardrobe).toContain('role="tablist"');
        expect(wardrobe).toContain('role="tab"');
        expect(wardrobe).toContain("aria-selected={isSelected}");
        expect(wardrobe).toContain("aria-controls={`wardrobe-panel-${tabKey}`}");
        expect(wardrobe).toContain("tabIndex={isSelected ? 0 : -1}");
        expect(wardrobe).toContain("onKeyDown={(event) => handleTabKeyDown(event, index)}");
        expect(wardrobe).toContain('event.key === "ArrowRight"');
        expect(wardrobe).toContain('event.key === "ArrowLeft"');
        expect(wardrobe).toContain('event.key === "Home"');
        expect(wardrobe).toContain('event.key === "End"');

        for (const panel of ["mascot", "banner", "emblem", "title"]) {
            expect(wardrobe).toContain(`id="wardrobe-panel-${panel}"`);
            expect(wardrobe).toContain(`aria-labelledby="wardrobe-tab-${panel}"`);
        }
        expect((wardrobe.match(/role="tabpanel"/g) ?? []).length).toBe(4);
    });

    test("GuildSwitcher aplica focus-visible:ring e GuildRoster mantém aria-label + foco visível", () => {
        const switcher = readGuildComponent("GuildSwitcher.tsx");
        const roster = readGuildComponent("GuildRoster.tsx");

        expect(switcher).not.toMatch(/focus:outline-none(?!\s)/);
        expect(switcher).toContain("focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bd0df2]");
        expect(switcher).toContain("aria-busy={isSwitching}");

        expect(roster).toContain("aria-label={`Opções de ${m.name}`}");
        expect(roster).toContain("focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bd0df2]");
        expect(roster).toContain("focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400");
    });
});
