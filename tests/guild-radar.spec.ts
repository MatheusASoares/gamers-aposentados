import { test, expect } from "@playwright/test";
import { prisma } from "../src/lib/prisma";
import {
    attachLatestPoolsToRadarGuilds,
    loadAllGuildsForSelector,
    loadOtherGuildsRadar,
    type RadarGuildQueryRow,
} from "../src/lib/guild-radar-auth";
import {
    ACTIVE_GUILD_COOKIE_NAME,
    GUILD_LOOKUP_RATE_LIMIT,
    buildActiveGuildCookieOptions,
    clearActiveGuildCookieIfMatches,
    executeGetGuildByInviteCode,
    executeJoinGuildByInviteCode,
    generateSecureInviteCode,
    setActiveGuildCookie,
    type ActiveGuildCookieOptions,
    type ActiveGuildCookieStoreLike,
} from "../src/lib/guild-security";
import { InMemoryRateLimiter } from "../src/lib/rate-limiter";

function createFakeCookieStore() {
    const store = new Map<string, string>();
    const setCalls: Array<{ name: string; value: string; options: ActiveGuildCookieOptions }> = [];
    const deleteCalls: string[] = [];

    const cookieStore: ActiveGuildCookieStoreLike = {
        get: (name) => {
            const value = store.get(name);
            return value !== undefined ? { value } : undefined;
        },
        set: (name, value, options) => {
            store.set(name, value);
            setCalls.push({ name, value, options });
        },
        delete: (name) => {
            store.delete(name);
            deleteCalls.push(name);
        },
    };

    return { cookieStore, store, setCalls, deleteCalls };
}

