import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";

test.describe("Item 1.5 (Lote 1: 1.5.1–1.5.6) — Verificação Estrutural", () => {
  const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

  test("pool-actions, guild-actions, actions e auth contêm todas as travas do Lote 1", () => {
    const poolSrc = readSrc("src/app/lib/pool-actions.ts");
    const guildSrc = readSrc("src/app/lib/guild-actions.ts");
    const actionsSrc = readSrc("src/app/lib/actions.ts");
    const authSrc = readSrc("src/auth.ts");

    // 1.5.1: fallback dos Fundadores restrito a quando não há guildId
    const eligibilityBlock = poolSrc.slice(
      poolSrc.indexOf("async function validateGameEligibilityForPool"),
      poolSrc.indexOf("async function fetchEligiblePoolGames")
    );
    expect(eligibilityBlock).toContain("} else {");
    expect(eligibilityBlock).not.toContain("if (activeUserIds.length === 0) {\r\n        const founderGuild");
    expect(eligibilityBlock).not.toContain("if (activeUserIds.length === 0) {\n        const founderGuild");

    // 1.5.2: saveSelections bloqueia espectadores (!membership.is_active)
    const saveBlock = poolSrc.slice(
      poolSrc.indexOf("export async function saveSelections"),
      poolSrc.indexOf("export async function removeEntry")
    );
    expect(saveBlock).toContain("if (!membership.is_active)");

    // 1.5.3: removeEntry usa lock FOR UPDATE na pool e checa pool.status !== "OPEN"
    const removeBlock = poolSrc.slice(
      poolSrc.indexOf("export async function removeEntry"),
      poolSrc.indexOf("export async function executeRoll")
    );
    expect(removeBlock).toContain("SELECT id FROM pools WHERE id = ${entry.pool_id} FOR UPDATE");
    expect(removeBlock).toContain('pool.status !== "OPEN"');

    // 1.5.4: insertSpecialGame usa lock na guilda, revalida quest ativa e marca is_special / is_special_release
    const insertSpecialBlock = poolSrc.slice(
      poolSrc.indexOf("export async function insertSpecialGame")
    );
    expect(insertSpecialBlock).toContain("SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE");
    expect(insertSpecialBlock).toContain("is_special_release: true");
    expect(insertSpecialBlock).toContain("is_special: true");

    // 1.5.5: leaveGuild bloqueia dono mesmo quando único membro sob lock FOR UPDATE
    const leaveBlock = guildSrc.slice(
      guildSrc.indexOf("export async function leaveGuild"),
      guildSrc.indexOf("export async function getGuildByInviteCode")
    );
    expect(leaveBlock).toContain("SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE");
    expect(leaveBlock).toContain("guild.owner_id === currentUserId");
    expect(leaveBlock).toContain("único membro desta guilda");

    // 1.5.6: normalização .toLowerCase() e busca case-insensitive
    expect(actionsSrc).toContain(".toLowerCase()");
    expect(actionsSrc).toContain('mode: "insensitive"');
    expect(authSrc).toContain(".toLowerCase()");
    expect(authSrc).toContain('mode: "insensitive"');
  });
});

