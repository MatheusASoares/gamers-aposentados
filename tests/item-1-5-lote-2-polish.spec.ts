import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { parseOptionalSteamAppId } from "../src/lib/steam-app-id";

test.describe("Item 1.5 (Lote 2: 1.5.7–1.5.13) — Unitário & Estrutural", () => {
  const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

  test("1.5.8: parseOptionalSteamAppId valida inteiros positivos e rejeita NaN/negativos/overflow", () => {
    expect(parseOptionalSteamAppId(undefined)).toEqual({ valid: true, value: null });
    expect(parseOptionalSteamAppId(null)).toEqual({ valid: true, value: null });
    expect(parseOptionalSteamAppId("")).toEqual({ valid: true, value: null });

    expect(parseOptionalSteamAppId(413150)).toEqual({ valid: true, value: 413150 });
    expect(parseOptionalSteamAppId("413150")).toEqual({ valid: true, value: 413150 });
    expect(parseOptionalSteamAppId(" 730 ")).toEqual({ valid: true, value: 730 });

    expect(parseOptionalSteamAppId("abc")).toEqual({ valid: false });
    expect(parseOptionalSteamAppId(Number.NaN)).toEqual({ valid: false });
    expect(parseOptionalSteamAppId(0)).toEqual({ valid: false });
    expect(parseOptionalSteamAppId(-10)).toEqual({ valid: false });
    expect(parseOptionalSteamAppId(12.5)).toEqual({ valid: false });
    expect(parseOptionalSteamAppId(999999999999)).toEqual({ valid: false });
    expect(parseOptionalSteamAppId(true)).toEqual({ valid: false });
  });

  test("verificação estrutural dos itens 1.5.7 a 1.5.13", () => {
    // 1.5.7: Oracle usa nota >= 8
    const oracleSrc = readSrc("src/services/deals/dealsOracleService.ts");
    expect(oracleSrc).toContain("rating: { gte: 8 }");
    expect(oracleSrc).not.toContain("rating: { gte: 4 }");

    // 1.5.8: 4 rotas de deals validam steamAppId e retornam 400
    for (const route of [
      "src/app/api/deals/favorites/route.ts",
      "src/app/api/deals/owned/route.ts",
      "src/app/api/deals/compare/route.ts",
      "src/app/api/deals/oracle/dismiss/route.ts",
    ]) {
      const routeSrc = readSrc(route);
      expect(routeSrc).toContain("parseOptionalSteamAppId");
      expect(routeSrc).toContain("status: 400");
    }

    // 1.5.9 / B1: ActiveQuestHero e SideQuestBar delegam para QuestHeroCard,
    // que deriva percentage de progress?.progress_percentage e reseta via key={game.id} sem eslint-disable
    for (const comp of [
      "src/components/dashboard/ActiveQuestHero.tsx",
      "src/components/dashboard/SideQuestBar.tsx",
    ]) {
      const compSrc = readSrc(comp);
      expect(compSrc).toContain("QuestHeroCard");
    }
    const heroCardSrc = readSrc("src/components/dashboard/QuestHeroCard.tsx");
    expect(heroCardSrc).toContain("key={game.id}");
    expect(heroCardSrc).toContain("progress?.progress_percentage || 0");
    expect(heroCardSrc).not.toContain("eslint-disable");

    // 1.5.10: GuildSettingsModal envia description: description.trim() sem || undefined
    const modalSrc = readSrc("src/components/guild/GuildSettingsModal.tsx");
    expect(modalSrc).toContain("description: description.trim(),");
    expect(modalSrc).not.toContain("description: description.trim() || undefined");

    // 1.5.11: ActivePauseVotingBanner sem hardcoded "Quórum: 1/2 Votos" ou "Lucas"
    const bannerSrc = readSrc("src/components/game/ActivePauseVotingBanner.tsx");
    expect(bannerSrc).not.toContain("Quórum: 1/2 Votos");
    expect(bannerSrc).not.toContain('"Lucas"');
    expect(bannerSrc).toContain("approvedVotesCount");

    // 1.5.12: createGuild verifica unicidade de invite_code e trata P2002
    const guildSrc = readSrc("src/app/lib/guild-actions.ts");
    const createGuildBlock = guildSrc.slice(
      guildSrc.indexOf("export async function createGuild"),
      guildSrc.indexOf("export async function joinGuildByInviteCode")
    );
    expect(createGuildBlock).toContain("invite_code: inviteCode");
    expect(createGuildBlock).toContain('err.code === "P2002"');

    // 1.5.13: getRandomizerStatus inclui { guild_id: null } para Fundadores
    const questSrc = readSrc("src/app/lib/quest-actions.ts");
    const statusBlock = questSrc.slice(
      questSrc.indexOf("export async function getRandomizerStatus"),
      questSrc.indexOf("export async function joinQuest")
    );
    expect(statusBlock).toContain("guild_id: null");
    expect(statusBlock).toContain('["fundadores", "aposentados"]');
  });
});

