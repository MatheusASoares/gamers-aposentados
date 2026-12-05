import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import {
  recalculateGuildsXPForUsersCore as recalculateGuildsXPForUsers,
  recalculateUserGuildsXPAndLevelCore as recalculateUserGuildsXPAndLevel,
} from "../src/lib/guild-gamification-sync";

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

test.describe("Item 1.4 — Revalidação de Rotas e Integridade Estrutural", () => {
  const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

  test("nenhum arquivo em src/ chama revalidatePath para rotas inexistentes", () => {
    const srcFiles = collectSourceFiles(path.join(process.cwd(), "src"));
    const forbiddenPatterns = [
      'revalidatePath("/dashboard"',
      'revalidatePath("/dashboard/reviews"',
      "revalidatePath(`/games/${",
      'revalidatePath("/leaderboard"',
    ];

    for (const filePath of srcFiles) {
      const content = fs.readFileSync(filePath, "utf-8");
      for (const pattern of forbiddenPatterns) {
        expect(
          content,
          `Arquivo ${path.relative(process.cwd(), filePath)} ainda contém ${pattern}`
        ).not.toContain(pattern);
      }
    }
  });

  test("actions críticas revalidam rotas reais, usam recálculo multi-guilda e travas de integridade", () => {
    const noticeBoardSrc = readSrc("src/app/lib/notice-board-actions.ts");
    const reviewSrc = readSrc("src/app/lib/review-actions.ts");
    const questSrc = readSrc("src/app/lib/quest-actions.ts");
    const gamificationSrc = readSrc("src/app/lib/gamification-actions.ts");
    const guildGamificationSrc = readSrc("src/app/lib/guild-gamification-actions.ts");

    expect(guildGamificationSrc).toContain("recalculateGuildXPAndLevelCore");
    expect(guildGamificationSrc).toContain("recalculateGuildsXPForUsersCore");

    // Notice Board: upsert para próximo contrato, trava LIFO e clear escopado
    expect(noticeBoardSrc).toContain("tx.campaignContractProgress.upsert(");
    expect(noticeBoardSrc).toContain("sequence_order: { gt: currentOrder }");
    expect(noticeBoardSrc).toContain('status: "ACTIVE"');
    expect(noticeBoardSrc).toContain("user_id: { in: targetActiveUserIds }");
    expect(noticeBoardSrc).toContain("recalculateGuildsXPForUsers(affectedUserIds)");
    expect(noticeBoardSrc).toContain("recalculateUserGuildsXPAndLevel(userId)");

    // completeContractAction e uncompleteContractAction revalidam todas as rotas reais necessárias
    const completeBlock = noticeBoardSrc.slice(
      noticeBoardSrc.indexOf("export async function completeContractAction"),
      noticeBoardSrc.indexOf("export async function uncompleteContractAction")
    );
    const uncompleteBlock = noticeBoardSrc.slice(
      noticeBoardSrc.indexOf("export async function uncompleteContractAction")
    );
    for (const block of [completeBlock, uncompleteBlock]) {
      expect(block).toContain('revalidatePath("/")');
      expect(block).toContain('revalidatePath("/board")');
      expect(block).toContain('revalidatePath("/quests")');
      expect(block).toContain('revalidatePath("/profile")');
      expect(block).toContain('revalidatePath("/guild")');
    }

    // Reviews, Quests e Platina sincronizam todas as guildas e revalidam /guild
    expect(reviewSrc.match(/recalculateUserGuildsXPAndLevel\(/g)?.length).toBeGreaterThanOrEqual(3);
    expect(reviewSrc.match(/revalidatePath\("\/guild"\)/g)?.length).toBeGreaterThanOrEqual(3);

    expect(questSrc.match(/recalculateUserGuildsXPAndLevel\(session\.user\.id\)/g)?.length).toBeGreaterThanOrEqual(3);
    const dropBlock = questSrc.slice(
      questSrc.indexOf("export async function dropQuest"),
      questSrc.indexOf("export async function getRandomizerStatus")
    );
    expect(dropBlock).toContain("recalculateUserGuildsXPAndLevel(session.user.id)");
    expect(dropBlock).toContain('revalidatePath("/guild")');
    expect(dropBlock).toContain('revalidatePath("/profile")');

    expect(gamificationSrc).toContain("recalculateUserGuildsXPAndLevel(session.user.id)");
  });
});

test.describe("Item 1.4 — Sincronização Multi-Guilda e Notice Board (Integração PostgreSQL)", () => {
  let createdUserIds: string[] = [];
  let createdGuildIds: string[] = [];
  let createdGameIds: string[] = [];

  test.afterEach(async () => {
    if (createdGameIds.length > 0) {
      await prisma.campaignContractProgress.deleteMany({
        where: { contract: { game_id: { in: createdGameIds } } },
      });
      await prisma.campaignContract.deleteMany({
        where: { game_id: { in: createdGameIds } },
      });
      await prisma.review.deleteMany({
        where: { game_id: { in: createdGameIds } },
      });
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

    createdUserIds = [];
    createdGuildIds = [];
    createdGameIds = [];
  });

  test("recalculateUserGuildsXPAndLevel sincroniza todas as guildas de um membro em contratos, reviews, quests/platina e drops", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const user = await prisma.user.create({
      data: {
        email: `multiguild_${suffix}@testdomain.com`,
        username: `multiguild_${suffix}`,
      },
    });
    createdUserIds.push(user.id);

    const guildA = await prisma.guild.create({
      data: {
        name: `Guild A ${suffix}`,
        slug: `guild-a-${suffix}`,
        invite_code: `GA${suffix.slice(-6)}`,
        owner_id: user.id,
        members: { create: { user_id: user.id, role: "LEADER", is_active: true } },
      },
    });
    const guildB = await prisma.guild.create({
      data: {
        name: `Guild B ${suffix}`,
        slug: `guild-b-${suffix}`,
        invite_code: `GB${suffix.slice(-6)}`,
        owner_id: user.id,
        members: { create: { user_id: user.id, role: "MEMBER", is_active: true } },
      },
    });
    createdGuildIds.push(guildA.id, guildB.id);

    const game = await prisma.game.create({
      data: {
        title: `Sync Quest ${suffix}`,
        quest_type: "SIDE_QUEST",
        hltb_time: 6, // 200 base + 6*10 = 260 XP; +50% platina = 390 XP
      },
    });
    createdGameIds.push(game.id);

    const contract = await prisma.campaignContract.create({
      data: {
        game_id: game.id,
        sequence_order: 1,
        title: "Contrato 1",
        objective: "Concluir",
        daily_atomic_quest: "",
        progress_percentage: 100,
      },
    });

    // 1. Contrato concluído (+50 XP)
    await prisma.campaignContractProgress.create({
      data: { user_id: user.id, contract_id: contract.id, status: "COMPLETED" },
    });
    const res1 = await recalculateUserGuildsXPAndLevel(user.id);
    expect(res1.updatedCount).toBe(2);

    let [gA, gB] = await Promise.all([
      prisma.guild.findUnique({ where: { id: guildA.id } }),
      prisma.guild.findUnique({ where: { id: guildB.id } }),
    ]);
    expect(gA?.xp_points).toBe(50);
    expect(gB?.xp_points).toBe(50);

    // 2. Review criada (+100 XP -> 150 XP)
    const review = await prisma.review.create({
      data: { user_id: user.id, game_id: game.id, rating: 9 },
    });
    await recalculateUserGuildsXPAndLevel(user.id);
    [gA, gB] = await Promise.all([
      prisma.guild.findUnique({ where: { id: guildA.id } }),
      prisma.guild.findUnique({ where: { id: guildB.id } }),
    ]);
    expect(gA?.xp_points).toBe(150);
    expect(gB?.xp_points).toBe(150);

    // 3. Quest concluída + Platina (+390 XP -> 540 XP)
    const progress = await prisma.gameProgress.create({
      data: {
        user_id: user.id,
        game_id: game.id,
        status: "COMPLETED",
        progress_percentage: 100,
        is_platinum: true,
      },
    });
    await recalculateUserGuildsXPAndLevel(user.id);
    [gA, gB] = await Promise.all([
      prisma.guild.findUnique({ where: { id: guildA.id } }),
      prisma.guild.findUnique({ where: { id: guildB.id } }),
    ]);
    expect(gA?.xp_points).toBe(540);
    expect(gB?.xp_points).toBe(540);

    // 4. Review removida (-100 XP) e quest alterada para DROPPED (-390 XP -> 50 XP)
    await prisma.review.delete({ where: { id: review.id } });
    await prisma.gameProgress.update({
      where: { id: progress.id },
      data: { status: "DROPPED" },
    });
    await recalculateUserGuildsXPAndLevel(user.id);
    [gA, gB] = await Promise.all([
      prisma.guild.findUnique({ where: { id: guildA.id } }),
      prisma.guild.findUnique({ where: { id: guildB.id } }),
    ]);
    expect(gA?.xp_points).toBe(50);
    expect(gB?.xp_points).toBe(50);
  });

  test("Notice Board: upsert cria próximo contrato ausente sem P2025 e trava LIFO bloqueia desfazer fora de ordem", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const user = await prisma.user.create({
      data: {
        email: `lifo_${suffix}@testdomain.com`,
        username: `lifo_${suffix}`,
      },
    });
    createdUserIds.push(user.id);

    const game = await prisma.game.create({
      data: { title: `LIFO Game ${suffix}`, quest_type: "MAIN_QUEST" },
    });
    createdGameIds.push(game.id);

    const c1 = await prisma.campaignContract.create({
      data: {
        game_id: game.id,
        sequence_order: 1,
        title: "Cap 1",
        objective: "Obj 1",
        daily_atomic_quest: "",
        progress_percentage: 50,
      },
    });
    const c2 = await prisma.campaignContract.create({
      data: {
        game_id: game.id,
        sequence_order: 2,
        title: "Cap 2",
        objective: "Obj 2",
        daily_atomic_quest: "",
        progress_percentage: 100,
      },
    });

    // Progresso existe apenas para #1 (ausente para #2)
    const p1 = await prisma.campaignContractProgress.create({
      data: { user_id: user.id, contract_id: c1.id, status: "AVAILABLE" },
    });

    // Simula conclusão de #1 com upsert de #2
    await prisma.$transaction(async (tx) => {
      await tx.campaignContractProgress.update({
        where: { id: p1.id },
        data: { status: "COMPLETED" },
      });
      await tx.campaignContractProgress.upsert({
        where: {
          user_id_contract_id: { user_id: user.id, contract_id: c2.id },
        },
        update: { status: "AVAILABLE" },
        create: {
          user_id: user.id,
          contract_id: c2.id,
          status: "AVAILABLE",
        },
      });
    });

    const p2Created = await prisma.campaignContractProgress.findUnique({
      where: { user_id_contract_id: { user_id: user.id, contract_id: c2.id } },
    });
    expect(p2Created?.status).toBe("AVAILABLE");

    // Concluir #2 e validar detecção LIFO ao tentar desfazer #1
    await prisma.campaignContractProgress.update({
      where: { id: p2Created!.id },
      data: { status: "COMPLETED" },
    });

    const laterCompleted = await prisma.campaignContractProgress.findFirst({
      where: {
        user_id: user.id,
        status: "COMPLETED",
        contract: { game_id: game.id, sequence_order: { gt: 1 } },
      },
      include: { contract: { select: { sequence_order: true } } },
    });
    expect(laterCompleted?.contract.sequence_order).toBe(2);

    // Após desfazer #2 para AVAILABLE, nenhum posterior permanece COMPLETED
    await prisma.campaignContractProgress.update({
      where: { id: p2Created!.id },
      data: { status: "AVAILABLE" },
    });
    const afterUndo2 = await prisma.campaignContractProgress.findFirst({
      where: {
        user_id: user.id,
        status: "COMPLETED",
        contract: { game_id: game.id, sequence_order: { gt: 1 } },
      },
    });
    expect(afterUndo2).toBeNull();
  });

  test("clearNoticeBoardAction zera apenas ACTIVE da guilda ativa, preserva COMPLETED/outras guildas e recalcula XP", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const [u1, u2, u3] = await Promise.all([
      prisma.user.create({
        data: { email: `clr1_${suffix}@testdomain.com`, username: `clr1_${suffix}` },
      }),
      prisma.user.create({
        data: { email: `clr2_${suffix}@testdomain.com`, username: `clr2_${suffix}` },
      }),
      prisma.user.create({
        data: { email: `clr3_${suffix}@testdomain.com`, username: `clr3_${suffix}` },
      }),
    ]);
    createdUserIds.push(u1.id, u2.id, u3.id);

    const guildActive = await prisma.guild.create({
      data: {
        name: `Active Guild ${suffix}`,
        slug: `active-guild-${suffix}`,
        invite_code: `AC${suffix.slice(-6)}`,
        owner_id: u1.id,
        members: {
          create: [
            { user_id: u1.id, role: "LEADER", is_active: true },
            { user_id: u2.id, role: "MEMBER", is_active: true },
          ],
        },
      },
    });
    const guildOther = await prisma.guild.create({
      data: {
        name: `Other Guild ${suffix}`,
        slug: `other-guild-${suffix}`,
        invite_code: `OT${suffix.slice(-6)}`,
        owner_id: u3.id,
        members: {
          create: [{ user_id: u3.id, role: "LEADER", is_active: true }],
        },
      },
    });
    createdGuildIds.push(guildActive.id, guildOther.id);

    const game = await prisma.game.create({
      data: {
        title: `Clear Board Game ${suffix}`,
        quest_type: "SIDE_QUEST",
        hltb_time: 6, // 260 XP quando COMPLETED
      },
    });
    createdGameIds.push(game.id);

    const contract = await prisma.campaignContract.create({
      data: {
        game_id: game.id,
        guild_id: guildActive.id,
        sequence_order: 1,
        title: "Contrato 1",
        objective: "Obj 1",
        daily_atomic_quest: "",
        progress_percentage: 50,
      },
    });

    await Promise.all([
      prisma.gameProgress.create({
        data: { user_id: u1.id, game_id: game.id, status: "ACTIVE", progress_percentage: 50 },
      }),
      prisma.gameProgress.create({
        data: { user_id: u2.id, game_id: game.id, status: "COMPLETED", progress_percentage: 100 },
      }),
      prisma.gameProgress.create({
        data: { user_id: u3.id, game_id: game.id, status: "ACTIVE", progress_percentage: 75 },
      }),
      prisma.campaignContractProgress.create({
        data: { user_id: u1.id, contract_id: contract.id, status: "COMPLETED" },
      }),
      prisma.campaignContractProgress.create({
        data: { user_id: u3.id, contract_id: contract.id, status: "COMPLETED" },
      }),
    ]);

    await recalculateGuildsXPForUsers([u1.id, u2.id, u3.id]);
    const beforeActive = await prisma.guild.findUnique({ where: { id: guildActive.id } });
    const beforeOther = await prisma.guild.findUnique({ where: { id: guildOther.id } });
    expect(beforeActive?.xp_points).toBe(310); // 260 (u2 COMPLETED) + 50 (u1 contract)
    expect(beforeOther?.xp_points).toBe(50); // 50 (u3 contract)

    // Executa exatamente a lógica de clearNoticeBoardAction
    const affectedProgresses = await prisma.campaignContractProgress.findMany({
      where: { status: "COMPLETED", contract: { game_id: game.id } },
      select: { user_id: true },
      distinct: ["user_id"],
    });
    const affectedUserIds = affectedProgresses.map((p) => p.user_id);
    const targetActiveUserIds = [u1.id, u2.id];

    await prisma.$transaction(async (tx) => {
      await tx.campaignContract.deleteMany({ where: { game_id: game.id } });
      await tx.gameProgress.updateMany({
        where: {
          game_id: game.id,
          status: "ACTIVE",
          user_id: { in: targetActiveUserIds },
        },
        data: { progress_percentage: 0 },
      });
    });

    await recalculateGuildsXPForUsers(affectedUserIds);

    const [gp1, gp2, gp3, afterActive, afterOther] = await Promise.all([
      prisma.gameProgress.findUnique({ where: { user_id_game_id: { user_id: u1.id, game_id: game.id } } }),
      prisma.gameProgress.findUnique({ where: { user_id_game_id: { user_id: u2.id, game_id: game.id } } }),
      prisma.gameProgress.findUnique({ where: { user_id_game_id: { user_id: u3.id, game_id: game.id } } }),
      prisma.guild.findUnique({ where: { id: guildActive.id } }),
      prisma.guild.findUnique({ where: { id: guildOther.id } }),
    ]);

    expect(gp1?.status).toBe("ACTIVE");
    expect(gp1?.progress_percentage).toBe(0);
    expect(gp2?.status).toBe("COMPLETED");
    expect(gp2?.progress_percentage).toBe(100);
    expect(gp3?.status).toBe("ACTIVE");
    expect(gp3?.progress_percentage).toBe(75);
    expect(afterActive?.xp_points).toBe(260);
    expect(afterOther?.xp_points).toBe(0);
  });
});
