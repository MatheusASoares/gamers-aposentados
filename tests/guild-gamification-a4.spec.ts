import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
  calculateGuildGameXP,
  computeGuildGamificationData,
  computeGuildLevelAfterActiveToggle,
  resolveUnlockedGuildCosmetic,
  type GuildGamificationInput,
} from "../src/lib/guild-gamification-utils";
import {
  MAX_GUILD_LEVEL,
  calculateGuildLevelFromXP,
  calculateGuildXPForNextLevel,
  getGuildLevelProgress,
  getGuildScaleFactor,
} from "../src/lib/guild-xp-engine";

test.describe("M2 · A4 — Sinergia co-op determinística, Blindagem XP, Cosméticos e getGuildStats()", () => {
  test("computeGuildGamificationData: coopBonusXP usa Math.max e é independente da ordem dos membros", () => {
    const sharedGame = {
      id: "game-shared-1",
      title: "Elden Ring",
      quest_type: "SIDE_QUEST" as const,
      hltb_time: 40,
    };

    const memberSide: GuildGamificationInput["members"][number] = {
      user_id: "user-side",
      is_active: true,
      user: {
        gameProgress: [
          {
            is_platinum: false,
            quest_type: "SIDE_QUEST",
            game: sharedGame,
          },
        ],
        reviews: [],
        contractProgresses: [],
      },
    };

    const memberMain: GuildGamificationInput["members"][number] = {
      user_id: "user-main",
      is_active: true,
      user: {
        gameProgress: [
          {
            is_platinum: false,
            quest_type: "MAIN_QUEST",
            game: sharedGame,
          },
        ],
        reviews: [],
        contractProgresses: [],
      },
    };

    const sideCalc = calculateGuildGameXP({
      questType: "SIDE_QUEST",
      hltbHours: 40,
      isPlatinum: false,
    });
    const mainCalc = calculateGuildGameXP({
      questType: "MAIN_QUEST",
      hltbHours: 40,
      isPlatinum: false,
    });
    const expectedCoopBonus = Math.max(
      sideCalc.coopSynergyBonusXP,
      mainCalc.coopSynergyBonusXP
    );

    const resSideFirst = computeGuildGamificationData({
      members: [memberSide, memberMain],
    });
    const resMainFirst = computeGuildGamificationData({
      members: [memberMain, memberSide],
    });

    expect(expectedCoopBonus).toBeGreaterThan(sideCalc.coopSynergyBonusXP);
    expect(resSideFirst.breakdown.coopGamesCount).toBe(1);
    expect(resMainFirst.breakdown.coopGamesCount).toBe(1);
    expect(resSideFirst.breakdown.coopSynergyXP).toBe(expectedCoopBonus);
    expect(resMainFirst.breakdown.coopSynergyXP).toBe(expectedCoopBonus);
    expect(resSideFirst.totalGuildXP).toBe(resMainFirst.totalGuildXP);
    expect(resSideFirst.newLevel).toBe(resMainFirst.newLevel);
  });

  test("getGuildLevelProgress: blindado para level < 1, NaN, Infinity, floats e xpPoints inválidos", () => {
    const invalidInputs = [
      { xp: 500, level: 0, active: 2 },
      { xp: 500, level: -5, active: 2 },
      { xp: 500, level: Number.NaN, active: 2 },
      { xp: 500, level: Number.POSITIVE_INFINITY, active: 2 },
      { xp: 500, level: Number.NEGATIVE_INFINITY, active: 2 },
      { xp: 500, level: 1.8, active: 2 },
      { xp: Number.NaN, level: 3, active: 2 },
      { xp: -100, level: 3, active: 2 },
      { xp: 500, level: 2, active: Number.NaN },
      { xp: Number.POSITIVE_INFINITY, level: 2, active: Number.POSITIVE_INFINITY },
    ];

    for (const input of invalidInputs) {
      const progress = getGuildLevelProgress(input.xp, input.level, input.active);
      expect(Number.isFinite(progress.currentLevelXP)).toBe(true);
      expect(Number.isFinite(progress.nextLevelXP)).toBe(true);
      expect(Number.isFinite(progress.progressPercentage)).toBe(true);
      expect(progress.nextLevelXP).toBeGreaterThan(0);
      expect(progress.progressPercentage).toBeGreaterThanOrEqual(0);
      expect(progress.progressPercentage).toBeLessThanOrEqual(100);
    }

    // Sanity check for valid edge levels
    const lvl1 = getGuildLevelProgress(360, 1, 2);
    expect(lvl1.nextLevelXP).toBe(720);
    expect(lvl1.progressPercentage).toBe(50);

    const lvlMax = getGuildLevelProgress(100000, MAX_GUILD_LEVEL, 2);
    expect(lvlMax.progressPercentage).toBe(100);

    // Helper sanity checks for non-finite inputs
    expect(getGuildScaleFactor(Number.NaN)).toBe(1);
    expect(calculateGuildLevelFromXP(Number.NaN, 2)).toBe(1);
    expect(calculateGuildXPForNextLevel(0, 2)).toBe(720);
    expect(calculateGuildXPForNextLevel(Number.NaN, 2)).toBe(720);
  });

  test("resolveUnlockedGuildCosmetic: bloqueia cosméticos acima do nível e elimina .includes() frouxo", () => {
    // Fallback por nível (Nv 1 não exibe mascote Nv 2 nem banner Nv 3)
    expect(
      resolveUnlockedGuildCosmetic("MASCOT", null, 1, { fallbackToUnlocked: true })
    ).toBeNull();
    expect(
      resolveUnlockedGuildCosmetic("BANNER", null, 1, { fallbackToUnlocked: true })
    ).toBeNull();

    // Nv 2 libera mascote 808, mas ainda não libera banner Nv 3
    expect(
      resolveUnlockedGuildCosmetic("MASCOT", null, 2, { fallbackToUnlocked: true })?.id
    ).toBe("guild-mascot-2");
    expect(
      resolveUnlockedGuildCosmetic("BANNER", null, 2, { fallbackToUnlocked: true })
    ).toBeNull();

    // Nv 3 libera banner Bastião de Night City
    expect(
      resolveUnlockedGuildCosmetic("BANNER", null, 3, { fallbackToUnlocked: true })?.id
    ).toBe("guild-banner-3");

    // Item bloqueado explicitamente equipado não deve ser exibido
    expect(resolveUnlockedGuildCosmetic("MASCOT", "808", 1)).toBeNull();
    expect(
      resolveUnlockedGuildCosmetic("BANNER", "Bastião de Night City", 2)
    ).toBeNull();

    // Substrings frouxas (.includes()) não devem casar
    expect(resolveUnlockedGuildCosmetic("MASCOT", "8", 25)).toBeNull();
    expect(resolveUnlockedGuildCosmetic("MASCOT", "korok", 25)).toBeNull();
    expect(resolveUnlockedGuildCosmetic("BANNER", "Night", 25)).toBeNull();
    expect(resolveUnlockedGuildCosmetic("MASCOT", "   ", 25)).toBeNull();

    // Match exato por name (case-insensitive), id e assetUrl quando desbloqueado
    expect(
      resolveUnlockedGuildCosmetic("MASCOT", "makar o korok", 6)?.id
    ).toBe("guild-mascot-6");
    expect(
      resolveUnlockedGuildCosmetic("MASCOT", "guild-mascot-6", 6)?.id
    ).toBe("guild-mascot-6");
    expect(
      resolveUnlockedGuildCosmetic(
        "MASCOT",
        "/assets/guild/mascots/makar-korok.png",
        6
      )?.id
    ).toBe("guild-mascot-6");
  });

  test("computeGuildLevelAfterActiveToggle: recalcula nível coerentemente ao alternar membro ativo", () => {
    const members = [
      { userId: "u1", isActive: true },
      { userId: "u2", isActive: true },
      { userId: "u3", isActive: false },
      { userId: "u4", isActive: false },
    ];
    // 2.050 XP: com 2 ativos = Nv 3; com 4 ativos = Nv 2 (escala sub-linear)
    const xpPoints = 2050;
    expect(calculateGuildLevelFromXP(xpPoints, 2)).toBe(3);
    expect(calculateGuildLevelFromXP(xpPoints, 4)).toBe(2);

    const afterActivateU3 = computeGuildLevelAfterActiveToggle({
      xpPoints,
      members,
      targetUserId: "u3",
      nextIsActive: true,
    });
    expect(afterActivateU3.activeMemberCount).toBe(3);

    const updatedMembers = members.map((m) =>
      m.userId === "u3" ? { ...m, isActive: true } : m
    );
    const afterActivateU4 = computeGuildLevelAfterActiveToggle({
      xpPoints,
      members: updatedMembers,
      targetUserId: "u4",
      nextIsActive: true,
    });
    expect(afterActivateU4.activeMemberCount).toBe(4);
    expect(afterActivateU4.nextLevel).toBe(2);

    // Reverter volta ao nível esperado
    const withFourActive = updatedMembers.map((m) =>
      m.userId === "u4" ? { ...m, isActive: true } : m
    );
    const afterDeactivateU4 = computeGuildLevelAfterActiveToggle({
      xpPoints,
      members: withFourActive,
      targetUserId: "u4",
      nextIsActive: false,
    });
    const afterDeactivateU3 = computeGuildLevelAfterActiveToggle({
      xpPoints,
      members: withFourActive.map((m) =>
        m.userId === "u4" ? { ...m, isActive: false } : m
      ),
      targetUserId: "u3",
      nextIsActive: false,
    });
    expect(afterDeactivateU4.activeMemberCount).toBe(3);
    expect(afterDeactivateU3.activeMemberCount).toBe(2);
    expect(afterDeactivateU3.nextLevel).toBe(3);
  });

  test("estrutural: toggleMemberActiveStatus sincroniza nível, getGuildStats expõe totalPlatinums e UI remove fallbacks bloqueados", () => {
    const guildActionsSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/lib/guild-actions.ts"),
      "utf-8"
    );
    const guildPageSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/(main)/guild/page.tsx"),
      "utf-8"
    );
    const guildHeaderSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/guild/GuildHeader.tsx"),
      "utf-8"
    );

    const toggleBlock = guildActionsSrc.slice(
      guildActionsSrc.indexOf("export async function toggleMemberActiveStatus"),
      guildActionsSrc.indexOf("export async function updateGuildSettings")
    );
    expect(toggleBlock).toContain("computeGuildLevelAfterActiveToggle");
    expect(toggleBlock).toContain("tx.guild.update");
    expect(toggleBlock).toContain("data: { level: nextLevel }");

    const statsBlock = guildActionsSrc.slice(
      guildActionsSrc.indexOf("export async function getGuildStats"),
      guildActionsSrc.indexOf("export async function getOtherGuildsRadar")
    );
    expect(statsBlock).toContain("totalPlatinums,");
    expect(statsBlock).toContain("totalHoursPlayed: totalPlatinums");
    expect(statsBlock).toContain("totalPlatinums: 0");

    expect(guildPageSrc).not.toContain("Math.max(2,");
    expect(guildPageSrc).not.toContain(".includes(");
    expect(guildPageSrc).toContain("resolveGuildCosmetic");

    expect(guildHeaderSrc).not.toContain("Math.max(3,");
    expect(guildHeaderSrc).not.toContain(".includes(");
    expect(guildHeaderSrc).toContain("resolveGuildCosmetic");
    expect(guildHeaderSrc).toContain("{stats.totalPlatinums}");
  });
});