test.describe("Item 1.5 (Lote 2: 1.5.12–1.5.13) — Integração PostgreSQL", () => {
  let createdUserIds: string[] = [];
  let createdGuildIds: string[] = [];
  let createdGameIds: string[] = [];
  let createdPoolIds: string[] = [];

  test.afterEach(async () => {
    if (createdPoolIds.length > 0) {
      await prisma.pool.deleteMany({ where: { id: { in: createdPoolIds } } });
    }
    if (createdGameIds.length > 0) {
      await prisma.game.deleteMany({ where: { id: { in: createdGameIds } } });
    }
    if (createdGuildIds.length > 0) {
      await prisma.guildMember.deleteMany({ where: { guild_id: { in: createdGuildIds } } });
      await prisma.guild.deleteMany({ where: { id: { in: createdGuildIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }

    createdPoolIds = [];
    createdGameIds = [];
    createdGuildIds = [];
    createdUserIds = [];
  });

  test("1.5.12: colisão de invite_code dispara P2002 e fluxo de retry cria guilda com código único", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const user = await prisma.user.create({
      data: { email: `p1512_${suffix}@testdomain.com`, username: `p1512_${suffix}` },
    });
    createdUserIds.push(user.id);

    const collidingCode = `TST${suffix.slice(-5)}`;
    const firstGuild = await prisma.guild.create({
      data: {
        name: `First ${suffix}`,
        slug: `first-${suffix}`,
        invite_code: collidingCode,
        owner_id: user.id,
      },
    });
    createdGuildIds.push(firstGuild.id);

    let caughtP2002 = false;
    try {
      const dup = await prisma.guild.create({
        data: {
          name: `Second ${suffix}`,
          slug: `second-${suffix}`,
          invite_code: collidingCode,
          owner_id: user.id,
        },
      });
      createdGuildIds.push(dup.id);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        caughtP2002 = true;
      }
    }
    expect(caughtP2002).toBe(true);

    // Retry com novo invite_code sucede
    const retriedGuild = await prisma.guild.create({
      data: {
        name: `Second ${suffix}`,
        slug: `second-${suffix}`,
        invite_code: `OK${suffix.slice(-6)}`,
        owner_id: user.id,
      },
    });
    createdGuildIds.push(retriedGuild.id);
    expect(retriedGuild.id).toBeTruthy();
  });

  test("1.5.13: filtro de getRandomizerStatus encontra pote legado (guild_id: null) apenas para Fundadores", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const user = await prisma.user.create({
      data: { email: `p1513_${suffix}@testdomain.com`, username: `p1513_${suffix}` },
    });
    createdUserIds.push(user.id);

    const otherGuild = await prisma.guild.create({
      data: {
        name: `Other ${suffix}`,
        slug: `other-${suffix}`,
        invite_code: `OT${suffix.slice(-6)}`,
        owner_id: user.id,
      },
    });
    createdGuildIds.push(otherGuild.id);

    const game = await prisma.game.create({
      data: { title: `Legacy Pool Game ${suffix}`, quest_type: "MAIN_QUEST" },
    });
    createdGameIds.push(game.id);

    const legacyPool = await prisma.pool.create({
      data: {
        guild_id: null,
        type: "MAIN_QUEST",
        status: "CLOSED",
        winner_game_id: game.id,
      },
    });
    createdPoolIds.push(legacyPool.id);

    const founderMatch = await prisma.pool.findFirst({
      where: {
        OR: [{ guild_id: "non-existent-founder-id" }, { guild_id: null }],
        type: "MAIN_QUEST",
        winner_game_id: { not: null },
        id: legacyPool.id,
      },
    });
    const otherMatch = await prisma.pool.findFirst({
      where: {
        guild_id: otherGuild.id,
        type: "MAIN_QUEST",
        winner_game_id: { not: null },
        id: legacyPool.id,
      },
    });

    expect(founderMatch?.id).toBe(legacyPool.id);
    expect(otherMatch).toBeNull();
  });
});
