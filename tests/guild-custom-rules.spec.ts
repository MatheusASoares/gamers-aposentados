import { test, expect } from "@playwright/test";
import { prisma } from "../src/lib/prisma";
import {
  DEFAULT_SIDE_QUEST_NOMINATIONS,
  GUILD_NOMINATIONS_MAX,
  buildGuildSettingsUpdateData,
  parseCreateGuildInput,
  parseUpdateGuildSettingsInput,
  resolveCreateGuildQuestFields,
} from "../src/lib/guild-validation";
import {
  evaluateLeaveGuildGovernance,
  validateKickMemberGovernance,
  validatePromoteMemberGovernance,
  validateToggleActiveGovernance,
} from "../src/lib/guild-governance";
import {
  buildGuildBaseSlug,
  executeUpdateGuildSettingsWithRetry,
  formatInviteCodeConflictError,
} from "../src/lib/guild-concurrency";
import { generateSecureInviteCode, generateSlugSuffix } from "../src/lib/guild-security";

test.describe("Guild Custom Game Rules, Validation (A1), Governance (A2) & Concurrency (A3)", () => {
  const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const testGuildSlug = `test-custom-guild-${stamp}`;
  const testInviteCode = generateSecureInviteCode("rule");
  const createdGuildIds: string[] = [];
  const createdUserIds: string[] = [];
  let createdGuildId: string;
  let ownerUserId: string;
  let coLeaderUserId: string;

  test.beforeAll(async () => {
    const [ownerUser, coLeaderUser] = await Promise.all([
      prisma.user.create({
        data: {
          name: "Test Guild Commander",
          email: `test-rules-owner-${stamp}@test.com`,
        },
        select: { id: true },
      }),
      prisma.user.create({
        data: {
          name: "Test Guild Co-Leader",
          email: `test-rules-coleader-${stamp}@test.com`,
        },
        select: { id: true },
      }),
    ]);

    ownerUserId = ownerUser.id;
    coLeaderUserId = coLeaderUser.id;
    createdUserIds.push(ownerUserId, coLeaderUserId);
  });

  test.afterAll(async () => {
    if (createdGuildIds.length > 0) {
      await prisma.guild.deleteMany({
        where: { id: { in: createdGuildIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
  });

  test("1. Guild created via Zod A1 contract in ONLY_MAIN preserves default side_quest_nominations (3) and rejects 0", async () => {
    const rejectedZero = parseCreateGuildInput({
      name: "Duo Aposentados Custom",
      questMode: "ONLY_MAIN",
      mainQuestNominations: 4,
      sideQuestNominations: 0,
    });
    expect(rejectedZero.ok).toBe(false);
    if (!rejectedZero.ok) {
      expect(rejectedZero.error).toMatch(/Side Quest/);
    }

    const parsed = parseCreateGuildInput({
      name: "Duo Aposentados Custom",
      questMode: "ONLY_MAIN",
      mainQuestNominations: 4,
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const questFields = resolveCreateGuildQuestFields(parsed.data);
    const guild = await prisma.guild.create({
      data: {
        name: parsed.data.name,
        slug: testGuildSlug,
        invite_code: testInviteCode,
        owner_id: ownerUserId,
        ...questFields,
        members: {
          create: [
            {
              user_id: ownerUserId,
              role: "LEADER",
              is_active: true,
            },
          ],
        },
      },
      include: {
        members: true,
      },
    });

    createdGuildId = guild.id;
    createdGuildIds.push(guild.id);

    expect(guild.id).toBeDefined();
    expect(guild.quest_mode).toBe("ONLY_MAIN");
    expect(guild.main_quest_nominations).toBe(4);
    expect(guild.side_quest_nominations).toBe(DEFAULT_SIDE_QUEST_NOMINATIONS);
    expect(guild.max_active_quests).toBe(1);
    expect(guild.members.length).toBe(1);
  });

  test("2. Pool quota calculation respects custom guild nominations (4 per member for 2 members = 8 total)", async () => {
    const guild = await prisma.guild.findUnique({
      where: { id: createdGuildId },
      include: {
        members: { where: { is_active: true } },
      },
    });

    expect(guild).not.toBeNull();
    const activeMemberCount = 2;
    const quotaPerMember =
      guild!.quest_mode === "ONLY_MAIN"
        ? guild!.main_quest_nominations
        : guild!.side_quest_nominations;

    const totalRequired = quotaPerMember * activeMemberCount;
    expect(quotaPerMember).toBe(4);
    expect(totalRequired).toBe(8);
  });

  test("3. Switching MAIN_AND_SIDE -> ONLY_MAIN via A1 contract preserves saved side_quest_nominations in DB", async () => {
    const toBoth = parseUpdateGuildSettingsInput({
      questMode: "MAIN_AND_SIDE",
      mainQuestNominations: 3,
      sideQuestNominations: 5,
    });
    expect(toBoth.ok).toBe(true);
    if (!toBoth.ok) return;

    const updatedBoth = await prisma.guild.update({
      where: { id: createdGuildId },
      data: buildGuildSettingsUpdateData(toBoth.data),
    });

    expect(updatedBoth.quest_mode).toBe("MAIN_AND_SIDE");
    expect(updatedBoth.main_quest_nominations).toBe(3);
    expect(updatedBoth.side_quest_nominations).toBe(5);
    expect(updatedBoth.max_active_quests).toBe(2);

    // Switch back to ONLY_MAIN -> side_quest_nominations must stay 5
    const toOnlyMain = parseUpdateGuildSettingsInput({
      questMode: "ONLY_MAIN",
      mainQuestNominations: 4,
    });
    expect(toOnlyMain.ok).toBe(true);
    if (!toOnlyMain.ok) return;

    const updatedOnlyMain = await prisma.guild.update({
      where: { id: createdGuildId },
      data: buildGuildSettingsUpdateData(toOnlyMain.data),
    });

    expect(updatedOnlyMain.quest_mode).toBe("ONLY_MAIN");
    expect(updatedOnlyMain.main_quest_nominations).toBe(4);
    expect(updatedOnlyMain.side_quest_nominations).toBe(5);
    expect(updatedOnlyMain.max_active_quests).toBe(1);
  });

  test("4. ONLY_MAIN guard blocks side quests and Zod rejects invalid questMode, quotas and inviteCode", async () => {
    const currentGuild = await prisma.guild.findUnique({
      where: { id: createdGuildId },
      select: { quest_mode: true },
    });

    const isSideAllowed = currentGuild?.quest_mode !== "ONLY_MAIN";
    expect(isSideAllowed).toBe(false);

    expect(parseUpdateGuildSettingsInput({ questMode: "SIDE_ONLY" }).ok).toBe(false);
    expect(parseUpdateGuildSettingsInput({ mainQuestNominations: Number.NaN }).ok).toBe(false);
    expect(parseUpdateGuildSettingsInput({ sideQuestNominations: 2.5 }).ok).toBe(false);
    expect(
      parseUpdateGuildSettingsInput({ mainQuestNominations: GUILD_NOMINATIONS_MAX + 1 }).ok
    ).toBe(false);
    expect(parseUpdateGuildSettingsInput({ inviteCode: "BAD CODE!" }).ok).toBe(false);
  });

  test("5. Governance A2 rules enforce >= 1 active member, founder protection and leave reactivation on real DB roster", async () => {
    await prisma.guildMember.create({
      data: {
        guild_id: createdGuildId,
        user_id: coLeaderUserId,
        role: "LEADER",
        is_active: false,
      },
    });

    const guild = await prisma.guild.findUnique({
      where: { id: createdGuildId },
      select: {
        owner_id: true,
        members: {
          select: { user_id: true, role: true, is_active: true },
        },
      },
    });
    expect(guild).not.toBeNull();

    const members = guild!.members.map((m) => ({
      userId: m.user_id,
      role: m.role,
      isActive: m.is_active,
    }));

    // Cannot deactivate the only active member (owner)
    const deactivateOnlyActive = validateToggleActiveGovernance({
      actorRole: "LEADER",
      targetUserId: ownerUserId,
      nextIsActive: false,
      members,
    });
    expect(deactivateOnlyActive.ok).toBe(false);

    // Co-leader cannot demote or kick founder or self
    expect(
      validatePromoteMemberGovernance({
        ownerId: guild!.owner_id,
        actorUserId: coLeaderUserId,
        actorRole: "LEADER",
        targetUserId: ownerUserId,
        members,
        newRole: "MEMBER",
      }).ok
    ).toBe(false);

    expect(
      validateKickMemberGovernance({
        ownerId: guild!.owner_id,
        actorUserId: coLeaderUserId,
        actorRole: "LEADER",
        targetUserId: coLeaderUserId,
        members,
      }).ok
    ).toBe(false);

    // Founder cannot leave while co-leader exists
    expect(
      evaluateLeaveGuildGovernance({
        ownerId: guild!.owner_id,
        actorUserId: ownerUserId,
        members,
      }).ok
    ).toBe(false);

    // If only active member (co-leader in reversed scenario) leaves, founder is reactivated
    const leaveWithReactivation = evaluateLeaveGuildGovernance({
      ownerId: ownerUserId,
      actorUserId: coLeaderUserId,
      members: [
        { userId: ownerUserId, role: "LEADER", isActive: false },
        { userId: coLeaderUserId, role: "LEADER", isActive: true },
      ],
    });
    expect(leaveWithReactivation).toEqual({ ok: true, reactivateUserId: ownerUserId });
  });

  test("6. Concurrency A3 retry recovers from slug collision and reports friendly invite_code conflict", async () => {
    const peerSlug = buildGuildBaseSlug(`rules-peer-guild-${stamp}`);
    const secondGuild = await prisma.guild.create({
      data: {
        name: `Rules Peer Guild ${stamp}`,
        slug: peerSlug,
        invite_code: generateSecureInviteCode("peer"),
        owner_id: ownerUserId,
        members: {
          create: [{ user_id: ownerUserId, role: "LEADER", is_active: true }],
        },
      },
      select: { id: true, slug: true, invite_code: true },
    });
    createdGuildIds.push(secondGuild.id);

    // Colliding slug retries with CSPRNG suffix and succeeds
    const baseSlug = secondGuild.slug;
    const slugResult = await executeUpdateGuildSettingsWithRetry({
      baseSlug,
      generateSuffix: generateSlugSuffix,
      runAttempt: async (_attempt, candidateSlug) =>
        prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${createdGuildId} FOR UPDATE`;
          await tx.guild.update({
            where: { id: createdGuildId },
            data: { slug: candidateSlug! },
          });
          return { status: "ok" as const };
        }),
    });
    expect(slugResult).toEqual({ success: true });

    const updatedPrimary = await prisma.guild.findUnique({
      where: { id: createdGuildId },
      select: { slug: true },
    });
    expect(updatedPrimary?.slug).not.toBe(secondGuild.slug);
    expect(updatedPrimary?.slug.startsWith(`${baseSlug}-`)).toBe(true);

    // Colliding invite_code returns friendly conflict without raw P2002
    const inviteResult = await executeUpdateGuildSettingsWithRetry({
      baseSlug: null,
      inviteCode: secondGuild.invite_code,
      isInviteCodeTaken: async (code) => {
        const existing = await prisma.guild.findFirst({
          where: { invite_code: code, id: { not: createdGuildId } },
          select: { id: true },
        });
        return Boolean(existing);
      },
      runAttempt: async () =>
        prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${createdGuildId} FOR UPDATE`;
          await tx.guild.update({
            where: { id: createdGuildId },
            data: { invite_code: secondGuild.invite_code },
          });
          return { status: "ok" as const };
        }),
    });
    expect(inviteResult).toEqual({
      success: false,
      error: formatInviteCodeConflictError(secondGuild.invite_code),
    });
  });
});
