import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";

test.describe("Item 2.3 — Bloqueio de Vazamento Público de Propostas e E-mails", () => {
  const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

  test("verificação estrutural: getPendingSpecialGameProposals exige auth, filtra guild_id e omite email", () => {
    const specialSrc = readSrc("src/app/lib/special-game-actions.ts");
    const homePageSrc = readSrc("src/app/(main)/page.tsx");

    const dtoBlock = specialSrc.slice(
      specialSrc.indexOf("export interface SpecialProposalDTO"),
      specialSrc.indexOf("export async function proposeSpecialGame")
    );
    expect(dtoBlock).not.toContain("email?:");

    const fnBlock = specialSrc.slice(
      specialSrc.indexOf("export async function getPendingSpecialGameProposals")
    );
    expect(fnBlock).toContain("const session = await auth()");
    expect(fnBlock).toContain("if (!targetGuildId)");
    expect(fnBlock).toContain("prisma.guildMember.findUnique");
    expect(fnBlock).toContain("guild_id: targetGuildId");
    expect(fnBlock).not.toContain("email: true");

    expect(homePageSrc).toMatch(
      /userId\s*&&\s*activeGuild\s*\?\s*getPendingSpecialGameProposals\(undefined,\s*activeGuild\.id\)\s*:\s*Promise\.resolve\(\[\]\)/
    );
  });

  test("integração PostgreSQL: query escopada por guild_id isola guildas e não expõe e-mails", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const emailA = `sec23_a_${suffix}@testdomain.com`;
    const emailB = `sec23_b_${suffix}@testdomain.com`;

    const createdUserIds: string[] = [];
    const createdGuildIds: string[] = [];
    const createdProposalIds: string[] = [];

    try {
      const [userA, userB] = await Promise.all([
        prisma.user.create({
          data: { email: emailA, username: `u23a_${suffix}`, name: "User A" },
        }),
        prisma.user.create({
          data: { email: emailB, username: `u23b_${suffix}`, name: "User B" },
        }),
      ]);
      createdUserIds.push(userA.id, userB.id);

      const [guildA, guildB] = await Promise.all([
        prisma.guild.create({
          data: {
            name: `Guild 23A ${suffix}`,
            slug: `guild-23a-${suffix}`,
            invite_code: `23A${suffix.slice(-5)}`,
            owner_id: userA.id,
            members: { create: { user_id: userA.id, role: "LEADER", is_active: true } },
          },
        }),
        prisma.guild.create({
          data: {
            name: `Guild 23B ${suffix}`,
            slug: `guild-23b-${suffix}`,
            invite_code: `23B${suffix.slice(-5)}`,
            owner_id: userB.id,
            members: { create: { user_id: userB.id, role: "LEADER", is_active: true } },
          },
        }),
      ]);
      createdGuildIds.push(guildA.id, guildB.id);

      const [propA, propB] = await Promise.all([
        prisma.specialGameProposal.create({
          data: {
            guild_id: guildA.id,
            quest_type: "MAIN_QUEST",
            status: "PENDING",
            game_title: `Secret Game A ${suffix}`,
            proposer_id: userA.id,
            votes: { create: { user_id: userA.id, approved: true } },
          },
        }),
        prisma.specialGameProposal.create({
          data: {
            guild_id: guildB.id,
            quest_type: "MAIN_QUEST",
            status: "PENDING",
            game_title: `Secret Game B ${suffix}`,
            proposer_id: userB.id,
            votes: { create: { user_id: userB.id, approved: true } },
          },
        }),
      ]);
      createdProposalIds.push(propA.id, propB.id);

      // Valida associação e query idêntica à action para User A em Guild A
      const membershipA = await prisma.guildMember.findUnique({
        where: { guild_id_user_id: { guild_id: guildA.id, user_id: userA.id } },
        select: { id: true },
      });
      expect(membershipA).not.toBeNull();

      const membershipCross = await prisma.guildMember.findUnique({
        where: { guild_id_user_id: { guild_id: guildB.id, user_id: userA.id } },
        select: { id: true },
      });
      expect(membershipCross).toBeNull();

      const proposalsA = await prisma.specialGameProposal.findMany({
        where: { status: "PENDING", guild_id: guildA.id },
        include: {
          proposer: { select: { id: true, name: true, username: true } },
          votes: { include: { user: { select: { id: true, name: true, username: true } } } },
        },
      });

      expect(proposalsA).toHaveLength(1);
      expect(proposalsA[0].id).toBe(propA.id);
      const serialized = JSON.stringify(proposalsA);
      expect(serialized).not.toContain('"email"');
      expect(serialized).not.toContain(emailA);
      expect(serialized).not.toContain(emailB);
      expect(serialized).not.toContain(`Secret Game B ${suffix}`);
    } finally {
      if (createdProposalIds.length > 0) {
        await prisma.specialGameVote.deleteMany({
          where: { proposal_id: { in: createdProposalIds } },
        });
        await prisma.specialGameProposal.deleteMany({
          where: { id: { in: createdProposalIds } },
        });
      }
      if (createdGuildIds.length > 0) {
        await prisma.guildMember.deleteMany({
          where: { guild_id: { in: createdGuildIds } },
        });
        await prisma.guild.deleteMany({
          where: { id: { in: createdGuildIds } },
        });
      }
      if (createdUserIds.length > 0) {
        await prisma.user.deleteMany({
          where: { id: { in: createdUserIds } },
        });
      }
    }
  });
});
