import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const GUILD_COMPONENTS_DIR = path.resolve(process.cwd(), "src/components/guild");

function getGuildComponentFiles(): string[] {
    return fs
        .readdirSync(GUILD_COMPONENTS_DIR)
        .filter((file) => file.endsWith(".ts") || file.endsWith(".tsx"))
        .sort();
}

function readGuildComponent(fileName: string): string {
    return fs.readFileSync(path.join(GUILD_COMPONENTS_DIR, fileName), "utf8");
}

test.describe("UX01 — Política Anti-Microtexto nos componentes de guilda", () => {
    test("não existem classes tipográficas < 12px ou < 0.75rem nem fontSize inline < 12px em src/components/guild/*", () => {
        const files = getGuildComponentFiles();
        expect(files.length).toBeGreaterThanOrEqual(10);

        const violations: string[] = [];

        for (const file of files) {
            const content = readGuildComponent(file);
            const lines = content.split(/\r?\n/);

            lines.forEach((line, index) => {
                const lineNumber = index + 1;

                for (const match of line.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)) {
                    const size = Number(match[1]);
                    if (size < 12) {
                        violations.push(`${file}:${lineNumber} -> ${match[0]}`);
                    }
                }

                for (const match of line.matchAll(/text-\[(\d+(?:\.\d+)?)rem\]/g)) {
                    const size = Number(match[1]);
                    if (size < 0.75) {
                        violations.push(`${file}:${lineNumber} -> ${match[0]}`);
                    }
                }

                for (const match of line.matchAll(/fontSize\s*:\s*(?:["'](\d+(?:\.\d+)?)px["']|(\d+(?:\.\d+)?))/g)) {
                    const rawSize = match[1] ?? match[2];
                    const size = Number(rawSize);
                    if (size < 12) {
                        violations.push(`${file}:${lineNumber} -> ${match[0]}`);
                    }
                }
            });
        }

        expect(violations, `Violações anti-microtexto encontradas:\n${violations.join("\n")}`).toEqual([]);
    });

    test("CreateGuildModal respeita Dual-Paradigm nas réguas e nos cards de modo (decisões 1A e 2A)", () => {
        const content = readGuildComponent("CreateGuildModal.tsx");

        expect(content).toContain("grid grid-cols-1 sm:grid-cols-2 gap-2");
        expect(content).toContain("flex flex-wrap items-center justify-between gap-2");
        expect(content).toContain('<span>1<span className="hidden sm:inline"> jogo</span></span>');
        expect(content).toContain('<span>6<span className="hidden sm:inline"> jogos</span></span>');

        const rulerMatches = content.match(/flex justify-between text-xs text-zinc-400 font-bold px-0\.5/g) ?? [];
        expect(rulerMatches.length).toBe(2);
    });

    test("GuildRoster, GuildHeader, GuildSwitcher e GuildMascotCompanion preservam legibilidade >= text-xs (decisão 3A)", () => {
        const roster = readGuildComponent("GuildRoster.tsx");
        const header = readGuildComponent("GuildHeader.tsx");
        const switcher = readGuildComponent("GuildSwitcher.tsx");
        const mascot = readGuildComponent("GuildMascotCompanion.tsx");

        expect(roster).toContain("px-1 py-0.5 text-xs leading-none font-black text-amber-400");
        expect(roster).toContain("flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400");
        expect(roster).toContain('text-xs font-bold text-rose-400 uppercase tracking-widest">\n                                    Ação Destrutiva Irreversível'.replace(/\n/g, roster.includes("\r\n") ? "\r\n" : "\n"));

        expect(header).toContain("text-xs font-bold text-rose-400 uppercase tracking-widest");
        expect(header).toContain("Confirmação de Deserção");

        expect(switcher).toContain("hidden sm:flex text-xs font-bold text-zinc-300 uppercase tracking-wider items-center gap-1.5 mt-0.5 min-w-0 max-w-full");
        expect(switcher).toContain('<span className="truncate">{activeGuild.memberCount}');

        const bubbleMatches = mascot.match(/text-xs md:text-sm font-bold backdrop-blur-xl[\s\S]*?break-words/g) ?? [];
        expect(bubbleMatches.length).toBe(2);
    });
});
