import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";

test.describe("Item 1.3 — Race Conditions (Verificação Estrutural Unitária)", () => {
    const readSrc = (rel: string) =>
        fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

    test("saveSelections aplica SELECT ... FOR UPDATE na guilda antes de criar pote OPEN", () => {
        const src = readSrc("src/app/lib/pool-actions.ts");
        const lockIdx = src.indexOf("SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE");
        const findPoolIdx = src.indexOf("let pool = await tx.pool.findFirst");
        expect(lockIdx).toBeGreaterThan(-1);
        expect(findPoolIdx).toBeGreaterThan(lockIdx);
    });

    test("proposeSpecialGame e voteSpecialGameProposal aplicam locks FOR UPDATE dentro de $transaction", () => {
        const src = readSrc("src/app/lib/special-game-actions.ts");
        expect(src).toContain("SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE");
        const proposalLockMatches = src.match(
            /SELECT id FROM special_game_proposals WHERE id = \$\{proposal\.id\} FOR UPDATE/g,
        );
        // Deve aparecer tanto no ramo de rejeição quanto no ramo de aprovação
        expect(proposalLockMatches?.length).toBe(2);
    });

    test("generateNoticeBoardAction reserva token atomicamente ANTES da IA e estorna no catch/P2002", () => {
        const src = readSrc("src/app/lib/notice-board-actions.ts");
        const reserveIdx = src.indexOf("notice_board_tokens: { gt: 0 }");
        const aiCallIdx = src.indexOf("await generateContractsForGame(");
        const refundIdx = src.indexOf("notice_board_tokens: { increment: 1 }");
        const p2002Idx = src.indexOf('err.code === "P2002"');

        expect(reserveIdx).toBeGreaterThan(-1);
        expect(aiCallIdx).toBeGreaterThan(reserveIdx);
        expect(refundIdx).toBeGreaterThan(aiCallIdx);
        expect(p2002Idx).toBeGreaterThan(refundIdx);
    });
});

test.describe("Item 1.3 — Concorrência Real em PostgreSQL (Integração DB)", () => {
    let userId = "";
    let guildId = "";
    let proposalId = "";

    test.beforeEach(async () => {
        const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const user = await prisma.user.create({
            data: {
                email: `race_${suffix}@testdomain.com`,
                username: `race_${suffix}`,
                notice_board_tokens: 1,
            },
        });
        userId = user.id;

        const guild = await prisma.guild.create({
            data: {
                name: `Race Guild ${suffix}`,
                slug: `race-guild-${suffix}`,
                invite_code: `RC${suffix.slice(-6)}`,
                owner_id: userId,
                members: {
                    create: { user_id: userId, role: "LEADER", is_active: true },
                },
            },
        });
        guildId = guild.id;

        const proposal = await prisma.specialGameProposal.create({
            data: {
                guild_id: guildId,
                quest_type: "MAIN_QUEST",
                status: "PENDING",
                game_title: `Race Game ${suffix}`,
                proposer_id: userId,
            },
        });
        proposalId = proposal.id;
    });

    test.afterEach(async () => {
        if (proposalId) {
            await prisma.specialGameVote.deleteMany({ where: { proposal_id: proposalId } });
            await prisma.specialGameProposal.deleteMany({ where: { id: proposalId } });
        }
        if (guildId) {
            await prisma.pool.deleteMany({ where: { guild_id: guildId } });
            await prisma.guildMember.deleteMany({ where: { guild_id: guildId } });
            await prisma.guild.deleteMany({ where: { id: guildId } });
        }
        if (userId) {
            await prisma.user.deleteMany({ where: { id: userId } });
        }
        proposalId = "";
        guildId = "";
        userId = "";
    });

    test("5 reservas atômicas paralelas de token com saldo 1 permitem exatamente 1 sucesso e saldo final 0", async () => {
        const now = new Date();
        const attempts = await Promise.all(
            Array.from({ length: 5 }, () =>
                prisma.user.updateMany({
                    where: {
                        id: userId,
                        notice_board_tokens: { gt: 0 },
                        OR: [{ ai_cooldown_until: null }, { ai_cooldown_until: { lte: now } }],
                    },
                    data: { notice_board_tokens: { decrement: 1 } },
                }),
            ),
        );

        const totalReserved = attempts.reduce((sum, r) => sum + r.count, 0);
        expect(totalReserved).toBe(1);

        const dbUser = await prisma.user.findUnique({ where: { id: userId } });
        expect(dbUser?.notice_board_tokens).toBe(0);
    });

    test("2 criações concorrentes de pote OPEN com lock FOR UPDATE na guilda criam apenas 1 pote", async () => {
        const findOrCreateOpenPool = () =>
            prisma.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;
                let pool = await tx.pool.findFirst({
                    where: { guild_id: guildId, type: "MAIN_QUEST", status: "OPEN" },
                });
                if (!pool) {
                    pool = await tx.pool.create({
                        data: {
                            guild_id: guildId,
                            type: "MAIN_QUEST",
                            status: "OPEN",
                            month: 12,
                            year: 2026,
                        },
                    });
                }
                return pool.id;
            });

        const [idA, idB] = await Promise.all([findOrCreateOpenPool(), findOrCreateOpenPool()]);
        expect(idA).toBe(idB);

        const openCount = await prisma.pool.count({
            where: { guild_id: guildId, type: "MAIN_QUEST", status: "OPEN" },
        });
        expect(openCount).toBe(1);
    });

    test("2 transições concorrentes com FOR UPDATE na proposta permitem apenas 1 aceitação", async () => {
        const tryAccept = () =>
            prisma.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT id FROM special_game_proposals WHERE id = ${proposalId} FOR UPDATE`;
                const locked = await tx.specialGameProposal.findUnique({
                    where: { id: proposalId },
                    select: { status: true },
                });
                if (!locked || locked.status !== "PENDING") return false;
                await tx.specialGameProposal.update({
                    where: { id: proposalId },
                    data: { status: "ACCEPTED" },
                });
                return true;
            });

        const results = await Promise.all([tryAccept(), tryAccept()]);
        expect(results.filter(Boolean).length).toBe(1);
    });
});
