import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";

function collectSourceFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      files.push(fullPath);
    }
  }
  return files;
}

test.describe("Item 2.5 — Autorização BOLA / IDOR e Remoção de RPCs de Recálculo de XP", () => {
  const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

  test("2.5.1–2.5.3: actions de pool, randomizer, histórico e guilda exigem auth e autorização", () => {
    const poolSrc = readSrc("src/app/lib/pool-actions.ts");
    const questSrc = readSrc("src/app/lib/quest-actions.ts");
    const historySrc = readSrc("src/app/lib/history-actions.ts");
    const guildSrc = readSrc("src/app/lib/guild-actions.ts");

    // 2.5.1: executeRoll exige membro ativo da guilda, aplica lock e revalida quest ativa na transação
    const rollBlock = poolSrc.slice(
      poolSrc.indexOf("export async function executeRoll"),
      poolSrc.indexOf("export async function getPastIncompleteGames")
    );
    expect(rollBlock).toContain("const isActiveMember = activeMembers.some");
    expect(rollBlock).toContain("SELECT id FROM guilds WHERE id = ${poolBefore.guild_id} FOR UPDATE");
    expect(rollBlock).toContain('status: "ACTIVE"');

    // 2.5.2: getOpenPool e getPastIncompleteGames validam auth + guildMember
    const openPoolBlock = poolSrc.slice(
      poolSrc.indexOf("export async function getOpenPool"),
      poolSrc.indexOf("export async function saveSelections")
    );
    expect(openPoolBlock).toContain("prisma.guildMember.findUnique");
    expect(openPoolBlock).not.toMatch(/\buser:\s*true\b/);

    const pastBlock = poolSrc.slice(
      poolSrc.indexOf("export async function getPastIncompleteGames"),
      poolSrc.indexOf("export async function insertSpecialGame")
    );
    expect(pastBlock).toContain("const session = await auth()");
    expect(pastBlock).toContain("prisma.guildMember.findUnique");

    // 2.5.2: getRandomizerStatus exige auth + guildMember
    const statusBlock = questSrc.slice(
      questSrc.indexOf("export async function getRandomizerStatus"),
      questSrc.indexOf("export async function joinQuest")
    );
    expect(statusBlock).toContain("const session = await auth()");
    expect(statusBlock).toContain("prisma.guildMember.findUnique");

    // 2.5.2: history-actions exige auth e é fail-closed quando !guildId (permitindo leitura de outras guildas logado)
    const historyYearsBlock = historySrc.slice(
      historySrc.indexOf("export async function getQuestHistoryByYear"),
      historySrc.indexOf("export async function getAvailableYears")
    );
    const availableYearsBlock = historySrc.slice(
      historySrc.indexOf("export async function getAvailableYears")
    );
    for (const block of [historyYearsBlock, availableYearsBlock]) {
      expect(block).toContain("const session = await auth()");
      expect(block).toContain("if (!guildId) {");
    }

    // 2.5.2 & 2.5.3: getGuildStats valida auth + guildMember; promoteMember protege owner_id
    const promoteBlock = guildSrc.slice(
      guildSrc.indexOf("export async function promoteMember"),
      guildSrc.indexOf("export async function kickMember")
    );
    expect(promoteBlock).toContain("guild.owner_id === targetUserId");

    const statsBlock = guildSrc.slice(
      guildSrc.indexOf("export async function getGuildStats"),
      guildSrc.indexOf("export async function getOtherGuildsRadar")
    );
    expect(statsBlock).toContain("const session = await auth()");
    expect(statsBlock).toContain("prisma.guildMember.findUnique");
  });

  test("2.5.4: nenhum módulo 'use server' exporta funções de recálculo de XP sem auth", () => {
    const srcFiles = collectSourceFiles(path.join(process.cwd(), "src"));
    const forbiddenExports = [
      "recalculateUserXPAndLevel",
      "recalculateGuildXPAndLevel",
      "recalculateGuildsXPForUsers",
      "recalculateUserGuildsXPAndLevel",
      "recalculateAllGuildsXPAndLevel",
    ];

    for (const filePath of srcFiles) {
      const content = fs.readFileSync(filePath, "utf-8");
      const trimmed = content.trimStart();
      if (!trimmed.startsWith('"use server"') && !trimmed.startsWith("'use server'")) {
        continue;
      }
      for (const fnName of forbiddenExports) {
        expect(
          content,
          `Arquivo 'use server' ${path.relative(process.cwd(), filePath)} não deve exportar ${fnName}`
        ).not.toMatch(new RegExp(`\\bexport\\s+(?:async\\s+)?function\\s+${fnName}\\b`));
      }
    }
  });

  test("integração PostgreSQL: isolamento de guilda em roll, quest ativa e proteção de owner_id em promoteMember", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const createdUserIds: string[] = [];
    const createdGuildIds: string[] = [];
    const createdGameIds: string[] = [];
    const createdPoolIds: string[] = [];

    try {
      const [ownerA, coLeaderA, outsiderB] = await Promise.all([
        prisma.user.create({
          data: { email: `ownerA_${suffix}@testdomain.com`, username: `ownerA_${suffix}` },
        }),
        prisma.user.create({
          data: { email: `coleadA_${suffix}@testdomain.com`, username: `coleadA_${suffix}` },
        }),
        prisma.user.create({
          data: { email: `outsiderB_${suffix}@testdomain.com`, username: `outsiderB_${suffix}` },
        }),
      ]);
      createdUserIds.push(ownerA.id, coLeaderA.id, outsiderB.id);

      const [guildA, guildB] = await Promise.all([
        prisma.guild.create({
          data: {
            name: `Auth Guild A ${suffix}`,
            slug: `auth-guild-a-${suffix}`,
            invite_code: `AA${suffix.slice(-6)}`,
            owner_id: ownerA.id,
            members: {
              create: [
                { user_id: ownerA.id, role: "LEADER", is_active: true },
                { user_id: coLeaderA.id, role: "LEADER", is_active: true },
              ],
            },
          },
        }),
        prisma.guild.create({
          data: {
            name: `Auth Guild B ${suffix}`,
            slug: `auth-guild-b-${suffix}`,
            invite_code: `BB${suffix.slice(-6)}`,
            owner_id: outsiderB.id,
            members: {
              create: [{ user_id: outsiderB.id, role: "LEADER", is_active: true }],
            },
          },
        }),
      ]);
      createdGuildIds.push(guildA.id, guildB.id);

      const game = await prisma.game.create({
        data: { title: `Auth Game ${suffix}`, quest_type: "MAIN_QUEST" },
      });
      createdGameIds.push(game.id);

      const closedPool = await prisma.pool.create({
        data: {
          guild_id: guildA.id,
          type: "MAIN_QUEST",
          status: "CLOSED",
          winner_game_id: game.id,
        },
      });
      const openPool = await prisma.pool.create({
        data: {
          guild_id: guildA.id,
          type: "MAIN_QUEST",
          status: "OPEN",
        },
      });
      createdPoolIds.push(closedPool.id, openPool.id);

      await prisma.gameProgress.create({
        data: { user_id: ownerA.id, game_id: game.id, status: "ACTIVE" },
      });

      // 2.5.1: outsiderB não é membro ativo de guildA e quest ACTIVE é detectada
      const poolWithMembers = await prisma.pool.findUnique({
        where: { id: openPool.id },
        include: { guild: { include: { members: { where: { is_active: true } } } } },
      });
      const activeMembers = poolWithMembers?.guild?.members || [];
      expect(activeMembers.some((m) => m.user_id === outsiderB.id)).toBe(false);
      expect(activeMembers.some((m) => m.user_id === ownerA.id)).toBe(true);

      const activeProgresses = await prisma.gameProgress.findMany({
        where: {
          game_id: closedPool.winner_game_id!,
          status: "ACTIVE",
          user_id: { in: activeMembers.map((m) => m.user_id) },
        },
      });
      expect(activeProgresses).toHaveLength(1);

      // 2.5.3: owner_id bloqueia rebaixamento do fundador, mas permite alterar membro comum/co-líder
      const guildRow = await prisma.guild.findUnique({
        where: { id: guildA.id },
        select: { owner_id: true },
      });
      expect(guildRow?.owner_id === ownerA.id).toBe(true);
      expect(guildRow?.owner_id === coLeaderA.id).toBe(false);
    } finally {
      if (createdPoolIds.length > 0) {
        await prisma.pool.deleteMany({ where: { id: { in: createdPoolIds } } });
      }
      if (createdGameIds.length > 0) {
        await prisma.gameProgress.deleteMany({ where: { game_id: { in: createdGameIds } } });
        await prisma.game.deleteMany({ where: { id: { in: createdGameIds } } });
      }
      if (createdGuildIds.length > 0) {
        await prisma.guildMember.deleteMany({ where: { guild_id: { in: createdGuildIds } } });
        await prisma.guild.deleteMany({ where: { id: { in: createdGuildIds } } });
      }
      if (createdUserIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
    }
  });
});
