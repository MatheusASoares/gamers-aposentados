import { test, expect } from "@playwright/test";
import { prisma } from "../src/lib/prisma";
import {
    generateManualNoticeBoardCore,
    generateNoticeBoardCore,
    type NoticeBoardActiveGuildContext,
} from "../src/lib/notice-board-core";
import { NoticeBoardDomainError, type GeneratedContract } from "../src/lib/notice-board-validation";

const sampleContracts: GeneratedContract[] = [
    {
        sequence_order: 1,
        title: "Ato I: O Despertar",
        objective: "Concluir o prólogo e derrotar o primeiro guardião.",
        progress_percentage: 33,
    },
    {
        sequence_order: 2,
        title: "Ato II: A Travessia",
        objective: "Atravessar a cidadela em ruínas e abrir o selo antigo.",
        progress_percentage: 66,
    },
    {
        sequence_order: 3,
        title: "Ato III: O Desfecho",
        objective: "Derrotar o chefe final e concluir a história principal.",
        progress_percentage: 100,
    },
];

test.describe("Notice Board — Reserva Atômica, Reset Mensal, Cooldown e Estorno Reais", () => {
    let createdUserIds: string[] = [];
    let createdGuildIds: string[] = [];
    let createdGameIds: string[] = [];

    const createUserWithGuildAndGames = async (params: {
        role?: "MEMBER" | "GUILD_MASTER";
        tokens?: number;
        lastTokenReset?: Date;
        aiCooldownUntil?: Date | null;
        gameCount?: number;
    }) => {
        const suffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
        const user = await prisma.user.create({
            data: {
                email: `nb_rl_${suffix}@e2e.local`,
                username: `nb_rl_${suffix}`,
                role: params.role ?? "MEMBER",
                notice_board_tokens: params.tokens ?? 2,
                last_token_reset: params.lastTokenReset ?? new Date(),
                ai_cooldown_until: params.aiCooldownUntil ?? null,
            },
        });
        createdUserIds.push(user.id);

        const guild = await prisma.guild.create({
            data: {
                name: `Guild RL ${suffix}`,
                slug: `guild-rl-${suffix}`,
                invite_code: `RL${suffix.slice(-6)}`,
                owner_id: user.id,
                members: {
                    create: {
                        user_id: user.id,
                        role: "MEMBER",
                        is_active: true,
                    },
                },
            },
        });
        createdGuildIds.push(guild.id);

        const games = [];
        const count = params.gameCount ?? 1;
        for (let i = 0; i < count; i++) {
            const game = await prisma.game.create({
                data: {
                    title: `RateLimit Real Game ${suffix} #${i + 1}`,
                    quest_type: "MAIN_QUEST",
                    hltb_time: 20,
                    nominated_by_id: user.id,
                },
            });
            createdGameIds.push(game.id);
            games.push(game);

            await prisma.gameProgress.create({
                data: {
                    user_id: user.id,
                    game_id: game.id,
                    status: "ACTIVE",
                    progress_percentage: 0,
                },
            });
        }

        const activeGuild: NoticeBoardActiveGuildContext = {
            id: guild.id,
            myRole: "MEMBER",
            myIsActive: true,
            members: [{ userId: user.id }],
        };

        return { user, guild, games, activeGuild };
    };

    test.afterEach(async () => {
        if (createdGameIds.length > 0) {
            await prisma.campaignContractProgress.deleteMany({
                where: { contract: { game_id: { in: createdGameIds } } },
            });
            await prisma.campaignContract.deleteMany({
                where: { game_id: { in: createdGameIds } },
            });
            await prisma.gameProgress.deleteMany({
                where: { game_id: { in: createdGameIds } },
            });
            await prisma.game.deleteMany({ where: { id: { in: createdGameIds } } });
        }
        if (createdGuildIds.length > 0) {
            await prisma.guildMember.deleteMany({ where: { guild_id: { in: createdGuildIds } } });
            await prisma.guild.deleteMany({ where: { id: { in: createdGuildIds } } });
        }
        if (createdUserIds.length > 0) {
            await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
        }

        createdUserIds = [];
        createdGuildIds = [];
        createdGameIds = [];
    });

    test("Cache global reutiliza contratos existentes sem consumir tokens nem chamar gerador de IA", async () => {
        const { user, games, activeGuild } = await createUserWithGuildAndGames({
            tokens: 2,
            gameCount: 1,
        });
        const game = games[0];

        await prisma.campaignContract.createMany({
            data: sampleContracts.map((c) => ({
                game_id: game.id,
                guild_id: activeGuild.id,
                sequence_order: c.sequence_order,
                title: c.title,
                objective: c.objective,
                daily_atomic_quest: "",
                progress_percentage: c.progress_percentage,
            })),
        });

        let generatorCalls = 0;
        const result = await generateNoticeBoardCore({
            userId: user.id,
            gameId: game.id,
            activeGuild,
            generateContracts: async () => {
                generatorCalls++;
                return sampleContracts;
            },
        });

        expect(result).toEqual({ success: true, cached: true });
        expect(generatorCalls).toBe(0);

        const refreshedUser = await prisma.user.findUnique({
            where: { id: user.id },
            select: { notice_board_tokens: true },
        });
        expect(refreshedUser?.notice_board_tokens).toBe(2);

        const contractsCount = await prisma.campaignContract.count({ where: { game_id: game.id } });
        expect(contractsCount).toBe(3);

        const userProgresses = await prisma.campaignContractProgress.findMany({
            where: { user_id: user.id, contract: { game_id: game.id } },
            include: { contract: { select: { sequence_order: true } } },
            orderBy: { contract: { sequence_order: "asc" } },
        });
        expect(userProgresses.map((p) => p.status)).toEqual(["AVAILABLE", "LOCKED", "LOCKED"]);
    });

    test("Reserva atômica consome até o limite mensal de 2 tokens e mantém Trilha Manual liberada", async () => {
        const { user, games, activeGuild } = await createUserWithGuildAndGames({
            tokens: 2,
            gameCount: 3,
        });

        let generatorCalls = 0;
        const generator = async () => {
            generatorCalls++;
            return sampleContracts;
        };

        const r1 = await generateNoticeBoardCore({
            userId: user.id,
            gameId: games[0].id,
            activeGuild,
            generateContracts: generator,
        });
        expect(r1).toEqual({ success: true });

        const uAfter1 = await prisma.user.findUnique({
            where: { id: user.id },
            select: { notice_board_tokens: true },
        });
        expect(uAfter1?.notice_board_tokens).toBe(1);

        const r2 = await generateNoticeBoardCore({
            userId: user.id,
            gameId: games[1].id,
            activeGuild,
            generateContracts: generator,
        });
        expect(r2).toEqual({ success: true });

        const uAfter2 = await prisma.user.findUnique({
            where: { id: user.id },
            select: { notice_board_tokens: true },
        });
        expect(uAfter2?.notice_board_tokens).toBe(0);

        const r3 = await generateNoticeBoardCore({
            userId: user.id,
            gameId: games[2].id,
            activeGuild,
            generateContracts: generator,
        });
        expect(r3.success).toBe(false);
        if (!r3.success) {
            expect(r3.error).toContain("limite de 2 gerações");
        }
        expect(generatorCalls).toBe(2);

        // Trilha manual continua disponível gratuitamente sem consumir tokens
        const manualRes = await generateManualNoticeBoardCore({
            userId: user.id,
            gameId: games[2].id,
            activeGuild,
        });
        expect(manualRes).toEqual({ success: true });

        const manualCount = await prisma.campaignContract.count({
            where: { game_id: games[2].id },
        });
        expect(manualCount).toBe(4);

        const uAfterManual = await prisma.user.findUnique({
            where: { id: user.id },
            select: { notice_board_tokens: true },
        });
        expect(uAfterManual?.notice_board_tokens).toBe(0);
    });

    test("Reset mensal atômico concede exatamente 2 tokens mesmo sob chamadas concorrentes em jogos distintos", async () => {
        const now = new Date();
        const previousMonth = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15, 12, 0, 0, 0),
        );

        const { user, games, activeGuild } = await createUserWithGuildAndGames({
            tokens: 0,
            lastTokenReset: previousMonth,
            gameCount: 3,
        });

        let generatorCalls = 0;
        const slowGenerator = async () => {
            generatorCalls++;
            await new Promise((resolve) => setTimeout(resolve, 40));
            return sampleContracts;
        };

        const results = await Promise.all(
            games.map((game) =>
                generateNoticeBoardCore({
                    userId: user.id,
                    gameId: game.id,
                    activeGuild,
                    generateContracts: slowGenerator,
                    now,
                }),
            ),
        );

        const successes = results.filter((r) => r.success);
        const failures = results.filter((r) => !r.success);

        expect(successes.length).toBe(2);
        expect(failures.length).toBe(1);
        expect(generatorCalls).toBe(2);
        if (!failures[0].success) {
            expect(failures[0].error).toContain("limite de 2 gerações");
        }

        const refreshed = await prisma.user.findUnique({
            where: { id: user.id },
            select: { notice_board_tokens: true, last_token_reset: true },
        });
        expect(refreshed?.notice_board_tokens).toBe(0);
        expect(refreshed!.last_token_reset.getTime()).toBeGreaterThanOrEqual(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0),
        );
    });

    test("Cooldown de 7 dias bloqueia geração IA para MEMBER, mas libera Trilha Manual e GUILD_MASTER", async () => {
        const cooldownDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        const memberCtx = await createUserWithGuildAndGames({
            role: "MEMBER",
            tokens: 2,
            aiCooldownUntil: cooldownDate,
            gameCount: 1,
        });

        let memberGenCalls = 0;
        const memberRes = await generateNoticeBoardCore({
            userId: memberCtx.user.id,
            gameId: memberCtx.games[0].id,
            activeGuild: memberCtx.activeGuild,
            generateContracts: async () => {
                memberGenCalls++;
                return sampleContracts;
            },
        });

        expect(memberRes.success).toBe(false);
        if (!memberRes.success) {
            expect(memberRes.error.toLowerCase()).toContain("cooldown");
        }
        expect(memberGenCalls).toBe(0);

        const memberAfter = await prisma.user.findUnique({
            where: { id: memberCtx.user.id },
            select: { notice_board_tokens: true },
        });
        expect(memberAfter?.notice_board_tokens).toBe(2);

        const manualRes = await generateManualNoticeBoardCore({
            userId: memberCtx.user.id,
            gameId: memberCtx.games[0].id,
            activeGuild: memberCtx.activeGuild,
        });
        expect(manualRes).toEqual({ success: true });

        // GUILD_MASTER ignora cooldown e limite de tokens
        const gmCtx = await createUserWithGuildAndGames({
            role: "GUILD_MASTER",
            tokens: 0,
            aiCooldownUntil: cooldownDate,
            gameCount: 1,
        });

        const gmRes = await generateNoticeBoardCore({
            userId: gmCtx.user.id,
            gameId: gmCtx.games[0].id,
            activeGuild: gmCtx.activeGuild,
            generateContracts: async () => sampleContracts,
        });
        expect(gmRes).toEqual({ success: true });
    });

    test("Falha/timeout da IA estorna automaticamente o token reservado e não persiste contratos", async () => {
        const { user, games, activeGuild } = await createUserWithGuildAndGames({
            tokens: 2,
            gameCount: 1,
        });
        const game = games[0];

        const res = await generateNoticeBoardCore({
            userId: user.id,
            gameId: game.id,
            activeGuild,
            generateContracts: async () => {
                throw new NoticeBoardDomainError(
                    "A geração de contratos por IA excedeu o tempo limite. Tente novamente ou use a Trilha Manual.",
                );
            },
        });

        expect(res.success).toBe(false);
        if (!res.success) {
            expect(res.error).toContain("tempo limite");
        }

        const refreshed = await prisma.user.findUnique({
            where: { id: user.id },
            select: { notice_board_tokens: true },
        });
        expect(refreshed?.notice_board_tokens).toBe(2);

        const persistedCount = await prisma.campaignContract.count({
            where: { game_id: game.id },
        });
        expect(persistedCount).toBe(0);
    });

    test("Duas chamadas concorrentes para o mesmo gameId executam a IA apenas 1 vez e consomem 1 token", async () => {
        const { user, games, activeGuild } = await createUserWithGuildAndGames({
            tokens: 2,
            gameCount: 1,
        });
        const game = games[0];

        let generatorCalls = 0;
        const slowGenerator = async () => {
            generatorCalls++;
            await new Promise((resolve) => setTimeout(resolve, 60));
            return sampleContracts;
        };

        const [resA, resB] = await Promise.all([
            generateNoticeBoardCore({
                userId: user.id,
                gameId: game.id,
                activeGuild,
                generateContracts: slowGenerator,
            }),
            generateNoticeBoardCore({
                userId: user.id,
                gameId: game.id,
                activeGuild,
                generateContracts: slowGenerator,
            }),
        ]);

        expect(resA.success).toBe(true);
        expect(resB.success).toBe(true);
        expect(generatorCalls).toBe(1);

        const cachedFlags = [
            resA.success ? Boolean(resA.cached) : false,
            resB.success ? Boolean(resB.cached) : false,
        ];
        expect(cachedFlags.filter(Boolean).length).toBe(1);

        const refreshed = await prisma.user.findUnique({
            where: { id: user.id },
            select: { notice_board_tokens: true },
        });
        expect(refreshed?.notice_board_tokens).toBe(1);

        const persistedCount = await prisma.campaignContract.count({
            where: { game_id: game.id },
        });
        expect(persistedCount).toBe(3);
    });
});
