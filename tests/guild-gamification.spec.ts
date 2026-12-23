import { test, expect } from "@playwright/test";
import { prisma } from "../src/lib/prisma";
import {
  GUILD_LEVEL_BASE_XP,
  GUILD_LEVEL_EXPONENT,
  GUILD_SUBLINEAR_POWER,
  MAX_GUILD_LEVEL,
  calculateGuildLevelFromXP,
  calculateGuildXPForNextLevel,
  getGuildLevelProgress,
  getGuildScaleFactor,
} from "../src/lib/guild-xp-engine";
import {
  GUILD_XP_CONSTANTS,
  calculateGuildGameXP,
  computeGuildGamificationData,
  resolveUnlockedGuildCosmetic,
  type GuildGamificationInput,
} from "../src/lib/guild-gamification-utils";
import { executeEquipGuildCosmetics } from "../src/lib/guild-gamification-auth";
import { generateSecureInviteCode } from "../src/lib/guild-security";
import {
  GUILD_REWARDS_CATALOG,
  getUnlockedGuildRewards,
  isGuildRewardUnlocked,
} from "../src/lib/constants/guild-rewards";

test.describe("Guild Gamification & Adaptive XP Engine (25 Levels, Sub-linear Scaling)", () => {
  test("calculateGuildLevelFromXP maps XP points to 1-25 guild levels with sub-linear curve (Base 720, exp 1.48)", () => {
    expect(GUILD_LEVEL_BASE_XP).toBe(720);
    expect(GUILD_LEVEL_EXPONENT).toBe(1.48);
    expect(GUILD_SUBLINEAR_POWER).toBe(0.65);

    expect(calculateGuildLevelFromXP(0, 2)).toBe(1);
    expect(calculateGuildLevelFromXP(719, 2)).toBe(1);
    expect(calculateGuildLevelFromXP(720, 2)).toBe(2);
    expect(calculateGuildLevelFromXP(2008, 2)).toBe(2);
    expect(calculateGuildLevelFromXP(2009, 2)).toBe(3);
    expect(calculateGuildLevelFromXP(5603, 2)).toBe(5);
    expect(calculateGuildLevelFromXP(7795, 2)).toBe(6);
    expect(calculateGuildLevelFromXP(10096, 2)).toBe(6);
    expect(calculateGuildLevelFromXP(10209, 2)).toBe(6);
    expect(calculateGuildLevelFromXP(10210, 2)).toBe(7);
    expect(calculateGuildLevelFromXP(18605, 2)).toBe(10);
    expect(calculateGuildLevelFromXP(35777, 2)).toBe(15);
    expect(calculateGuildLevelFromXP(56220, 2)).toBe(20);
    expect(calculateGuildLevelFromXP(79441, 2)).toBe(24);
    expect(calculateGuildLevelFromXP(79442, 2)).toBe(25);
    expect(calculateGuildLevelFromXP(150000, 2)).toBe(MAX_GUILD_LEVEL);
  });

  test("getGuildScaleFactor follows sub-linear power 0.65 clamped between 2 and 16 members", () => {
    expect(getGuildScaleFactor(1)).toBe(1);
    expect(getGuildScaleFactor(2)).toBe(1);
    expect(getGuildScaleFactor(4)).toBeCloseTo(Math.pow(2, GUILD_SUBLINEAR_POWER), 6);
    expect(getGuildScaleFactor(4)).toBeLessThan(2);
    expect(getGuildScaleFactor(8)).toBeCloseTo(Math.pow(4, GUILD_SUBLINEAR_POWER), 6);
    expect(getGuildScaleFactor(8)).toBeLessThan(4);
    expect(getGuildScaleFactor(16)).toBeCloseTo(Math.pow(8, GUILD_SUBLINEAR_POWER), 6);
    expect(getGuildScaleFactor(20)).toBeCloseTo(getGuildScaleFactor(16), 10);

    const lvl2XpFor2 = calculateGuildXPForNextLevel(1, 2);
    const lvl2XpFor4 = calculateGuildXPForNextLevel(1, 4);
    const lvl2XpFor8 = calculateGuildXPForNextLevel(1, 8);

    expect(lvl2XpFor4).toBe(Math.floor(GUILD_LEVEL_BASE_XP * getGuildScaleFactor(4)));
    expect(lvl2XpFor4).toBeLessThan(lvl2XpFor2 * 2);
    expect(lvl2XpFor8).toBe(Math.floor(GUILD_LEVEL_BASE_XP * getGuildScaleFactor(8)));
    expect(lvl2XpFor8).toBeLessThan(lvl2XpFor2 * 4);
  });

  test("calculateGuildXPForNextLevel and getGuildLevelProgress compute progressive thresholds", () => {
    const xpLvl1 = calculateGuildXPForNextLevel(1, 2);
    const xpLvl10 = calculateGuildXPForNextLevel(10, 2);
    const xpLvl25 = calculateGuildXPForNextLevel(25, 2);

    expect(xpLvl1).toBe(GUILD_LEVEL_BASE_XP);
    expect(xpLvl10).toBeGreaterThan(xpLvl1);
    expect(xpLvl25).toBeGreaterThan(xpLvl10);

    const progress = getGuildLevelProgress(360, 1, 2);
    expect(progress.nextLevelXP).toBe(GUILD_LEVEL_BASE_XP);
    expect(progress.progressPercentage).toBe(50);

    const maxProgress = getGuildLevelProgress(150000, MAX_GUILD_LEVEL, 2);
    expect(maxProgress.progressPercentage).toBe(100);
  });

  test("computeGuildGamificationData computes full XP breakdown deterministically and ignores inactive members in scale", () => {
    const sharedSideGame = {
      id: "game-shared-side",
      title: "Hades",
      quest_type: "SIDE_QUEST" as const,
      hltb_time: null,
    };

    const member1: GuildGamificationInput["members"][number] = {
      user_id: "u-active-1",
      is_active: true,
      user: {
        gameProgress: [
          {
            is_platinum: true,
            quest_type: "MAIN_QUEST",
            game: {
              id: "game-main-1",
              title: "Cyberpunk 2077",
              quest_type: "MAIN_QUEST",
              hltb_time: 30,
            },
          },
          {
            is_platinum: false,
            quest_type: "SIDE_QUEST",
            game: sharedSideGame,
          },
        ],
        reviews: [{ id: "rev-1" }, { id: "rev-2" }],
        contractProgresses: [{ id: "con-1" }],
      },
    };

    const member2: GuildGamificationInput["members"][number] = {
      user_id: "u-active-2",
      is_active: true,
      user: {
        gameProgress: [
          {
            is_platinum: false,
            quest_type: "SIDE_QUEST",
            game: sharedSideGame,
          },
        ],
        reviews: [{ id: "rev-3" }],
        contractProgresses: [{ id: "con-2" }, { id: "con-3" }],
      },
    };

    const member3Inactive: GuildGamificationInput["members"][number] = {
      user_id: "u-inactive-3",
      is_active: false,
      user: {
        gameProgress: [
          {
            is_platinum: false,
            quest_type: "SIDE_QUEST",
            game: {
              id: "game-solo-inactive",
              title: "Celeste",
              quest_type: "SIDE_QUEST",
              hltb_time: 10,
            },
          },
        ],
        reviews: [],
        contractProgresses: [],
      },
    };

    const mainCalc = calculateGuildGameXP({
      questType: "MAIN_QUEST",
      hltbHours: 30,
      isPlatinum: true,
    });
    const sharedSideCalc = calculateGuildGameXP({
      questType: "SIDE_QUEST",
      hltbHours: null,
      isPlatinum: false,
    });
    const inactiveSideCalc = calculateGuildGameXP({
      questType: "SIDE_QUEST",
      hltbHours: 10,
      isPlatinum: false,
    });

    const expectedGamesXP =
      mainCalc.totalMemberXP +
      sharedSideCalc.totalMemberXP * 2 +
      inactiveSideCalc.totalMemberXP;
    const expectedCoopXP = sharedSideCalc.coopSynergyBonusXP;
    const expectedReviewsXP = 3 * GUILD_XP_CONSTANTS.REVIEW_XP;
    const expectedContractsXP = 3 * GUILD_XP_CONSTANTS.CONTRACT_XP;
    const expectedTotalXP =
      expectedGamesXP + expectedCoopXP + expectedReviewsXP + expectedContractsXP;

    const resultForward = computeGuildGamificationData({
      members: [member1, member2, member3Inactive],
    });
    const resultReversed = computeGuildGamificationData({
      members: [member3Inactive, member2, member1],
    });

    expect(resultForward.breakdown).toEqual({
      gamesXP: expectedGamesXP,
      coopSynergyXP: expectedCoopXP,
      reviewsXP: expectedReviewsXP,
      contractsXP: expectedContractsXP,
      coopGamesCount: 1,
    });
    expect(resultForward.totalGuildXP).toBe(expectedTotalXP);
    // Only 2 active members count for the sub-linear scale factor
    expect(resultForward.newLevel).toBe(calculateGuildLevelFromXP(expectedTotalXP, 2));
    expect(resultReversed).toEqual(resultForward);
  });

  test("GUILD_REWARDS_CATALOG contains 25 distinct level rewards", () => {
    expect(GUILD_REWARDS_CATALOG.length).toBe(25);

    for (let lvl = 1; lvl <= 25; lvl++) {
      const reward = GUILD_REWARDS_CATALOG.find((r) => r.level === lvl);
      expect(reward).toBeDefined();
      expect(reward?.name).toBeTruthy();
      expect(reward?.type).toMatch(/TITLE|EMBLEM|BANNER|THEME|MASCOT/);
    }
  });

  test("GUILD_REWARDS_CATALOG has zero consecutive duplicate reward types across all 25 levels", () => {
    for (let i = 0; i < GUILD_REWARDS_CATALOG.length - 1; i++) {
      const current = GUILD_REWARDS_CATALOG[i];
      const next = GUILD_REWARDS_CATALOG[i + 1];
      expect(
        current.type,
        `Level ${current.level} (${current.name}) and Level ${next.level} (${next.name}) cannot have the same type (${current.type})`
      ).not.toBe(next.type);
    }
  });

  test("isGuildRewardUnlocked and getUnlockedGuildRewards filter appropriately", () => {
    expect(isGuildRewardUnlocked(1, 1)).toBe(true);
    expect(isGuildRewardUnlocked(6, 4)).toBe(false);

    const lvl1Rewards = getUnlockedGuildRewards(1);
    expect(lvl1Rewards.length).toBeGreaterThanOrEqual(1);

    const lvl25Rewards = getUnlockedGuildRewards(25);
    expect(lvl25Rewards.length).toBe(25);
  });

  test("All mascots in GUILD_REWARDS_CATALOG have personalized themes and humorous phrases", () => {
    const mascots = GUILD_REWARDS_CATALOG.filter((r) => r.type === "MASCOT");
    expect(mascots.length).toBe(6);

    const usedIcons = new Set<string>();

    for (const mascot of mascots) {
      expect(mascot.phrases).toBeDefined();
      expect(mascot.phrases!.length).toBeGreaterThanOrEqual(5);

      expect(mascot.mascotTheme).toBeDefined();
      expect(mascot.mascotTheme?.borderColor).toBeTruthy();
      expect(mascot.mascotTheme?.glowColor).toBeTruthy();
      expect(mascot.mascotTheme?.textColor).toBeTruthy();
      expect(mascot.mascotTheme?.pointerBorder).toBeTruthy();
      expect(mascot.mascotTheme?.iconName).toBeTruthy();
      expect(mascot.mascotTheme?.accentColor).toBeTruthy();

      usedIcons.add(mascot.mascotTheme!.iconName);
    }

    expect(usedIcons.size).toBe(6);
  });

  test("Isolated PostgreSQL integration: executeEquipGuildCosmetics enforces LEADER RBAC, level gates and canonical names", async () => {
    const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const createdUserIds: string[] = [];
    let guildId: string | null = null;

    try {
      const [leaderUser, memberUser] = await Promise.all([
        prisma.user.create({
          data: {
            name: "Gamification Leader A5",
            email: `gamif-a5-${stamp}-leader@test.com`,
          },
          select: { id: true },
        }),
        prisma.user.create({
          data: {
            name: "Gamification Member A5",
            email: `gamif-a5-${stamp}-member@test.com`,
          },
          select: { id: true },
        }),
      ]);
      createdUserIds.push(leaderUser.id, memberUser.id);

      const guild = await prisma.guild.create({
        data: {
          name: `Guilda Gamif A5 ${stamp}`,
          slug: `guilda-gamif-a5-${stamp}`,
          invite_code: generateSecureInviteCode("gami"),
          owner_id: leaderUser.id,
          level: 4,
          xp_points: 5000,
          members: {
            create: [
              { user_id: leaderUser.id, role: "LEADER", is_active: true },
              { user_id: memberUser.id, role: "MEMBER", is_active: true },
            ],
          },
        },
        select: { id: true },
      });
      guildId = guild.id;

      const buildDbDeps = (sessionUserId: string) => ({
        getSession: async () => ({ user: { id: sessionUserId } }),
        getFallbackActiveGuildId: async () => null,
        findGuildMembership: (targetGuildId: string, userId: string) =>
          prisma.guildMember.findUnique({
            where: {
              guild_id_user_id: { guild_id: targetGuildId, user_id: userId },
            },
            select: {
              role: true,
              guild: { select: { id: true, level: true } },
            },
          }),
        updateGuildCosmetics: async (
          targetGuildId: string,
          data: {
            equipped_banner?: string | null;
            equipped_emblem?: string | null;
            equipped_title?: string | null;
            equipped_mascot?: string | null;
          }
        ) => {
          await prisma.guild.update({
            where: { id: targetGuildId },
            data,
          });
        },
      });

      // 1. Common MEMBER cannot equip cosmetics
      const memberAttempt = await executeEquipGuildCosmetics(
        { guildId: guild.id, emblem: "guild-emblem-1" },
        buildDbDeps(memberUser.id)
      );
      expect(memberAttempt.success).toBe(false);
      expect(memberAttempt.error).toContain("Líderes");

      // 2. LEADER cannot equip locked cosmetic above level 4
      const lockedAttempt = await executeEquipGuildCosmetics(
        { guildId: guild.id, mascot: "guild-mascot-6" },
        buildDbDeps(leaderUser.id)
      );
      expect(lockedAttempt.success).toBe(false);
      expect(lockedAttempt.error).toContain("Nível 6");

      // 3. LEADER equips unlocked cosmetics by assetUrl/id -> persisted as canonical reward.name
      const equipResult = await executeEquipGuildCosmetics(
        {
          guildId: guild.id,
          emblem: "/assets/guild/emblems/astora-shield.png",
          banner: "guild-banner-3",
          title: "guild-title-4",
          mascot: "guild-mascot-2",
        },
        buildDbDeps(leaderUser.id)
      );
      expect(equipResult).toEqual({ success: true });

      const updated = await prisma.guild.findUnique({
        where: { id: guild.id },
        select: {
          level: true,
          equipped_emblem: true,
          equipped_banner: true,
          equipped_title: true,
          equipped_mascot: true,
        },
      });
      expect(updated).toEqual({
        level: 4,
        equipped_emblem: "Escudo do Cavaleiro de Astora",
        equipped_banner: "Bastião de Night City",
        equipped_title: "Agentes da Foxhound",
        equipped_mascot: "808",
      });

      expect(
        resolveUnlockedGuildCosmetic("MASCOT", updated!.equipped_mascot, updated!.level)?.id
      ).toBe("guild-mascot-2");
      expect(
        resolveUnlockedGuildCosmetic("BANNER", updated!.equipped_banner, updated!.level)?.id
      ).toBe("guild-banner-3");
      expect(
        resolveUnlockedGuildCosmetic("TITLE", updated!.equipped_title, updated!.level)?.id
      ).toBe("guild-title-4");
      expect(
        resolveUnlockedGuildCosmetic("EMBLEM", updated!.equipped_emblem, updated!.level)?.id
      ).toBe("guild-emblem-1");
    } finally {
      if (guildId) {
        await prisma.guild.deleteMany({ where: { id: guildId } });
      }
      if (createdUserIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
    }
  });
});
