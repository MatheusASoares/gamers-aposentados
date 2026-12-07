import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";

test.describe("Item 2.2 — Bloqueio de Vazamento de Senha (Hash Bcrypt) e E-mail", () => {
  const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

  test("verificação estrutural: api/pools, page.tsx e Leaderboard não expõem user: true, nominator: true nem email", () => {
    const poolsApiSrc =
      readSrc("src/app/api/pools/route.ts") + "\n" + readSrc("src/lib/pools-api.ts");
    const homePageSrc = readSrc("src/app/(main)/page.tsx");
    const leaderboardSrc = readSrc("src/components/dashboard/Leaderboard.tsx");

    expect(poolsApiSrc).toContain("PUBLIC_POOL_USER_SELECT");
    expect(poolsApiSrc).not.toMatch(/\buser:\s*true\b/);

    expect(homePageSrc).toContain("PUBLIC_USER_SELECT");
    expect(homePageSrc).not.toMatch(/\bnominator:\s*true\b/);
    expect(homePageSrc).not.toMatch(/\buser:\s*true\b/);
    expect(homePageSrc).not.toContain("const email = user.email");

    const playerStatsBlock = leaderboardSrc.slice(
      leaderboardSrc.indexOf("export interface PlayerStats"),
      leaderboardSrc.indexOf("export interface MemberLeaderboardStats")
    );
    expect(playerStatsBlock).not.toContain("email:");
  });

  test("queries com select explícito nunca serializam password nem email no JSON", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const secretHash = "$2a$10$secretHashForTest22NeverLeakToClient";
    const secretEmail = `secret_22_${suffix}@testdomain.com`;

    let userId = "";
    let guildId = "";
    let gameId = "";
    let poolId = "";

    try {
      const user = await prisma.user.create({
        data: {
          email: secretEmail,
          username: `pub_${suffix}`,
          name: `Public Name ${suffix}`,
          password: secretHash,
        },
      });
      userId = user.id;

      const guild = await prisma.guild.create({
        data: {
          name: `Leak Guard Guild ${suffix}`,
          slug: `leak-guard-${suffix}`,
          invite_code: `LK${suffix.slice(-6)}`,
          owner_id: userId,
          members: { create: { user_id: userId, role: "LEADER", is_active: true } },
        },
      });
      guildId = guild.id;

      const game = await prisma.game.create({
        data: {
          title: `Leak Guard Game ${suffix}`,
          quest_type: "MAIN_QUEST",
          nominated_by_id: userId,
        },
      });
      gameId = game.id;

      const pool = await prisma.pool.create({
        data: {
          guild_id: guildId,
          type: "MAIN_QUEST",
          status: "CLOSED",
          winner_game_id: gameId,
          entries: {
            create: [{ game_id: gameId, user_id: userId }],
          },
        },
      });
      poolId = pool.id;

      const PUBLIC_SELECT = { id: true, name: true, username: true, image: true } as const;

      const queriedPool = await prisma.pool.findFirst({
        where: { id: poolId },
        include: {
          entries: { include: { game: true, user: { select: PUBLIC_SELECT } } },
          winner_game: { include: { nominator: { select: PUBLIC_SELECT } } },
        },
      });

      const serialized = JSON.stringify(queriedPool);
      expect(serialized).not.toContain('"password"');
      expect(serialized).not.toContain('"email"');
      expect(serialized).not.toContain(secretHash);
      expect(serialized).not.toContain(secretEmail);
      expect(serialized).toContain(`Public Name ${suffix}`);
      expect(serialized).toContain(`pub_${suffix}`);
    } finally {
      if (poolId) {
        await prisma.poolEntry.deleteMany({ where: { pool_id: poolId } });
        await prisma.pool.deleteMany({ where: { id: poolId } });
      }
      if (gameId) await prisma.game.deleteMany({ where: { id: gameId } });
      if (guildId) {
        await prisma.guildMember.deleteMany({ where: { guild_id: guildId } });
        await prisma.guild.deleteMany({ where: { id: guildId } });
      }
      if (userId) await prisma.user.deleteMany({ where: { id: userId } });
    }
  });
});
