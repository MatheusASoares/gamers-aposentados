import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function readSrc(relativePath: string): string {
    return fs.readFileSync(path.join(ROOT, relativePath), "utf-8");
}

test.describe("Item 3.3 - Memory Leaks e Render Thrashing em Componentes React", () => {
    test("GuildMascotCompanion, PersonalQuestHub e LevelUpCelebrationListener aplicam cleanups seguros", () => {
        const mascot = readSrc("src/components/guild/GuildMascotCompanion.tsx");
        expect(mascot).toContain("audioCtxRef");
        expect(mascot).toContain("audioCtxRef.current.close()");
        expect(mascot).toContain("requestAnimationFrame");
        expect(mascot).toContain("cancelAnimationFrame");
        expect(mascot).toContain("parallaxRef");
        expect(mascot).toContain("clearTimeout(timeoutRef.current)");
        expect(mascot).not.toContain("setMouseOffset");

        const personalHub = readSrc("src/components/game/PersonalQuestHub.tsx");
        expect(personalHub).toContain("rollIntervalRef");
        expect(personalHub).toContain("isMountedRef");
        expect(personalHub).toContain("clearInterval(rollIntervalRef.current)");

        const levelUp = readSrc("src/components/gamification/LevelUpCelebrationListener.tsx");
        expect(levelUp).toContain('process.env.NODE_ENV !== "production"');
        expect(levelUp).toContain("delete winWithTestTrigger.triggerLevelUpTest");
    });

    test("game-autocomplete usa AbortController e DealsContainer evita timer thrashing e rollback obsoleto", () => {
        const autocomplete = readSrc("src/components/ui/game-autocomplete.tsx");
        expect(autocomplete).toContain("new AbortController()");
        expect(autocomplete).toContain("signal: controller.signal");
        expect(autocomplete).toContain("controller.abort()");
        expect(autocomplete).toContain("AbortError");

        const deals = readSrc("src/components/deals/DealsContainer.tsx");
        expect(deals).toContain("const isCooldownActive = cooldown > 0;");
        expect(deals).toContain("}, [isCooldownActive]);");
        expect(deals).not.toContain("}, [cooldown]);");
        expect(deals).toContain("rollbackTrackedDeal");
        expect(deals).not.toContain("setTrackedDeals(trackedDeals);");
    });

    test("RandomizerClient elimina duplicidade no mount, repassa activeGuild?.id e limpa testRollTimeoutRef", () => {
        const randomizer = readSrc("src/components/game/RandomizerClient.tsx");
        expect(randomizer).toContain("testRollTimeoutRef");
        expect(randomizer).toContain("clearTimeout(testRollTimeoutRef.current)");
        expect(randomizer).toContain("proposeSpecialGame(questType, gameToInsert, activeGuild?.id)");
        expect(randomizer).toContain("getPendingSpecialGameProposals(type, activeGuild?.id)");
        expect(randomizer).toContain("getPendingSpecialGameProposals(questType, activeGuild?.id)");

        // Não deve haver chamadas sem activeGuild?.id nem chamada duplicada no mount
        expect(randomizer).not.toContain("getPendingSpecialGameProposals(type);");
        expect(randomizer).not.toContain("getPendingSpecialGameProposals(questType);");
        expect(randomizer).not.toContain("proposeSpecialGame(questType, gameToInsert);");

        const calls = randomizer.match(/getPendingSpecialGameProposals\(/g) ?? [];
        expect(calls.length).toBe(2);
    });
});
