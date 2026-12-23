import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { InMemoryRateLimiter } from "../src/lib/rate-limiter";
import {
    executeJoinGuildByInviteCode,
    generateSlugSuffix,
} from "../src/lib/guild-security";
import {
    validateKickMemberGovernance,
    validatePromoteMemberGovernance,
    validateToggleActiveGovernance,
} from "../src/lib/guild-governance";
import {
    buildGuildBaseSlug,
    executeUpdateGuildSettingsWithRetry,
    formatInviteCodeConflictError,
    getPrismaUniqueTargets,
    GUILD_MEMBER_NOT_FOUND_ERROR,
    GUILD_NOT_FOUND_ERROR,
    GUILD_SLUG_CONFLICT_ERROR,
    isPrismaErrorCode,
    isPrismaUniqueTargetMatch,
} from "../src/lib/guild-concurrency";

function createBarrier(count: number) {
    let arrived = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
        release = resolve;
    });

    return async () => {
        arrived += 1;
        if (arrived >= count) {
            release();
        }
        await gate;
    };
}

test.describe("A3 — Race conditions (P2002/P2025/TOCTOU) em guild-actions", () => {
    test("helpers puros classificam erros Prisma P2002/P2025 e normalizam baseSlug", () => {
        expect(isPrismaErrorCode({ code: "P2002" }, "P2002")).toBe(true);
        expect(isPrismaErrorCode({ code: "P2025" }, "P2002")).toBe(false);
        expect(isPrismaErrorCode(null, "P2002")).toBe(false);
        expect(isPrismaErrorCode(new Error("boom"), "P2002")).toBe(false);

        expect(getPrismaUniqueTargets({ code: "P2002", meta: { target: ["slug"] } })).toEqual([
            "slug",
        ]);
        expect(
            getPrismaUniqueTargets({ code: "P2002", meta: { target: "guilds_invite_code_key" } })
        ).toEqual(["guilds_invite_code_key"]);
        expect(getPrismaUniqueTargets({ code: "P2002" })).toEqual([]);

        expect(
            isPrismaUniqueTargetMatch({ code: "P2002", meta: { target: ["slug"] } }, "slug")
        ).toBe(true);
        expect(
            isPrismaUniqueTargetMatch({ code: "P2002", meta: { target: "guilds_slug_key" } }, "slug")
        ).toBe(true);
        expect(
            isPrismaUniqueTargetMatch(
                { code: "P2002", meta: { target: ["invite_code"] } },
                "invite_code"
            )
        ).toBe(true);
        expect(
            isPrismaUniqueTargetMatch(
                { code: "P2002", meta: { target: ["invite_code"] } },
                "slug"
            )
        ).toBe(false);
        expect(
            isPrismaUniqueTargetMatch(
                { code: "P2002", meta: { target: ["guild_id", "user_id"] } },
                "guild_id_user_id"
            )
        ).toBe(true);

        expect(buildGuildBaseSlug("Ação & Aventura!")).toBe("acao-aventura");
        expect(buildGuildBaseSlug("   !!!   ")).toBe("guild");
        expect(buildGuildBaseSlug("")).toBe("guild");
    });

    test("executeJoinGuildByInviteCode trata P2002 como alreadyMember e P2003 como guilda inexistente", async () => {
        const limiter = new InMemoryRateLimiter();
        const cookiesSet: string[] = [];
        let revalidated = 0;
        const loggedErrors: unknown[] = [];

        const p2002Result = await executeJoinGuildByInviteCode("CODE-DUP", {
            getSession: async () => ({ user: { id: "user-dup" } }),
            getClientIp: async () => "192.0.2.10",
            rateLimiter: limiter,
            findGuildByInviteCode: async () => ({
                id: "guild-dup",
                name: "Guilda Dupla",
                members: [],
            }),
            createMembership: async () => {
                throw { code: "P2002", meta: { target: ["guild_id", "user_id"] } };
            },
            setCookie: async (guildId) => {
                cookiesSet.push(guildId);
            },
            revalidatePaths: () => {
                revalidated += 1;
            },
            logError: (err) => {
                loggedErrors.push(err);
            },
        });

        expect(p2002Result).toEqual({
            success: true,
            alreadyMember: true,
            guildId: "guild-dup",
            guildName: "Guilda Dupla",
        });
        expect(cookiesSet).toEqual(["guild-dup"]);
        expect(revalidated).toBe(1);
        expect(loggedErrors).toHaveLength(0);

        const p2003Result = await executeJoinGuildByInviteCode("CODE-GONE", {
            getSession: async () => ({ user: { id: "user-gone" } }),
            getClientIp: async () => "192.0.2.11",
            rateLimiter: limiter,
            findGuildByInviteCode: async () => ({
                id: "guild-gone",
                name: "Guilda Apagada",
                members: [],
            }),
            createMembership: async () => {
                throw { code: "P2003" };
            },
            setCookie: async () => undefined,
            logError: (err) => {
                loggedErrors.push(err);
            },
        });

        expect(p2003Result).toEqual({
            success: false,
            error: "Guilda não encontrada com este código de convite.",
        });
        expect(loggedErrors).toHaveLength(0);

        const genericResult = await executeJoinGuildByInviteCode("CODE-ERR", {
            getSession: async () => ({ user: { id: "user-err" } }),
            getClientIp: async () => "192.0.2.12",
            rateLimiter: limiter,
            findGuildByInviteCode: async () => ({
                id: "guild-err",
                name: "Guilda Erro",
                members: [],
            }),
            createMembership: async () => {
                throw new Error("DB down");
            },
            setCookie: async () => undefined,
            logError: (err) => {
                loggedErrors.push(err);
            },
        });

        expect(genericResult).toEqual({
            success: false,
            error: "Erro ao entrar na guilda. Tente novamente.",
        });
        expect(loggedErrors).toHaveLength(1);
    });

    test("executeUpdateGuildSettingsWithRetry faz retry em P2002 de slug e falha rápido em invite_code/P2025", async () => {
        // 1. Retry em slug (target array e string)
        const seenSlugs: Array<string | undefined> = [];
        let suffixIdx = 0;
        const suffixes = ["aaa111", "bbb222"];

        const slugRecovered = await executeUpdateGuildSettingsWithRetry({
            baseSlug: "nova-guilda",
            generateSuffix: () => suffixes[suffixIdx++],
            runAttempt: async (_attempt, candidateSlug) => {
                seenSlugs.push(candidateSlug);
                if (seenSlugs.length === 1) {
                    throw { code: "P2002", meta: { target: ["slug"] } };
                }
                if (seenSlugs.length === 2) {
                    throw { code: "P2002", meta: { target: "guilds_slug_key" } };
                }
                return { status: "ok" };
            },
        });
        expect(slugRecovered).toEqual({ success: true });
        expect(seenSlugs).toEqual(["nova-guilda", "nova-guilda-aaa111", "nova-guilda-bbb222"]);

        // 2. Esgotamento de tentativas de slug
        let exhaustCalls = 0;
        const exhausted = await executeUpdateGuildSettingsWithRetry({
            baseSlug: "colisao",
            maxAttempts: 3,
            generateSuffix: () => `s${exhaustCalls}`,
            runAttempt: async () => {
                exhaustCalls += 1;
                throw { code: "P2002", meta: { target: ["slug"] } };
            },
        });
        expect(exhausted).toEqual({ success: false, error: GUILD_SLUG_CONFLICT_ERROR });
        expect(exhaustCalls).toBe(3);

        // 3. Conflito em invite_code retorna imediatamente sem retry
        let inviteAttempts = 0;
        const inviteConflict = await executeUpdateGuildSettingsWithRetry({
            baseSlug: "outra",
            inviteCode: "DUP-CODE",
            runAttempt: async () => {
                inviteAttempts += 1;
                throw { code: "P2002", meta: { target: ["invite_code"] } };
            },
        });
        expect(inviteConflict).toEqual({
            success: false,
            error: formatInviteCodeConflictError("DUP-CODE"),
        });
        expect(inviteAttempts).toBe(1);

        // 4. Desambiguação quando meta.target vem vazio usando isInviteCodeTaken
        let fallbackCalls = 0;
        const fallbackInviteConflict = await executeUpdateGuildSettingsWithRetry({
            baseSlug: "outra",
            inviteCode: "BUSY-99",
            runAttempt: async () => {
                fallbackCalls += 1;
                throw { code: "P2002" };
            },
            isInviteCodeTaken: async (code) => code === "BUSY-99",
        });
        expect(fallbackInviteConflict).toEqual({
            success: false,
            error: formatInviteCodeConflictError("BUSY-99"),
        });
        expect(fallbackCalls).toBe(1);

        // 5. P2025 retorna erro amigável de guilda não encontrada
        const notFound = await executeUpdateGuildSettingsWithRetry({
            baseSlug: "x",
            runAttempt: async () => {
                throw { code: "P2025" };
            },
        });
        expect(notFound).toEqual({ success: false, error: GUILD_NOT_FOUND_ERROR });
    });

    test("verificação estrutural de guild-actions.ts confirma transações, FOR UPDATE e P2025", () => {
        const src = fs.readFileSync(
            path.join(process.cwd(), "src/app/lib/guild-actions.ts"),
            "utf-8"
        );

        const toggleBlock = src.slice(
            src.indexOf("export async function toggleMemberActiveStatus"),
            src.indexOf("export async function updateGuildSettings")
        );
        expect(toggleBlock).toContain("prisma.$transaction");
        expect(toggleBlock).toContain("SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE");
        expect(toggleBlock).toContain('isPrismaErrorCode(error, "P2025")');
        expect(toggleBlock).toContain("GUILD_MEMBER_NOT_FOUND_ERROR");

        const updateBlock = src.slice(
            src.indexOf("export async function updateGuildSettings"),
            src.indexOf("export async function promoteMember")
        );
        expect(updateBlock).toContain("executeUpdateGuildSettingsWithRetry");
        expect(updateBlock).toContain("prisma.$transaction");
        expect(updateBlock).toContain("SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE");
        expect(updateBlock).toContain("generateSlugSuffix");
        expect(updateBlock).toContain("buildGuildBaseSlug");
        expect(updateBlock).not.toContain("Math.random");

        const promoteBlock = src.slice(
            src.indexOf("export async function promoteMember"),
            src.indexOf("export async function kickMember")
        );
        expect(promoteBlock).toContain("prisma.$transaction");
        expect(promoteBlock).toContain("SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE");
        expect(promoteBlock).toContain("guild.owner_id === targetUserId");
        expect(promoteBlock).toContain('isPrismaErrorCode(error, "P2025")');
        expect(promoteBlock).toContain("GUILD_MEMBER_NOT_FOUND_ERROR");

        const kickBlock = src.slice(
            src.indexOf("export async function kickMember"),
            src.indexOf("export async function leaveGuild")
        );
        expect(kickBlock).toContain("prisma.$transaction");
        expect(kickBlock).toContain("SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE");
        expect(kickBlock).toContain('isPrismaErrorCode(error, "P2025")');
        expect(kickBlock).toContain("GUILD_MEMBER_NOT_FOUND_ERROR");
    });

    test("integração PostgreSQL: aceite simultâneo de convite não falha com P2002", async () => {
        const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const createdUserIds: string[] = [];
        let guildId: string | null = null;

        try {
            const [owner, joiner] = await Promise.all([
                prisma.user.create({
                    data: { name: "Owner A3", email: `a3_owner_${stamp}@test.com` },
                    select: { id: true },
                }),
                prisma.user.create({
                    data: { name: "Joiner A3", email: `a3_joiner_${stamp}@test.com` },
                    select: { id: true },
                }),
            ]);
            createdUserIds.push(owner.id, joiner.id);

            const inviteCode = `A3JOIN-${stamp}`;
            const guild = await prisma.guild.create({
                data: {
                    name: `Guilda A3 Join ${stamp}`,
                    slug: `guilda-a3-join-${stamp}`,
                    invite_code: inviteCode,
                    owner_id: owner.id,
                    members: {
                        create: [{ user_id: owner.id, role: "LEADER", is_active: true }],
                    },
                },
                select: { id: true },
            });
            guildId = guild.id;

            const barrier = createBarrier(2);
            const limiter = new InMemoryRateLimiter();
            const loggedErrors: unknown[] = [];

            const invokeJoin = () =>
                executeJoinGuildByInviteCode(inviteCode, {
                    getSession: async () => ({ user: { id: joiner.id } }),
                    getClientIp: async () => "198.51.100.50",
                    rateLimiter: limiter,
                    findGuildByInviteCode: async (cleanCode) => {
                        const row = await prisma.guild.findUnique({
                            where: { invite_code: cleanCode },
                            select: {
                                id: true,
                                name: true,
                                members: { select: { user_id: true } },
                            },
                        });
                        // Forces both concurrent calls to pass pre-check before create()
                        await barrier();
                        return row;
                    },
                    createMembership: async (gId, uId) => {
                        await prisma.guildMember.create({
                            data: {
                                guild_id: gId,
                                user_id: uId,
                                role: "MEMBER",
                                is_active: true,
                            },
                        });
                    },
                    setCookie: async () => undefined,
                    logError: (err) => {
                        loggedErrors.push(err);
                    },
                });

            const [res1, res2] = await Promise.all([invokeJoin(), invokeJoin()]);
            expect(res1.success).toBe(true);
            expect(res2.success).toBe(true);
            expect(loggedErrors).toHaveLength(0);

            const alreadyCount = [res1, res2].filter(
                (r) => r.success && r.alreadyMember === true
            ).length;
            expect(alreadyCount).toBe(1);

            const memberRows = await prisma.guildMember.findMany({
                where: { guild_id: guild.id, user_id: joiner.id },
            });
            expect(memberRows).toHaveLength(1);
        } finally {
            if (guildId) {
                await prisma.guild.deleteMany({ where: { id: guildId } });
            }
            if (createdUserIds.length > 0) {
                await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
            }
        }
    });

    test("integração PostgreSQL: FOR UPDATE preserva >= 1 ativo e evita P2025 cru em kick/promote", async () => {
        const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const createdUserIds: string[] = [];
        let guildId: string | null = null;

        try {
            const [owner, memberA, memberB] = await Promise.all([
                prisma.user.create({
                    data: { name: "Owner Lock", email: `a3_lock_o_${stamp}@test.com` },
                    select: { id: true },
                }),
                prisma.user.create({
                    data: { name: "Member A", email: `a3_lock_a_${stamp}@test.com` },
                    select: { id: true },
                }),
                prisma.user.create({
                    data: { name: "Member B", email: `a3_lock_b_${stamp}@test.com` },
                    select: { id: true },
                }),
            ]);
            createdUserIds.push(owner.id, memberA.id, memberB.id);

            const guild = await prisma.guild.create({
                data: {
                    name: `Guilda A3 Lock ${stamp}`,
                    slug: `guilda-a3-lock-${stamp}`,
                    invite_code: `A3LOCK-${stamp}`,
                    owner_id: owner.id,
                    members: {
                        create: [
                            { user_id: owner.id, role: "LEADER", is_active: true },
                            { user_id: memberA.id, role: "MEMBER", is_active: true },
                            { user_id: memberB.id, role: "MEMBER", is_active: false },
                        ],
                    },
                },
                select: { id: true },
            });
            guildId = guild.id;

            // 1. Duas desativações concorrentes sobre os 2 últimos membros ativos
            const runToggle = async (targetUserId: string, nextIsActive: boolean) => {
                try {
                    return await prisma.$transaction(async (tx) => {
                        await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guild.id} FOR UPDATE`;
                        const g = await tx.guild.findUnique({
                            where: { id: guild.id },
                            select: {
                                members: {
                                    select: { user_id: true, role: true, is_active: true },
                                },
                            },
                        });
                        if (!g) return { success: false as const, error: GUILD_NOT_FOUND_ERROR };
                        const actor = g.members.find((m) => m.user_id === owner.id);
                        const gov = validateToggleActiveGovernance({
                            actorRole: actor?.role,
                            targetUserId,
                            nextIsActive,
                            members: g.members.map((m) => ({
                                userId: m.user_id,
                                role: m.role,
                                isActive: m.is_active,
                            })),
                        });
                        if (!gov.ok) return { success: false as const, error: gov.error };
                        await tx.guildMember.update({
                            where: {
                                guild_id_user_id: { guild_id: guild.id, user_id: targetUserId },
                            },
                            data: { is_active: nextIsActive },
                        });
                        return { success: true as const };
                    });
                } catch (err) {
                    if (isPrismaErrorCode(err, "P2025")) {
                        return { success: false as const, error: GUILD_MEMBER_NOT_FOUND_ERROR };
                    }
                    throw err;
                }
            };

            const toggleResults = await Promise.all([
                runToggle(owner.id, false),
                runToggle(memberA.id, false),
            ]);
            expect(toggleResults.filter((r) => r.success)).toHaveLength(1);
            expect(toggleResults.filter((r) => !r.success)).toHaveLength(1);

            const activeAfterToggle = await prisma.guildMember.count({
                where: { guild_id: guild.id, is_active: true },
            });
            expect(activeAfterToggle).toBe(1);

            // 2. Dupla expulsão concorrente em memberB (inativo) -> 1 sucesso e 1 erro amigável
            const runKick = async (targetUserId: string) => {
                try {
                    return await prisma.$transaction(async (tx) => {
                        await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guild.id} FOR UPDATE`;
                        const g = await tx.guild.findUnique({
                            where: { id: guild.id },
                            select: {
                                owner_id: true,
                                members: {
                                    select: { user_id: true, role: true, is_active: true },
                                },
                            },
                        });
                        if (!g) return { success: false as const, error: GUILD_NOT_FOUND_ERROR };
                        const actor = g.members.find((m) => m.user_id === owner.id);
                        const gov = validateKickMemberGovernance({
                            ownerId: g.owner_id,
                            actorUserId: owner.id,
                            actorRole: actor?.role,
                            targetUserId,
                            members: g.members.map((m) => ({
                                userId: m.user_id,
                                role: m.role,
                                isActive: m.is_active,
                            })),
                        });
                        if (!gov.ok) return { success: false as const, error: gov.error };
                        await tx.guildMember.delete({
                            where: {
                                guild_id_user_id: { guild_id: guild.id, user_id: targetUserId },
                            },
                        });
                        return { success: true as const };
                    });
                } catch (err) {
                    if (isPrismaErrorCode(err, "P2025")) {
                        return { success: false as const, error: GUILD_MEMBER_NOT_FOUND_ERROR };
                    }
                    throw err;
                }
            };

            const kickResults = await Promise.all([runKick(memberB.id), runKick(memberB.id)]);
            expect(kickResults.filter((r) => r.success)).toHaveLength(1);
            const failedKick = kickResults.find((r) => !r.success);
            expect(failedKick).toEqual({ success: false, error: GUILD_MEMBER_NOT_FOUND_ERROR });

            // 3. Promote em membro já removido retorna erro amigável sem P2025 cru
            const promoteRemoved = await prisma.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guild.id} FOR UPDATE`;
                const g = await tx.guild.findUnique({
                    where: { id: guild.id },
                    select: {
                        owner_id: true,
                        members: { select: { user_id: true, role: true, is_active: true } },
                    },
                });
                const actor = g!.members.find((m) => m.user_id === owner.id);
                const gov = validatePromoteMemberGovernance({
                    ownerId: g!.owner_id,
                    actorUserId: owner.id,
                    actorRole: actor?.role,
                    targetUserId: memberB.id,
                    newRole: "LEADER",
                    members: g!.members.map((m) => ({
                        userId: m.user_id,
                        role: m.role,
                        isActive: m.is_active,
                    })),
                });
                if (!gov.ok) return { success: false as const, error: gov.error };
                return { success: true as const };
            });
            expect(promoteRemoved).toEqual({ success: false, error: GUILD_MEMBER_NOT_FOUND_ERROR });
        } finally {
            if (guildId) {
                await prisma.guild.deleteMany({ where: { id: guildId } });
            }
            if (createdUserIds.length > 0) {
                await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
            }
        }
    });

    test("integração PostgreSQL: colisão concorrente de slug faz retry e invite_code retorna conflito claro", async () => {
        const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        let ownerId: string | null = null;
        const guildIds: string[] = [];

        try {
            const owner = await prisma.user.create({
                data: { name: "Owner Settings", email: `a3_set_${stamp}@test.com` },
                select: { id: true },
            });
            ownerId = owner.id;

            const [guildA, guildB] = await Promise.all([
                prisma.guild.create({
                    data: {
                        name: `Guilda Set A ${stamp}`,
                        slug: `guilda-set-a-${stamp}`,
                        invite_code: `A3SETA-${stamp}`,
                        owner_id: owner.id,
                        members: {
                            create: [{ user_id: owner.id, role: "LEADER", is_active: true }],
                        },
                    },
                    select: { id: true },
                }),
                prisma.guild.create({
                    data: {
                        name: `Guilda Set B ${stamp}`,
                        slug: `guilda-set-b-${stamp}`,
                        invite_code: `A3SETB-${stamp}`,
                        owner_id: owner.id,
                        members: {
                            create: [{ user_id: owner.id, role: "LEADER", is_active: true }],
                        },
                    },
                    select: { id: true },
                }),
            ]);
            guildIds.push(guildA.id, guildB.id);

            // 1. Duas guildas renomeando simultaneamente para o mesmo nome
            const sharedName = `Nome Colisao ${stamp}`;
            const baseSlug = buildGuildBaseSlug(sharedName);
            const slugBarrier = createBarrier(2);

            const updateSlug = (guildId: string) =>
                executeUpdateGuildSettingsWithRetry({
                    baseSlug,
                    generateSuffix: generateSlugSuffix,
                    runAttempt: async (attempt, candidateSlug) =>
                        prisma.$transaction(async (tx) => {
                            await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;
                            let nextSlug = candidateSlug!;
                            if (attempt === 0) {
                                const existing = await tx.guild.findFirst({
                                    where: { slug: nextSlug, id: { not: guildId } },
                                    select: { id: true },
                                });
                                if (existing) {
                                    nextSlug = `${baseSlug}-${generateSlugSuffix()}`;
                                }
                                await slugBarrier();
                            }
                            await tx.guild.update({
                                where: { id: guildId },
                                data: { name: sharedName, slug: nextSlug },
                            });
                            return { status: "ok" as const };
                        }),
                });

            const [slugResA, slugResB] = await Promise.all([
                updateSlug(guildA.id),
                updateSlug(guildB.id),
            ]);
            expect(slugResA).toEqual({ success: true });
            expect(slugResB).toEqual({ success: true });

            const updatedGuilds = await prisma.guild.findMany({
                where: { id: { in: [guildA.id, guildB.id] } },
                select: { slug: true },
            });
            expect(updatedGuilds).toHaveLength(2);
            expect(new Set(updatedGuilds.map((g) => g.slug)).size).toBe(2);

            // 2. Duas guildas tentando definir simultaneamente o mesmo invite_code
            const sharedCode = `A3SAME-${stamp}`;
            const codeBarrier = createBarrier(2);

            const updateCode = (guildId: string) =>
                executeUpdateGuildSettingsWithRetry({
                    baseSlug: null,
                    inviteCode: sharedCode,
                    isInviteCodeTaken: async (code) => {
                        const existing = await prisma.guild.findFirst({
                            where: { invite_code: code, id: { not: guildId } },
                            select: { id: true },
                        });
                        return Boolean(existing);
                    },
                    runAttempt: async () =>
                        prisma.$transaction(async (tx) => {
                            await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guildId} FOR UPDATE`;
                            const existing = await tx.guild.findFirst({
                                where: { invite_code: sharedCode, id: { not: guildId } },
                                select: { id: true },
                            });
                            if (existing) {
                                return {
                                    status: "error" as const,
                                    error: formatInviteCodeConflictError(sharedCode),
                                };
                            }
                            await codeBarrier();
                            await tx.guild.update({
                                where: { id: guildId },
                                data: { invite_code: sharedCode },
                            });
                            return { status: "ok" as const };
                        }),
                });

            const [codeResA, codeResB] = await Promise.all([
                updateCode(guildA.id),
                updateCode(guildB.id),
            ]);
            expect([codeResA, codeResB].filter((r) => r.success)).toHaveLength(1);
            expect([codeResA, codeResB].find((r) => !r.success)).toEqual({
                success: false,
                error: formatInviteCodeConflictError(sharedCode),
            });
        } finally {
            if (guildIds.length > 0) {
                await prisma.guild.deleteMany({ where: { id: { in: guildIds } } });
            }
            if (ownerId) {
                await prisma.user.deleteMany({ where: { id: ownerId } });
            }
        }
    });
});
