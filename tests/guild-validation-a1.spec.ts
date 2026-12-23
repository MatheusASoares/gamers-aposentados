import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import {
    DEFAULT_MAIN_QUEST_NOMINATIONS,
    DEFAULT_SIDE_QUEST_NOMINATIONS,
    GUILD_DESCRIPTION_MAX,
    GUILD_INVITE_CODE_MAX,
    GUILD_NAME_MAX,
    GUILD_NOMINATIONS_MAX,
    GUILD_NOMINATIONS_MIN,
    buildGuildSettingsUpdateData,
    clampNominationForUi,
    parseCreateGuildInput,
    parseUpdateGuildSettingsInput,
    resolveCreateGuildQuestFields,
} from "../src/lib/guild-validation";

test.describe("A1 — Validação Zod de guilda e preservação de side_quest_nominations", () => {
    test("parseCreateGuildInput aceita entradas válidas e preserva defaults em ONLY_MAIN", () => {
        const onlyMain = parseCreateGuildInput({
            name: "  Duo Tático  ",
            description: "   ",
            questMode: "ONLY_MAIN",
            mainQuestNominations: 4,
        });

        expect(onlyMain.ok).toBe(true);
        if (!onlyMain.ok) return;

        expect(onlyMain.data.name).toBe("Duo Tático");
        expect(onlyMain.data.description).toBeNull();
        expect(resolveCreateGuildQuestFields(onlyMain.data)).toEqual({
            quest_mode: "ONLY_MAIN",
            main_quest_nominations: 4,
            side_quest_nominations: DEFAULT_SIDE_QUEST_NOMINATIONS,
            max_active_quests: 1,
        });

        const defaults = parseCreateGuildInput({ name: "Esquadrão Alpha" });
        expect(defaults.ok).toBe(true);
        if (!defaults.ok) return;

        expect(resolveCreateGuildQuestFields(defaults.data)).toEqual({
            quest_mode: "MAIN_AND_SIDE",
            main_quest_nominations: DEFAULT_MAIN_QUEST_NOMINATIONS,
            side_quest_nominations: DEFAULT_SIDE_QUEST_NOMINATIONS,
            max_active_quests: 2,
        });
    });

    test("parseCreateGuildInput rejeita nome, descrição, questMode e cotas inválidas em PT-BR", () => {
        const invalidNames: unknown[] = ["", "   ", "ab", "a".repeat(GUILD_NAME_MAX + 1), 123];
        for (const name of invalidNames) {
            const res = parseCreateGuildInput({ name });
            expect(res.ok).toBe(false);
            if (!res.ok) expect(res.error).toMatch(/nome da guilda/i);
        }

        const longDesc = parseCreateGuildInput({
            name: "Guilda Válida",
            description: "x".repeat(GUILD_DESCRIPTION_MAX + 1),
        });
        expect(longDesc.ok).toBe(false);
        if (!longDesc.ok) expect(longDesc.error).toMatch(/descrição/i);

        const invalidModes: unknown[] = ["INVALID", "", "only_main", 123];
        for (const questMode of invalidModes) {
            const res = parseCreateGuildInput({ name: "Guilda Válida", questMode });
            expect(res.ok).toBe(false);
            if (!res.ok) expect(res.error).toMatch(/modo de jogo inválido/i);
        }

        const invalidQuotas: unknown[] = [
            Number.NaN,
            Number.POSITIVE_INFINITY,
            Number.NEGATIVE_INFINITY,
            2.5,
            0,
            -1,
            GUILD_NOMINATIONS_MAX + 1,
            10,
            "3",
        ];

        for (const mainQuestNominations of invalidQuotas) {
            const res = parseCreateGuildInput({ name: "Guilda Válida", mainQuestNominations });
            expect(res.ok).toBe(false);
            if (!res.ok) expect(res.error).toMatch(/Main Quest/);
        }

        for (const sideQuestNominations of invalidQuotas) {
            const res = parseCreateGuildInput({ name: "Guilda Válida", sideQuestNominations });
            expect(res.ok).toBe(false);
            if (!res.ok) expect(res.error).toMatch(/Side Quest/);
        }
    });

    test("parseUpdateGuildSettingsInput rejeita name vazio, inviteCode inválido e normaliza inviteCode válido", () => {
        const emptyName = parseUpdateGuildSettingsInput({ name: "   " });
        expect(emptyName.ok).toBe(false);
        if (!emptyName.ok) expect(emptyName.error).toMatch(/nome da guilda/i);

        const shortName = parseUpdateGuildSettingsInput({ name: "ab" });
        expect(shortName.ok).toBe(false);

        const longName = parseUpdateGuildSettingsInput({ name: "a".repeat(GUILD_NAME_MAX + 1) });
        expect(longName.ok).toBe(false);

        const longDesc = parseUpdateGuildSettingsInput({
            description: "d".repeat(GUILD_DESCRIPTION_MAX + 1),
        });
        expect(longDesc.ok).toBe(false);
        if (!longDesc.ok) expect(longDesc.error).toMatch(/descrição/i);

        const invalidCodes: unknown[] = [
            "",
            "   ",
            "AB",
            "A".repeat(GUILD_INVITE_CODE_MAX + 1),
            "AB CD",
            "ABC@123",
            "AÇÃO",
            999,
        ];
        for (const inviteCode of invalidCodes) {
            const res = parseUpdateGuildSettingsInput({ inviteCode });
            expect(res.ok).toBe(false);
            if (!res.ok) expect(res.error).toMatch(/código de convite/i);
        }

        const validCode = parseUpdateGuildSettingsInput({ inviteCode: "  my-guild-1  " });
        expect(validCode.ok).toBe(true);
        if (!validCode.ok) return;

        expect(validCode.data.inviteCode).toBe("MY-GUILD-1");
        expect(buildGuildSettingsUpdateData(validCode.data)).toEqual({
            invite_code: "MY-GUILD-1",
        });

        const invalidMode = parseUpdateGuildSettingsInput({ questMode: "SIDE_ONLY" });
        expect(invalidMode.ok).toBe(false);
        if (!invalidMode.ok) expect(invalidMode.error).toMatch(/modo de jogo inválido/i);

        const nanQuota = parseUpdateGuildSettingsInput({ mainQuestNominations: Number.NaN });
        expect(nanQuota.ok).toBe(false);
        if (!nanQuota.ok) expect(nanQuota.error).toMatch(/Main Quest/);

        const floatQuota = parseUpdateGuildSettingsInput({ sideQuestNominations: 3.7 });
        expect(floatQuota.ok).toBe(false);
        if (!floatQuota.ok) expect(floatQuota.error).toMatch(/Side Quest/);
    });

    test("buildGuildSettingsUpdateData preserva side_quest_nominations em ONLY_MAIN", () => {
        const toOnlyMain = parseUpdateGuildSettingsInput({
            questMode: "ONLY_MAIN",
            mainQuestNominations: 4,
            sideQuestNominations: 2,
        });
        expect(toOnlyMain.ok).toBe(true);
        if (!toOnlyMain.ok) return;

        const updateOnlyMain = buildGuildSettingsUpdateData(toOnlyMain.data);
        expect(updateOnlyMain).toEqual({
            quest_mode: "ONLY_MAIN",
            max_active_quests: 1,
            main_quest_nominations: 4,
        });
        expect("side_quest_nominations" in updateOnlyMain).toBe(false);

        const backToBoth = parseUpdateGuildSettingsInput({
            questMode: "MAIN_AND_SIDE",
            mainQuestNominations: 2,
            sideQuestNominations: 5,
        });
        expect(backToBoth.ok).toBe(true);
        if (!backToBoth.ok) return;

        expect(buildGuildSettingsUpdateData(backToBoth.data)).toEqual({
            quest_mode: "MAIN_AND_SIDE",
            max_active_quests: 2,
            main_quest_nominations: 2,
            side_quest_nominations: 5,
        });

        expect(clampNominationForUi(10, 2)).toBe(GUILD_NOMINATIONS_MAX);
        expect(clampNominationForUi(0, 2)).toBe(GUILD_NOMINATIONS_MIN);
        expect(clampNominationForUi(Number.NaN, 3)).toBe(3);
    });

    test("alternância MAIN_AND_SIDE -> ONLY_MAIN -> MAIN_AND_SIDE preserva side_quest_nominations no banco", async () => {
        const stamp = Date.now();
        const email = `test-a1-${stamp}@test.com`;
        let guildId: string | null = null;
        let userId: string | null = null;

        try {
            const user = await prisma.user.create({
                data: { name: "Test A1 User", email },
                select: { id: true },
            });
            userId = user.id;

            const guild = await prisma.guild.create({
                data: {
                    name: "Guilda A1 Isolada",
                    slug: `guilda-a1-isolada-${stamp}`,
                    invite_code: `A1TEST-${stamp}`,
                    owner_id: user.id,
                    quest_mode: "MAIN_AND_SIDE",
                    main_quest_nominations: 2,
                    side_quest_nominations: 5,
                    max_active_quests: 2,
                },
                select: { id: true, side_quest_nominations: true },
            });
            guildId = guild.id;
            expect(guild.side_quest_nominations).toBe(5);

            const switchToOnlyMain = parseUpdateGuildSettingsInput({
                questMode: "ONLY_MAIN",
                mainQuestNominations: 4,
            });
            expect(switchToOnlyMain.ok).toBe(true);
            if (!switchToOnlyMain.ok) return;

            const afterOnlyMain = await prisma.guild.update({
                where: { id: guild.id },
                data: buildGuildSettingsUpdateData(switchToOnlyMain.data),
                select: {
                    quest_mode: true,
                    max_active_quests: true,
                    main_quest_nominations: true,
                    side_quest_nominations: true,
                },
            });
            expect(afterOnlyMain).toEqual({
                quest_mode: "ONLY_MAIN",
                max_active_quests: 1,
                main_quest_nominations: 4,
                side_quest_nominations: 5,
            });

            const switchBack = parseUpdateGuildSettingsInput({
                questMode: "MAIN_AND_SIDE",
                mainQuestNominations: 2,
            });
            expect(switchBack.ok).toBe(true);
            if (!switchBack.ok) return;

            const afterSwitchBack = await prisma.guild.update({
                where: { id: guild.id },
                data: buildGuildSettingsUpdateData(switchBack.data),
                select: {
                    quest_mode: true,
                    max_active_quests: true,
                    main_quest_nominations: true,
                    side_quest_nominations: true,
                },
            });
            expect(afterSwitchBack).toEqual({
                quest_mode: "MAIN_AND_SIDE",
                max_active_quests: 2,
                main_quest_nominations: 2,
                side_quest_nominations: 5,
            });
        } finally {
            if (guildId) {
                await prisma.guild.deleteMany({ where: { id: guildId } });
            }
            if (userId) {
                await prisma.user.deleteMany({ where: { id: userId } });
            }
        }
    });

    test("modais e guild-actions usam guild-validation e não enviam sideQuestNominations: 0", () => {
        const actionsSrc = fs.readFileSync(
            path.join(process.cwd(), "src/app/lib/guild-actions.ts"),
            "utf8"
        );
        expect(actionsSrc).toContain("parseCreateGuildInput(data)");
        expect(actionsSrc).toContain("parseUpdateGuildSettingsInput(data)");
        expect(actionsSrc).toContain("resolveCreateGuildQuestFields(parsedInput.data)");
        expect(actionsSrc).toContain("buildGuildSettingsUpdateData(parsedInput.data)");

        for (const relPath of [
            "src/components/guild/CreateGuildModal.tsx",
            "src/components/guild/GuildSettingsModal.tsx",
        ]) {
            const modalSrc = fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
            expect(modalSrc).toContain("@/lib/guild-validation");
            expect(modalSrc).not.toMatch(/sideQuestNominations:\s*questMode\s*===\s*"MAIN_AND_SIDE"\s*\?\s*sideNominations\s*:\s*0/);
            expect(modalSrc).toContain("min={GUILD_NOMINATIONS_MIN}");
            expect(modalSrc).toContain("max={GUILD_NOMINATIONS_MAX}");
        }
    });
});
