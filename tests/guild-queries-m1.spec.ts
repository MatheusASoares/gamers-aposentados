import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { attachLatestPoolsToRadarGuilds } from "../src/lib/guild-radar-auth";
import { generateSecureInviteCode } from "../src/lib/guild-security";

test.describe("M1 — Otimização de Queries Prisma e Deduplicação em /invite/[code]", () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    let userAId: string;
    let userBId: string;
    let userInactiveId: string;
    let guildId: string;
    let gameCoopId: string;
    let gameSoloId: string;
    const poolIds: string[] = [];

    test.beforeAll(async () => {
        const [userA, userB, userInactive] = await Promise.all([
            prisma.user.create({
                data: {
                    name: `M1 User A ${suffix}`,
                    email: `m1-a-${suffix}@test.com`,
                },
            }),
            prisma.user.create({
                data: {
                    name: `M1 User B ${suffix}`,
                    email: `m1-b-${suffix}@test.com`,
                },
            }),
            prisma.user.create({
                data: {
                    name: `M1 Inactive ${suffix}`,
                    email: `m1-inactive-${suffix}@test.com`,
                },
            }),
        ]);
        userAId = userA.id;
        userBId = userB.id;
        userInactiveId = userInactive.id;

        const guild = await prisma.guild.create({
            data: {
                name: `M1 Guild ${suffix}`,
                slug: `m1-guild-${suffix}`,
                invite_code: generateSecureInviteCode("m1q"),
                owner_id: userAId,
                members: {
                    create: [
                        { user_id: userAId, role: "LEADER", is_active: true },
                        { user_id: userBId, role: "MEMBER", is_active: true },
                        { user_id: userInactiveId, role: "MEMBER", is_active: false },
                    ],
                },
            },
        });
        guildId = guild.id;

        const [gameCoop, gameSolo] = await Promise.all([
            prisma.game.create({
                data: { title: `M1 Coop Game ${suffix}`, quest_type: "MAIN_QUEST" },
            }),
            prisma.game.create({
                data: { title: `M1 Solo Game ${suffix}`, quest_type: "SIDE_QUEST" },
            }),
        ]);
        gameCoopId = gameCoop.id;
        gameSoloId = gameSolo.id;

        const [closedPool, openPool] = await Promise.all([
            prisma.pool.create({
                data: {
                    type: "MAIN_QUEST",
                    status: "CLOSED",
                    guild_id: guildId,
                    winner_game_id: gameCoopId,
                },
            }),
            prisma.pool.create({
                data: {
                    type: "SIDE_QUEST",
                    status: "OPEN",
                    guild_id: guildId,
                    winner_game_id: gameSoloId,
                },
            }),
        ]);
        poolIds.push(closedPool.id, openPool.id);

        await prisma.gameProgress.createMany({
            data: [
                {
                    user_id: userAId,
                    game_id: gameCoopId,
                    status: "COMPLETED",
                    progress_percentage: 100,
                    is_platinum: true,
                },
                {
                    user_id: userBId,
                    game_id: gameCoopId,
                    status: "COMPLETED",
                    progress_percentage: 100,
                    is_platinum: false,
                },
                {
                    user_id: userAId,
                    game_id: gameSoloId,
                    status: "ACTIVE",
                    progress_percentage: 100,
                    is_platinum: true,
                },
            ],
        });
    });

    test.afterAll(async () => {
        if (poolIds.length > 0) {
            await prisma.pool.deleteMany({ where: { id: { in: poolIds } } });
        }
        const gameIds = [gameCoopId, gameSoloId].filter(Boolean);
        if (gameIds.length > 0) {
            await prisma.game.deleteMany({ where: { id: { in: gameIds } } });
        }
        if (guildId) {
            await prisma.guild.deleteMany({ where: { id: guildId } });
        }
        const userIds = [userAId, userBId, userInactiveId].filter(Boolean);
        if (userIds.length > 0) {
            await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        }
    });

    test("attachLatestPoolsToRadarGuilds agrupa potes por guild_id e preserva ordem/guildas vazias", () => {
        const guilds = [
            {
                id: "g-1",
                name: "Guild 1",
                slug: "g-1",
                level: 3,
                equipped_emblem: null,
                quest_mode: "MAIN_AND_SIDE",
                members: [],
            },
            {
                id: "g-2",
                name: "Guild 2",
                slug: "g-2",
                level: 1,
                equipped_emblem: null,
                quest_mode: "ONLY_MAIN",
                members: [],
            },
        ];

        const merged = attachLatestPoolsToRadarGuilds(guilds, [
            {
                id: "p-1",
                guild_id: "g-1",
                type: "MAIN_QUEST",
                winner_game: { id: "game-1", title: "Game 1", cover_url: null },
            },
            {
                id: "p-orphan",
                guild_id: null,
                type: "SIDE_QUEST",
                winner_game: { id: "game-x", title: "Orphan", cover_url: null },
            },
        ]);

        expect(merged[0].pools).toHaveLength(1);
        expect(merged[0].pools[0].id).toBe("p-1");
        expect(merged[1].pools).toEqual([]);
    });

    test("getGuildStats query otimizada (_count filtrado + select mínimo) preserva métricas exatas", async () => {
        const guild = await prisma.guild.findUnique({
            where: { id: guildId },
            select: {
                members: { select: { user_id: true } },
                _count: {
                    select: {
                        pools: {
                            where: { status: "CLOSED", winner_game_id: { not: null } },
                        },
                    },
                },
            },
        });

        expect(guild).not.toBeNull();
        expect(guild!._count.pools).toBe(1);
        expect(guild!.members).toHaveLength(3);

        const memberUserIds = guild!.members.map((m) => m.user_id);
        const completedProgresses = await prisma.gameProgress.findMany({
            where: {
                user_id: { in: memberUserIds },
                OR: [{ status: "COMPLETED" }, { progress_percentage: 100 }],
            },
            select: {
                game_id: true,
                user_id: true,
                is_platinum: true,
            },
        });

        const totalPlatinums = completedProgresses.filter((p) => p.is_platinum).length;
        const gameCompletionsByUser = new Map<string, Set<string>>();
        for (const p of completedProgresses) {
            if (!gameCompletionsByUser.has(p.game_id)) {
                gameCompletionsByUser.set(p.game_id, new Set());
            }
            gameCompletionsByUser.get(p.game_id)!.add(p.user_id);
        }

        const coopThreshold = Math.min(2, Math.max(1, memberUserIds.length));
        let coopCompletedGames = 0;
        for (const userSet of gameCompletionsByUser.values()) {
            if (userSet.size >= coopThreshold) coopCompletedGames++;
        }

        expect(totalPlatinums).toBe(2);
        expect(coopCompletedGames).toBe(1);
    });

    test("getUserGuilds query agregada groupBy retorna contagem exata de membros totais e ativos", async () => {
        const rows = await prisma.guildMember.groupBy({
            by: ["guild_id", "is_active"],
            where: { guild_id: { in: [guildId] } },
            _count: { _all: true },
        });

        const counts = { total: 0, active: 0 };
        for (const row of rows) {
            counts.total += row._count._all;
            if (row.is_active) counts.active += row._count._all;
        }

        expect(counts.total).toBe(3);
        expect(counts.active).toBe(2);
    });

    test("Verificações estruturais M1 em guild-actions.ts e /invite/[code]/page.tsx", () => {
        const guildActionsSrc = fs.readFileSync(
            path.join(process.cwd(), "src/app/lib/guild-actions.ts"),
            "utf-8"
        );
        const invitePageSrc = fs.readFileSync(
            path.join(process.cwd(), "src/app/(main)/invite/[code]/page.tsx"),
            "utf-8"
        );

        // getActiveGuild deduplicado
        expect(guildActionsSrc).toContain("const ACTIVE_GUILD_INCLUDE =");
        expect(
            guildActionsSrc.match(/include:\s*ACTIVE_GUILD_INCLUDE/g)?.length
        ).toBe(3);

        // getUserGuilds usa groupBy em vez de carregar linhas de membros
        const userGuildsStart = guildActionsSrc.indexOf("export async function getUserGuilds");
        const activeGuildStart = guildActionsSrc.indexOf("export async function getActiveGuild");
        const userGuildsBlock = guildActionsSrc.slice(userGuildsStart, activeGuildStart);
        expect(userGuildsBlock).toContain("prisma.guildMember.groupBy");
        expect(userGuildsBlock).not.toContain("members: {");

        // getGuildStats sem includes inutilizados
        const statsStart = guildActionsSrc.indexOf("export async function getGuildStats");
        const statsEnd = guildActionsSrc.indexOf("function mapToActiveGuildDetails");
        const statsBlock = guildActionsSrc.slice(statsStart, statsEnd);
        expect(statsBlock).not.toContain("winner_game: true");
        expect(statsBlock).not.toContain("include: { game: true }");
        expect(statsBlock).toContain("_count:");
        expect(statsBlock).toContain("game_id: true");
        expect(statsBlock).toContain("user_id: true");
        expect(statsBlock).toContain("is_platinum: true");

        // getOtherGuildsRadar usa DISTINCT ON por guild_id e type
        const radarStart = guildActionsSrc.indexOf("export async function getOtherGuildsRadar");
        const selectorStart = guildActionsSrc.indexOf("export async function getAllGuildsForSelector");
        const radarBlock = guildActionsSrc.slice(radarStart, selectorStart);
        expect(radarBlock).toContain('distinct: ["guild_id", "type"]');
        expect(radarBlock).toContain("attachLatestPoolsToRadarGuilds");

        // /invite/[code]/page.tsx usa React.cache() sem dupla chamada direta
        expect(invitePageSrc).toContain('import { cache } from "react"');
        expect(invitePageSrc).toContain("const getCachedGuildByInviteCode = cache(");
        expect(
            invitePageSrc.match(/getCachedGuildByInviteCode\(/g)?.length
        ).toBe(2);
        expect(
            invitePageSrc.match(/getGuildByInviteCode\(/g)?.length
        ).toBe(1);
    });
});