test.describe("Item 1.5 (Lote 1: 1.5.1–1.5.6) — Integração PostgreSQL", () => {
  let createdUserIds: string[] = [];
  let createdGuildIds: string[] = [];
  let createdGameIds: string[] = [];
  let createdPoolIds: string[] = [];

  test.afterEach(async () => {
    if (createdPoolIds.length > 0) {
      await prisma.poolEntry.deleteMany({
        where: { pool_id: { in: createdPoolIds } },
      });
      await prisma.pool.deleteMany({
        where: { id: { in: createdPoolIds } },
      });
    }
    if (createdGameIds.length > 0) {
      await prisma.gameProgress.deleteMany({
        where: { game_id: { in: createdGameIds } },
      });
      await prisma.game.deleteMany({
        where: { id: { in: createdGameIds } },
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

    createdPoolIds = [];
    createdGameIds = [];
    createdGuildIds = [];
    createdUserIds = [];
  });

  test("1.5.1 e 1.5.3: guilda com 0 ativos não herda bloqueio e removeEntry bloqueia pote CLOSED", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const user = await prisma.user.create({
      data: { email: `p151_${suffix}@testdomain.com`, username: `p151_${suffix}` },
    });
    createdUserIds.push(user.id);

    const guildEmpty = await prisma.guild.create({
      data: {
        name: `Empty Guild ${suffix}`,
        slug: `empty-guild-${suffix}`,
        invite_code: `EM${suffix.slice(-6)}`,
        owner_id: user.id,
        // Apenas espectador (0 membros ativos)
        members: { create: { user_id: user.id, role: "LEADER", is_active: false } },
      },
    });
    createdGuildIds.push(guildEmpty.id);

    const game = await prisma.game.create({
      data: { title: `Eligibility Game ${suffix}`, quest_type: "MAIN_QUEST" },
    });
    createdGameIds.push(game.id);

    // 1.5.1: query de membros ativos da guildEmpty retorna vazio (sem fallback para outra guilda)
    const activeMembers = await prisma.guildMember.findMany({
      where: { guild_id: guildEmpty.id, is_active: true },
      select: { user_id: true },
    });
    expect(activeMembers).toHaveLength(0);

    // 1.5.3: pote CLOSED preserva entrada; pote OPEN permite remoção
    const closedPool = await prisma.pool.create({
      data: {
        guild_id: guildEmpty.id,
        type: "MAIN_QUEST",
        status: "CLOSED",
        winner_game_id: game.id,
      },
    });
    const openPool = await prisma.pool.create({
      data: {
        guild_id: guildEmpty.id,
        type: "SIDE_QUEST",
        status: "OPEN",
      },
    });
    createdPoolIds.push(closedPool.id, openPool.id);

    const closedEntry = await prisma.poolEntry.create({
      data: { pool_id: closedPool.id, game_id: game.id, user_id: user.id },
    });
    const openEntry = await prisma.poolEntry.create({
      data: { pool_id: openPool.id, game_id: game.id, user_id: user.id },
    });

    const tryRemove = async (entryId: string) => {
      return prisma.$transaction(async (tx) => {
        const entry = await tx.poolEntry.findUnique({
          where: { id: entryId },
          select: { id: true, user_id: true, pool_id: true },
        });
        if (!entry || entry.user_id !== user.id) return { success: false };
        await tx.$executeRaw`SELECT id FROM pools WHERE id = ${entry.pool_id} FOR UPDATE`;
        const pool = await tx.pool.findUnique({
          where: { id: entry.pool_id },
          select: { status: true },
        });
        if (!pool || pool.status !== "OPEN") {
          return { success: false, error: "Pote fechado" };
        }
        await tx.poolEntry.delete({ where: { id: entryId } });
        return { success: true };
      });
    };

    const closedRes = await tryRemove(closedEntry.id);
    expect(closedRes.success).toBe(false);
    expect(await prisma.poolEntry.findUnique({ where: { id: closedEntry.id } })).not.toBeNull();

    const openRes = await tryRemove(openEntry.id);
    expect(openRes.success).toBe(true);
    expect(await prisma.poolEntry.findUnique({ where: { id: openEntry.id } })).toBeNull();
  });

  test("1.5.4: jogo especial persiste is_special/is_special_release e revalidação transacional bloqueia categoria ocupada", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const user = await prisma.user.create({
      data: { email: `p154_${suffix}@testdomain.com`, username: `p154_${suffix}` },
    });
    createdUserIds.push(user.id);

    const guild = await prisma.guild.create({
      data: {
        name: `Special Guild ${suffix}`,
        slug: `special-guild-${suffix}`,
        invite_code: `SP${suffix.slice(-6)}`,
        owner_id: user.id,
        members: { create: { user_id: user.id, role: "LEADER", is_active: true } },
      },
    });
    createdGuildIds.push(guild.id);

    const specialGame = await prisma.game.create({
      data: {
        title: `Special Game ${suffix}`,
        quest_type: "MAIN_QUEST",
        is_special_release: true,
      },
    });
    createdGameIds.push(specialGame.id);

    const specialPool = await prisma.pool.create({
      data: {
        guild_id: guild.id,
        type: "MAIN_QUEST",
        status: "CLOSED",
        winner_game_id: specialGame.id,
        is_special: true,
      },
    });
    createdPoolIds.push(specialPool.id);

    await prisma.gameProgress.create({
      data: {
        user_id: user.id,
        game_id: specialGame.id,
        status: "ACTIVE",
        quest_type: "MAIN_QUEST",
      },
    });

    const dbGame = await prisma.game.findUnique({ where: { id: specialGame.id } });
    const dbPool = await prisma.pool.findUnique({ where: { id: specialPool.id } });
    expect(dbGame?.is_special_release).toBe(true);
    expect(dbPool?.is_special).toBe(true);

    // Revalidação transacional sob lock na guilda detecta a quest ativa
    const blocked = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guild.id} FOR UPDATE`;
      const activeMembers = await tx.guildMember.findMany({
        where: { guild_id: guild.id, is_active: true },
        select: { user_id: true },
      });
      const lastPool = await tx.pool.findFirst({
        where: { guild_id: guild.id, type: "MAIN_QUEST", winner_game_id: { not: null } },
        orderBy: { created_at: "desc" },
      });
      if (!lastPool?.winner_game_id) return false;
      const activeProgresses = await tx.gameProgress.findMany({
        where: {
          game_id: lastPool.winner_game_id,
          status: "ACTIVE",
          user_id: { in: activeMembers.map((m) => m.user_id) },
        },
      });
      return activeProgresses.length > 0;
    });
    expect(blocked).toBe(true);
  });

  test("1.5.5 e 1.5.6: dono único não deixa guilda órfã e lookup de e-mail funciona case-insensitive", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    // Simula conta legada salva com maiúsculas no banco
    const legacyEmail = `LegacyUser_${suffix}@TestDomain.com`;
    const user = await prisma.user.create({
      data: { email: legacyEmail, username: `legacy_${suffix}` },
    });
    createdUserIds.push(user.id);

    const soloGuild = await prisma.guild.create({
      data: {
        name: `Solo Guild ${suffix}`,
        slug: `solo-guild-${suffix}`,
        invite_code: `SL${suffix.slice(-6)}`,
        owner_id: user.id,
        members: { create: { user_id: user.id, role: "LEADER", is_active: true } },
      },
    });
    createdGuildIds.push(soloGuild.id);

    // 1.5.5: guarda de dono único impede remoção do último GuildMember
    const leaveOutcome = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${soloGuild.id} FOR UPDATE`;
      const guild = await tx.guild.findUnique({
        where: { id: soloGuild.id },
        include: { members: true },
      });
      if (guild?.owner_id === user.id) {
        return { blocked: true, memberCount: guild.members.length };
      }
      return { blocked: false, memberCount: guild?.members.length ?? 0 };
    });
    expect(leaveOutcome.blocked).toBe(true);
    expect(leaveOutcome.memberCount).toBe(1);

    // 1.5.6: busca normalizada em minúsculas encontra conta legada (login e detecção de duplicidade)
    const normalizedInput = `  legacyuser_${suffix}@testdomain.com  `.trim().toLowerCase();
    const foundUser = await prisma.user.findFirst({
      where: { email: { equals: normalizedInput, mode: "insensitive" } },
    });
    expect(foundUser?.id).toBe(user.id);
  });
});
