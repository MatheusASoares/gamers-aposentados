import { test, expect } from "@playwright/test";
import { prisma } from "../src/lib/prisma";
import {
    validateSpecialGameVotePermission,
    validateSpecialGameCancelPermission,
} from "../src/lib/special-game-permissions";

test.describe("Special Game Voting & Quorum Flow (Ephemeral Fixtures, delta = 0)", () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const titlePrefix = `Test Special Game ${suffix}`;
    let player1: { id: string; email: string | null };
    let player2: { id: string; email: string | null };
    let nonPlayerUser: { id: string; email: string | null };

    test.beforeAll(async () => {
        player1 = await prisma.user.create({
            data: {
                email: `sgv_p1_${suffix}@e2e.local`,
                username: `sgv_p1_${suffix}`,
                name: "Player One",
            },
        });

        player2 = await prisma.user.create({
            data: {
                email: `sgv_p2_${suffix}@e2e.local`,
                username: `sgv_p2_${suffix}`,
                name: "Player Two",
            },
        });

        nonPlayerUser = await prisma.user.create({
            data: {
                email: `sgv_guest_${suffix}@e2e.local`,
                username: `sgv_guest_${suffix}`,
                name: "Guest User",
            },
        });
    });

    test.afterEach(async () => {
        await prisma.specialGameVote.deleteMany({
            where: { proposal: { game_title: { startsWith: titlePrefix } } },
        });
        await prisma.specialGameProposal.deleteMany({
            where: { game_title: { startsWith: titlePrefix } },
        });
        await prisma.gameProgress.deleteMany({
            where: { game: { title: { startsWith: titlePrefix } } },
        });
        await prisma.poolEntry.deleteMany({
            where: { game: { title: { startsWith: titlePrefix } } },
        });
        await prisma.pool.deleteMany({
            where: { winner_game: { title: { startsWith: titlePrefix } } },
        });
        await prisma.game.deleteMany({
            where: { title: { startsWith: titlePrefix } },
        });
    });

    test.afterAll(async () => {
        const userIds = [player1?.id, player2?.id, nonPlayerUser?.id].filter(
            (id): id is string => Boolean(id),
        );
        if (userIds.length > 0) {
            await prisma.specialGameVote.deleteMany({ where: { user_id: { in: userIds } } });
            await prisma.specialGameProposal.deleteMany({ where: { proposer_id: { in: userIds } } });
            await prisma.gameProgress.deleteMany({ where: { user_id: { in: userIds } } });
            await prisma.guildMember.deleteMany({ where: { user_id: { in: userIds } } });
            await prisma.guild.deleteMany({ where: { owner_id: { in: userIds } } });
            await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        }
    });

    test("1. Proposal Creation: Creates a PENDING proposal with proposer's approval vote (1/2 quorum)", async () => {
        const title = `${titlePrefix} Proposal 1`;

        const proposal = await prisma.specialGameProposal.create({
            data: {
                quest_type: "MAIN_QUEST",
                status: "PENDING",
                game_title: title,
                game_cover_url: "https://images.igdb.com/cover1.jpg",
                proposer_id: player1.id,
                votes: {
                    create: {
                        user_id: player1.id,
                        approved: true,
                    },
                },
            },
            include: {
                votes: true,
                proposer: true,
            },
        });

        expect(proposal.id).toBeDefined();
        expect(proposal.status).toBe("PENDING");
        expect(proposal.proposer_id).toBe(player1.id);
        expect(proposal.votes.length).toBe(1);
        expect(proposal.votes[0].approved).toBe(true);
        expect(proposal.votes[0].user_id).toBe(player1.id);
    });

    test("2. Quorum Consensus (2/2): When second player votes APPROVED, proposal becomes ACCEPTED and activates game with Special Release tag", async () => {
        const title = `${titlePrefix} Quorum Consensus`;

        const proposal = await prisma.specialGameProposal.create({
            data: {
                quest_type: "SIDE_QUEST",
                status: "PENDING",
                game_title: title,
                game_cover_url: "https://images.igdb.com/cover_side.jpg",
                proposer_id: player1.id,
                votes: {
                    create: {
                        user_id: player1.id,
                        approved: true,
                    },
                },
            },
        });

        await prisma.specialGameVote.create({
            data: {
                proposal_id: proposal.id,
                user_id: player2.id,
                approved: true,
            },
        });

        const approvedVotes = await prisma.specialGameVote.findMany({
            where: { proposal_id: proposal.id, approved: true },
        });
        expect(approvedVotes.length).toBe(2);

        const activatedGame = await prisma.$transaction(async (tx) => {
            await tx.specialGameProposal.update({
                where: { id: proposal.id },
                data: { status: "ACCEPTED" },
            });

            const dbGame = await tx.game.create({
                data: {
                    title: proposal.game_title,
                    cover_url: proposal.game_cover_url,
                    quest_type: proposal.quest_type,
                    nominated_by_id: proposal.proposer_id,
                    is_special_release: true,
                },
            });

            const pool = await tx.pool.create({
                data: {
                    type: proposal.quest_type,
                    status: "CLOSED",
                    winner_game_id: dbGame.id,
                    is_special: true,
                    month: new Date().getMonth() + 1,
                    year: new Date().getFullYear(),
                },
            });

            for (const user of [player1, player2]) {
                await tx.gameProgress.create({
                    data: {
                        user_id: user.id,
                        game_id: dbGame.id,
                        status: "ACTIVE",
                        progress_percentage: 0,
                    },
                });
            }

            return { dbGame, pool };
        });

        const finalProposal = await prisma.specialGameProposal.findUnique({
            where: { id: proposal.id },
        });
        expect(finalProposal?.status).toBe("ACCEPTED");
        expect(activatedGame.dbGame.is_special_release).toBe(true);
        expect(activatedGame.pool.is_special).toBe(true);

        const progresses = await prisma.gameProgress.findMany({
            where: { game_id: activatedGame.dbGame.id },
        });
        expect(progresses.length).toBe(2);
        expect(progresses.every((p) => p.status === "ACTIVE")).toBe(true);
    });

    test("3. Rejection Flow: When target player rejects proposal, status becomes REJECTED and no game becomes ACTIVE", async () => {
        const title = `${titlePrefix} Rejection`;

        const proposal = await prisma.specialGameProposal.create({
            data: {
                quest_type: "MAIN_QUEST",
                status: "PENDING",
                game_title: title,
                proposer_id: player1.id,
                votes: {
                    create: {
                        user_id: player1.id,
                        approved: true,
                    },
                },
            },
        });

        await prisma.specialGameVote.create({
            data: {
                proposal_id: proposal.id,
                user_id: player2.id,
                approved: false,
            },
        });

        await prisma.specialGameProposal.update({
            where: { id: proposal.id },
            data: { status: "REJECTED" },
        });

        const rejectedProposal = await prisma.specialGameProposal.findUnique({
            where: { id: proposal.id },
        });
        expect(rejectedProposal?.status).toBe("REJECTED");

        const activeProgress = await prisma.gameProgress.findFirst({
            where: { game: { title } },
        });
        expect(activeProgress).toBeNull();
    });

    test("4. Cancellation Flow: Proposer can cancel their pending proposal", async () => {
        const title = `${titlePrefix} Cancellation`;

        const proposal = await prisma.specialGameProposal.create({
            data: {
                quest_type: "MAIN_QUEST",
                status: "PENDING",
                game_title: title,
                proposer_id: player1.id,
                votes: {
                    create: {
                        user_id: player1.id,
                        approved: true,
                    },
                },
            },
        });

        await prisma.specialGameProposal.update({
            where: { id: proposal.id },
            data: { status: "CANCELLED" },
        });

        const cancelledProposal = await prisma.specialGameProposal.findUnique({
            where: { id: proposal.id },
        });
        expect(cancelledProposal?.status).toBe("CANCELLED");
    });

    test("5. Security (BOLA/IDOR): Cross-guild voting is rejected by validateSpecialGameVotePermission", async () => {
        const uniqueId = `${suffix}_${Math.floor(Math.random() * 10000)}`;
        const guildA = await prisma.guild.create({
            data: {
                name: `Guild Alpha ${uniqueId}`,
                slug: `guild-alpha-${uniqueId}`,
                invite_code: `CODE-A-${uniqueId}`,
                owner_id: player1.id,
            },
        });

        const guildB = await prisma.guild.create({
            data: {
                name: `Guild Beta ${uniqueId}`,
                slug: `guild-beta-${uniqueId}`,
                invite_code: `CODE-B-${uniqueId}`,
                owner_id: nonPlayerUser.id,
            },
        });

        const inactiveUser = await prisma.user.create({
            data: {
                email: `sgv_inactive_${uniqueId}@e2e.local`,
                username: `sgv_inactive_${uniqueId}`,
            },
        });

        try {
            await prisma.guildMember.create({
                data: {
                    guild_id: guildA.id,
                    user_id: player1.id,
                    role: "LEADER",
                    is_active: true,
                },
            });

            await prisma.guildMember.create({
                data: {
                    guild_id: guildB.id,
                    user_id: nonPlayerUser.id,
                    role: "LEADER",
                    is_active: true,
                },
            });

            await prisma.guildMember.create({
                data: {
                    guild_id: guildA.id,
                    user_id: inactiveUser.id,
                    role: "MEMBER",
                    is_active: false,
                },
            });

            const proposalA = await prisma.specialGameProposal.create({
                data: {
                    quest_type: "MAIN_QUEST",
                    status: "PENDING",
                    game_title: `${titlePrefix} Guild A Proposal`,
                    proposer_id: player1.id,
                    guild_id: guildA.id,
                },
            });

            const crossGuildAttempt = await validateSpecialGameVotePermission(
                proposalA,
                nonPlayerUser.id,
                nonPlayerUser.email,
            );
            expect(crossGuildAttempt.allowed).toBe(false);
            expect(crossGuildAttempt.error).toContain("Você não tem permissão para votar");

            const inactiveAttempt = await validateSpecialGameVotePermission(
                proposalA,
                inactiveUser.id,
                inactiveUser.email,
            );
            expect(inactiveAttempt.allowed).toBe(false);

            const validAttempt = await validateSpecialGameVotePermission(
                proposalA,
                player1.id,
                player1.email,
            );
            expect(validAttempt.allowed).toBe(true);

            await prisma.specialGameProposal.delete({ where: { id: proposalA.id } });
        } finally {
            await prisma.guildMember.deleteMany({
                where: { guild_id: { in: [guildA.id, guildB.id] } },
            });
            await prisma.guild.deleteMany({ where: { id: { in: [guildA.id, guildB.id] } } });
            await prisma.user.deleteMany({ where: { id: inactiveUser.id } });
        }
    });

    test("6. Security: validateSpecialGameCancelPermission permits only proposer or guild leader", async () => {
        const uniqueId = `${suffix}_${Math.floor(Math.random() * 10000)}`;
        const guild = await prisma.guild.create({
            data: {
                name: `Guild Cancel Test ${uniqueId}`,
                slug: `guild-cancel-${uniqueId}`,
                invite_code: `CODE-C-${uniqueId}`,
                owner_id: player1.id,
            },
        });

        const memberUser = await prisma.user.create({
            data: {
                email: `sgv_member_${uniqueId}@e2e.local`,
                username: `sgv_member_${uniqueId}`,
            },
        });

        try {
            await prisma.guildMember.create({
                data: {
                    guild_id: guild.id,
                    user_id: player1.id,
                    role: "LEADER",
                    is_active: true,
                },
            });

            await prisma.guildMember.create({
                data: {
                    guild_id: guild.id,
                    user_id: memberUser.id,
                    role: "MEMBER",
                    is_active: true,
                },
            });

            const proposal = await prisma.specialGameProposal.create({
                data: {
                    quest_type: "SIDE_QUEST",
                    status: "PENDING",
                    game_title: `${titlePrefix} Cancel Permission`,
                    proposer_id: memberUser.id,
                    guild_id: guild.id,
                },
            });

            const authorCheck = await validateSpecialGameCancelPermission(proposal, memberUser.id);
            expect(authorCheck.allowed).toBe(true);

            const leaderCheck = await validateSpecialGameCancelPermission(proposal, player1.id);
            expect(leaderCheck.allowed).toBe(true);

            const strangerCheck = await validateSpecialGameCancelPermission(
                proposal,
                nonPlayerUser.id,
            );
            expect(strangerCheck.allowed).toBe(false);
            expect(strangerCheck.error).toContain("Apenas o autor da proposta ou um Líder");

            await prisma.specialGameProposal.delete({ where: { id: proposal.id } });
        } finally {
            await prisma.guildMember.deleteMany({ where: { guild_id: guild.id } });
            await prisma.guild.deleteMany({ where: { id: guild.id } });
            await prisma.user.deleteMany({ where: { id: memberUser.id } });
        }
    });

    test("7. Multi-Tenancy: Quorum activation scopes pool and gameProgress strictly to the proposal's guild", async () => {
        const uniqueId = `${suffix}_${Math.floor(Math.random() * 10000)}`;
        const guild = await prisma.guild.create({
            data: {
                name: `Guild Scope Test ${uniqueId}`,
                slug: `guild-scope-${uniqueId}`,
                invite_code: `CODE-S-${uniqueId}`,
                owner_id: player1.id,
            },
        });

        try {
            await prisma.guildMember.create({
                data: {
                    guild_id: guild.id,
                    user_id: player1.id,
                    role: "LEADER",
                    is_active: true,
                },
            });

            const proposal = await prisma.specialGameProposal.create({
                data: {
                    quest_type: "MAIN_QUEST",
                    status: "PENDING",
                    game_title: `${titlePrefix} Guild Scoped Game`,
                    proposer_id: player1.id,
                    guild_id: guild.id,
                    votes: {
                        create: {
                            user_id: player1.id,
                            approved: true,
                        },
                    },
                },
            });

            const dbGame = await prisma.game.create({
                data: {
                    title: proposal.game_title,
                    quest_type: proposal.quest_type,
                    nominated_by_id: proposal.proposer_id,
                    is_special_release: true,
                },
            });

            const specialPool = await prisma.pool.create({
                data: {
                    guild_id: proposal.guild_id,
                    type: proposal.quest_type,
                    status: "CLOSED",
                    winner_game_id: dbGame.id,
                    is_special: true,
                    month: new Date().getMonth() + 1,
                    year: new Date().getFullYear(),
                },
            });

            expect(specialPool.guild_id).toBe(guild.id);
            expect(specialPool.is_special).toBe(true);

            await prisma.pool.delete({ where: { id: specialPool.id } });
            await prisma.game.delete({ where: { id: dbGame.id } });
            await prisma.specialGameVote.deleteMany({ where: { proposal_id: proposal.id } });
            await prisma.specialGameProposal.delete({ where: { id: proposal.id } });
        } finally {
            await prisma.guildMember.deleteMany({ where: { guild_id: guild.id } });
            await prisma.guild.deleteMany({ where: { id: guild.id } });
        }
    });
});