test.describe("Guild Multiverse Radar, Auth (C1), Invites (C3) & Cross-Guild History", () => {
    const timestamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const inviteCodeA = generateSecureInviteCode("rad1");
    const inviteCodeB = generateSecureInviteCode("rad2");
    let guildAId: string;
    let guildBId: string;
    let userAId: string;
    let userBId: string;
    let userInactiveId: string;
    let gameAId: string;
    let gameBId: string;
    let gameBSideId: string;
    let poolAId: string;
    let poolBId: string;
    let poolBSideId: string;

    const findRadarGuildsFromDb = async (
        where?: { id: { not: string } }
    ): Promise<RadarGuildQueryRow[]> => {
        const scopedIds = [guildAId, guildBId].filter(
            (id) => !where || id !== where.id.not
        );
        return prisma.guild.findMany({
            where: { id: { in: scopedIds } },
            select: {
                id: true,
                name: true,
                slug: true,
                level: true,
                equipped_emblem: true,
                quest_mode: true,
                members: {
                    where: { is_active: true },
                    select: {
                        user: {
                            select: {
                                name: true,
                                username: true,
                                image: true,
                                level: true,
                            },
                        },
                    },
                },
                pools: {
                    where: {
                        status: "CLOSED",
                        winner_game_id: { not: null },
                    },
                    orderBy: { created_at: "desc" },
                    select: {
                        id: true,
                        type: true,
                        winner_game: {
                            select: {
                                id: true,
                                title: true,
                                cover_url: true,
                            },
                        },
                    },
                },
            },
        });
    };

    test.beforeAll(async () => {
        const [userA, userB, userInactive] = await Promise.all([
            prisma.user.create({
                data: {
                    name: `Radar Tester A ${timestamp}`,
                    email: `radar-a-${timestamp}@test.com`,
                    level: 5,
                },
            }),
            prisma.user.create({
                data: {
                    name: `Radar Tester B ${timestamp}`,
                    email: `radar-b-${timestamp}@test.com`,
                    level: 3,
                },
            }),
            prisma.user.create({
                data: {
                    name: `Inactive Member ${timestamp}`,
                    email: `inactive-${timestamp}@test.com`,
                    level: 1,
                },
            }),
        ]);
        userAId = userA.id;
        userBId = userB.id;
        userInactiveId = userInactive.id;

        const guildA = await prisma.guild.create({
            data: {
                name: `Guild Alpha ${timestamp}`,
                slug: `guild-alpha-${timestamp}`,
                invite_code: inviteCodeA,
                owner_id: userAId,
                level: 10,
                quest_mode: "MAIN_AND_SIDE",
                members: {
                    create: [
                        { user_id: userAId, role: "LEADER", is_active: true },
                        { user_id: userInactiveId, role: "MEMBER", is_active: false },
                    ],
                },
            },
        });
        guildAId = guildA.id;

        const guildB = await prisma.guild.create({
            data: {
                name: `Guild Beta ${timestamp}`,
                slug: `guild-beta-${timestamp}`,
                invite_code: inviteCodeB,
                owner_id: userBId,
                level: 4,
                quest_mode: "ONLY_MAIN",
                members: {
                    create: [{ user_id: userBId, role: "LEADER", is_active: true }],
                },
            },
        });
        guildBId = guildB.id;

        const [gameA, gameB, gameBSide] = await Promise.all([
            prisma.game.create({
                data: {
                    title: `Chrono Odyssey Alpha ${timestamp}`,
                    quest_type: "MAIN_QUEST",
                },
            }),
            prisma.game.create({
                data: {
                    title: `Metroid Vanguard Beta ${timestamp}`,
                    quest_type: "MAIN_QUEST",
                },
            }),
            prisma.game.create({
                data: {
                    title: `Ignored Side Beta ${timestamp}`,
                    quest_type: "SIDE_QUEST",
                },
            }),
        ]);
        gameAId = gameA.id;
        gameBId = gameB.id;
        gameBSideId = gameBSide.id;

        const [poolA, poolB, poolBSide] = await Promise.all([
            prisma.pool.create({
                data: {
                    type: "MAIN_QUEST",
                    status: "CLOSED",
                    guild_id: guildAId,
                    winner_game_id: gameAId,
                    created_at: new Date(),
                },
            }),
            prisma.pool.create({
                data: {
                    type: "MAIN_QUEST",
                    status: "CLOSED",
                    guild_id: guildBId,
                    winner_game_id: gameBId,
                    created_at: new Date(),
                },
            }),
            prisma.pool.create({
                data: {
                    type: "SIDE_QUEST",
                    status: "CLOSED",
                    guild_id: guildBId,
                    winner_game_id: gameBSideId,
                    created_at: new Date(),
                },
            }),
        ]);
        poolAId = poolA.id;
        poolBId = poolB.id;
        poolBSideId = poolBSide.id;
    });

    test.afterAll(async () => {
        const poolIds = [poolAId, poolBId, poolBSideId].filter(Boolean);
        if (poolIds.length > 0) {
            await prisma.pool.deleteMany({
                where: { id: { in: poolIds } },
            });
        }

        const gameIds = [gameAId, gameBId, gameBSideId].filter(Boolean);
        if (gameIds.length > 0) {
            await prisma.game.deleteMany({
                where: { id: { in: gameIds } },
            });
        }

        const guildIds = [guildAId, guildBId].filter(Boolean);
        if (guildIds.length > 0) {
            await prisma.guild.deleteMany({
                where: { id: { in: guildIds } },
            });
        }

        const userIds = [userAId, userBId, userInactiveId].filter(Boolean);
        if (userIds.length > 0) {
            await prisma.user.deleteMany({
                where: { id: { in: userIds } },
            });
        }
    });

    test("1. loadOtherGuildsRadar fails closed without session and excludes current active guild when authenticated", async () => {
        let unauthDbCalls = 0;
        const unauthResult = await loadOtherGuildsRadar(
            {
                getSession: async () => null,
                findGuilds: async (where) => {
                    unauthDbCalls += 1;
                    return findRadarGuildsFromDb(where);
                },
            },
            guildAId
        );
        expect(unauthResult).toEqual([]);
        expect(unauthDbCalls).toBe(0);

        const otherGuilds = await loadOtherGuildsRadar(
            {
                getSession: async () => ({ user: { id: userAId } }),
                findGuilds: findRadarGuildsFromDb,
            },
            guildAId
        );

        expect(otherGuilds.some((g) => g.guildId === guildAId)).toBe(false);
        expect(otherGuilds.some((g) => g.guildId === guildBId)).toBe(true);
    });

    test("2. loadOtherGuildsRadar maps winning MAIN game and suppresses SIDE_QUEST on ONLY_MAIN guilds", async () => {
        const otherGuilds = await loadOtherGuildsRadar(
            {
                getSession: async () => ({ user: { id: userAId } }),
                findGuilds: findRadarGuildsFromDb,
            },
            guildAId
        );

        const guildBDto = otherGuilds.find((g) => g.guildId === guildBId);
        expect(guildBDto).toBeDefined();
        expect(guildBDto?.questMode).toBe("ONLY_MAIN");
        expect(guildBDto?.activeGames).toHaveLength(1);
        expect(guildBDto?.activeGames[0]).toMatchObject({
            questType: "MAIN",
            gameId: gameBId,
            title: `Metroid Vanguard Beta ${timestamp}`,
        });
    });

    test("3. loadOtherGuildsRadar includes only active members and omits internal member/user IDs", async () => {
        const otherGuilds = await loadOtherGuildsRadar(
            {
                getSession: async () => ({ user: { id: userBId } }),
                findGuilds: findRadarGuildsFromDb,
            },
            guildBId
        );

        const guildADto = otherGuilds.find((g) => g.guildId === guildAId);
        expect(guildADto).toBeDefined();
        expect(guildADto?.members).toHaveLength(1);
        expect(guildADto?.members[0].name).toBe(`Radar Tester A ${timestamp}`);

        for (const member of guildADto!.members) {
            expect("id" in member).toBe(false);
            expect("userId" in member).toBe(false);
        }
    });

    test("4. loadAllGuildsForSelector fails closed without session and returns safe selector fields when authenticated", async () => {
        let unauthDbCalls = 0;
        const unauthResult = await loadAllGuildsForSelector({
            getSession: async () => null,
            findGuilds: async () => {
                unauthDbCalls += 1;
                return [];
            },
        });
        expect(unauthResult).toEqual([]);
        expect(unauthDbCalls).toBe(0);

        const guilds = await loadAllGuildsForSelector({
            getSession: async () => ({ user: { id: userAId } }),
            findGuilds: () =>
                prisma.guild.findMany({
                    select: { id: true, name: true, slug: true, level: true },
                    where: { id: { in: [guildAId, guildBId] } },
                    orderBy: { name: "asc" },
                }),
        });

        expect(guilds.length).toBe(2);
        const slugs = guilds.map((g) => g.slug);
        expect(slugs).toContain(`guild-alpha-${timestamp}`);
        expect(slugs).toContain(`guild-beta-${timestamp}`);
    });

    test("5. Quest history query strictly filters by targetGuildId", async () => {
        const [poolsGuildA, poolsGuildB] = await Promise.all([
            prisma.pool.findMany({
                where: {
                    guild_id: guildAId,
                    winner_game_id: { not: null },
                },
                include: { winner_game: true },
            }),
            prisma.pool.findMany({
                where: {
                    guild_id: guildBId,
                    winner_game_id: { not: null },
                },
                include: { winner_game: true },
            }),
        ]);

        const gameTitlesA = poolsGuildA.map((p) => p.winner_game?.title);
        const gameTitlesB = poolsGuildB.map((p) => p.winner_game?.title);

        expect(gameTitlesA).toContain(`Chrono Odyssey Alpha ${timestamp}`);
        expect(gameTitlesA).not.toContain(`Metroid Vanguard Beta ${timestamp}`);

        expect(gameTitlesB).toContain(`Metroid Vanguard Beta ${timestamp}`);
        expect(gameTitlesB).not.toContain(`Chrono Odyssey Alpha ${timestamp}`);
    });

    test("6. Security C3 integration: public invite projection, rate-limit, idempotent join and secure active_guild_id cookie", async () => {
        const lookupLimiter = new InMemoryRateLimiter();
        const findPublicInvite = (cleanCode: string) =>
            prisma.guild.findUnique({
                where: { invite_code: cleanCode },
                select: {
                    name: true,
                    description: true,
                    invite_code: true,
                    level: true,
                    equipped_title: true,
                    equipped_banner: true,
                    equipped_emblem: true,
                    _count: {
                        select: { members: true, pools: true },
                    },
                },
            });

        const publicDto = await executeGetGuildByInviteCode(inviteCodeA, {
            getClientIp: async () => "198.51.100.77",
            rateLimiter: lookupLimiter,
            findGuildByInviteCode: findPublicInvite,
        });

        expect(publicDto).not.toBeNull();
        expect(Object.keys(publicDto ?? {}).sort()).toEqual([
            "description",
            "equippedBanner",
            "equippedEmblem",
            "equippedTitle",
            "inviteCode",
            "level",
            "memberCount",
            "name",
            "poolsCount",
        ]);
        expect(publicDto?.inviteCode).toBe(inviteCodeA);
        expect("id" in (publicDto ?? {})).toBe(false);
        expect("slug" in (publicDto ?? {})).toBe(false);

        // Exhaust lookup rate limit for this IP
        for (let i = 1; i < GUILD_LOOKUP_RATE_LIMIT; i++) {
            await executeGetGuildByInviteCode(`MISS-${i}`, {
                getClientIp: async () => "198.51.100.77",
                rateLimiter: lookupLimiter,
                findGuildByInviteCode: async () => null,
            });
        }
        const rateLimitedDto = await executeGetGuildByInviteCode(inviteCodeA, {
            getClientIp: async () => "198.51.100.77",
            rateLimiter: lookupLimiter,
            findGuildByInviteCode: findPublicInvite,
        });
        expect(rateLimitedDto).toBeNull();

        // Join via invite code + idempotent repeat + secure cookie
        const joinLimiter = new InMemoryRateLimiter();
        const { cookieStore, store, setCalls, deleteCalls } = createFakeCookieStore();

        const joinDeps = {
            getSession: async () => ({ user: { id: userBId } }),
            getClientIp: async () => "203.0.113.42",
            rateLimiter: joinLimiter,
            findGuildByInviteCode: (cleanCode: string) =>
                prisma.guild.findUnique({
                    where: { invite_code: cleanCode },
                    select: {
                        id: true,
                        name: true,
                        members: { select: { user_id: true } },
                    },
                }),
            createMembership: async (targetGuildId: string, userId: string) => {
                await prisma.guildMember.create({
                    data: {
                        guild_id: targetGuildId,
                        user_id: userId,
                        role: "MEMBER",
                        is_active: true,
                    },
                });
            },
            setCookie: (targetGuildId: string) => {
                setActiveGuildCookie(cookieStore, targetGuildId, true);
            },
        };

        const firstJoin = await executeJoinGuildByInviteCode(inviteCodeA, joinDeps);
        expect(firstJoin).toEqual({
            success: true,
            guildId: guildAId,
            guildName: `Guild Alpha ${timestamp}`,
        });
        expect(setCalls[0].options).toEqual(buildActiveGuildCookieOptions(true));
        expect(store.get(ACTIVE_GUILD_COOKIE_NAME)).toBe(guildAId);

        const secondJoin = await executeJoinGuildByInviteCode(inviteCodeA, joinDeps);
        expect(secondJoin).toEqual({
            success: true,
            alreadyMember: true,
            guildId: guildAId,
            guildName: `Guild Alpha ${timestamp}`,
        });

        // Cookie clear only when guildId matches
        expect(clearActiveGuildCookieIfMatches(cookieStore, guildBId)).toBe(false);
        expect(deleteCalls).toHaveLength(0);
        expect(clearActiveGuildCookieIfMatches(cookieStore, guildAId)).toBe(true);
        expect(deleteCalls).toEqual([ACTIVE_GUILD_COOKIE_NAME]);
    });

    test("7. M1: DISTINCT ON por guild_id e type retorna no máximo 2 potes e não corta o MAIN_QUEST", async () => {
        const extraPoolIds: string[] = [];
        const extraGameIds: string[] = [];
        try {
            const sideGames = await Promise.all([
                prisma.game.create({
                    data: { title: `Side Older 1 ${timestamp}`, quest_type: "SIDE_QUEST" },
                }),
                prisma.game.create({
                    data: { title: `Side Older 2 ${timestamp}`, quest_type: "SIDE_QUEST" },
                }),
                prisma.game.create({
                    data: { title: `Side Latest ${timestamp}`, quest_type: "SIDE_QUEST" },
                }),
            ]);
            extraGameIds.push(...sideGames.map((g) => g.id));

            const baseTime = Date.now() + 60_000;
            const extraPools = await Promise.all([
                prisma.pool.create({
                    data: {
                        type: "SIDE_QUEST",
                        status: "CLOSED",
                        guild_id: guildAId,
                        winner_game_id: sideGames[0].id,
                        created_at: new Date(baseTime + 1_000),
                    },
                }),
                prisma.pool.create({
                    data: {
                        type: "SIDE_QUEST",
                        status: "CLOSED",
                        guild_id: guildAId,
                        winner_game_id: sideGames[1].id,
                        created_at: new Date(baseTime + 2_000),
                    },
                }),
                prisma.pool.create({
                    data: {
                        type: "SIDE_QUEST",
                        status: "CLOSED",
                        guild_id: guildAId,
                        winner_game_id: sideGames[2].id,
                        created_at: new Date(baseTime + 3_000),
                    },
                }),
            ]);
            extraPoolIds.push(...extraPools.map((p) => p.id));

            const radarResult = await loadOtherGuildsRadar(
                {
                    getSession: async () => ({ user: { id: userBId } }),
                    findGuilds: async (where) => {
                        const scopedIds = [guildAId, guildBId].filter(
                            (id) => !where || id !== where.id.not
                        );
                        const guilds = await prisma.guild.findMany({
                            where: { id: { in: scopedIds } },
                            select: {
                                id: true,
                                name: true,
                                slug: true,
                                level: true,
                                equipped_emblem: true,
                                quest_mode: true,
                                members: {
                                    where: { is_active: true },
                                    select: {
                                        user: {
                                            select: {
                                                name: true,
                                                username: true,
                                                image: true,
                                                level: true,
                                            },
                                        },
                                    },
                                    orderBy: [{ role: "asc" }, { joined_at: "asc" }],
                                },
                            },
                            orderBy: { level: "desc" },
                        });

                        const latestPools = await prisma.pool.findMany({
                            where: {
                                guild_id: { in: guilds.map((g) => g.id) },
                                winner_game_id: { not: null },
                            },
                            distinct: ["guild_id", "type"],
                            orderBy: [
                                { guild_id: "asc" },
                                { type: "asc" },
                                { created_at: "desc" },
                            ],
                            select: {
                                id: true,
                                guild_id: true,
                                type: true,
                                winner_game: {
                                    select: { id: true, title: true, cover_url: true },
                                },
                            },
                        });

                        expect(latestPools.filter((p) => p.guild_id === guildAId)).toHaveLength(2);
                        return attachLatestPoolsToRadarGuilds(guilds, latestPools);
                    },
                },
                guildBId
            );

            const alphaDto = radarResult.find((g) => g.guildId === guildAId);
            expect(alphaDto).toBeDefined();
            expect(alphaDto?.activeGames).toHaveLength(2);

            const mainGame = alphaDto?.activeGames.find((g) => g.questType === "MAIN");
            const sideGame = alphaDto?.activeGames.find((g) => g.questType === "SIDE");

            expect(mainGame?.title).toBe(`Chrono Odyssey Alpha ${timestamp}`);
            expect(sideGame?.title).toBe(`Side Latest ${timestamp}`);
        } finally {
            if (extraPoolIds.length > 0) {
                await prisma.pool.deleteMany({ where: { id: { in: extraPoolIds } } });
            }
            if (extraGameIds.length > 0) {
                await prisma.game.deleteMany({ where: { id: { in: extraGameIds } } });
            }
        }
    });
});
