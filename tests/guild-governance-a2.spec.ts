import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { parseGuildActiveStatus, parseGuildRole } from "../src/lib/guild-validation";
import {
    canDeleteGuildInSettings,
    canLeaveGuildButton,
    canManageMemberRoleOrKick,
    evaluateLeaveGuildGovernance,
    validateDeleteGuildGovernance,
    validateKickMemberGovernance,
    validatePromoteMemberGovernance,
    validateToggleActiveGovernance,
    validateTransferOwnershipGovernance,
    type GovernanceMember,
} from "../src/lib/guild-governance";

test.describe("A2 — Governança de cargos, membros ativos e saída/transferência do fundador", () => {
    const baseMembers: GovernanceMember[] = [
        { userId: "owner-1", role: "LEADER", isActive: true },
        { userId: "co-leader-1", role: "LEADER", isActive: true },
        { userId: "co-leader-2", role: "LEADER", isActive: false },
        { userId: "member-1", role: "MEMBER", isActive: true },
    ];

    test("parseGuildRole e parseGuildActiveStatus validam entradas em runtime", () => {
        expect(parseGuildRole("LEADER")).toEqual({ ok: true, data: "LEADER" });
        expect(parseGuildRole("MEMBER")).toEqual({ ok: true, data: "MEMBER" });

        for (const badRole of ["OWNER", "ADMIN", "leader", "", null, undefined, 123]) {
            const res = parseGuildRole(badRole);
            expect(res.ok).toBe(false);
            if (!res.ok) expect(res.error).toMatch(/cargo inválido/i);
        }

        expect(parseGuildActiveStatus(true)).toEqual({ ok: true, data: true });
        expect(parseGuildActiveStatus(false)).toEqual({ ok: true, data: false });

        for (const badBool of ["true", 1, 0, null, undefined]) {
            const res = parseGuildActiveStatus(badBool);
            expect(res.ok).toBe(false);
            if (!res.ok) expect(res.error).toMatch(/status de atividade inválido/i);
        }
    });

    test("promoteMember aplica regra 1A: bloqueia auto-alteração, fundador e co-líder vs co-líder", () => {
        // Membro comum não pode promover
        expect(
            validatePromoteMemberGovernance({
                ownerId: "owner-1",
                actorUserId: "member-1",
                actorRole: "MEMBER",
                targetUserId: "co-leader-1",
                members: baseMembers,
                newRole: "LEADER",
            }).ok
        ).toBe(false);

        // Auto-rebaixamento bloqueado
        const selfDemote = validatePromoteMemberGovernance({
            ownerId: "owner-1",
            actorUserId: "co-leader-1",
            actorRole: "LEADER",
            targetUserId: "co-leader-1",
            members: baseMembers,
            newRole: "MEMBER",
        });
        expect(selfDemote.ok).toBe(false);
        if (!selfDemote.ok) expect(selfDemote.error).toMatch(/próprio cargo/i);

        // Alterar cargo do fundador bloqueado
        const demoteOwner = validatePromoteMemberGovernance({
            ownerId: "owner-1",
            actorUserId: "co-leader-1",
            actorRole: "LEADER",
            targetUserId: "owner-1",
            members: baseMembers,
            newRole: "MEMBER",
        });
        expect(demoteOwner.ok).toBe(false);
        if (!demoteOwner.ok) expect(demoteOwner.error).toMatch(/fundador/i);

        // Co-líder NÃO pode rebaixar outro co-líder (Regra 1A)
        const coLeaderDemotesPeer = validatePromoteMemberGovernance({
            ownerId: "owner-1",
            actorUserId: "co-leader-1",
            actorRole: "LEADER",
            targetUserId: "co-leader-2",
            members: baseMembers,
            newRole: "MEMBER",
        });
        expect(coLeaderDemotesPeer.ok).toBe(false);
        if (!coLeaderDemotesPeer.ok) expect(coLeaderDemotesPeer.error).toMatch(/outro líder/i);

        // Co-líder pode promover MEMBER -> LEADER
        expect(
            validatePromoteMemberGovernance({
                ownerId: "owner-1",
                actorUserId: "co-leader-1",
                actorRole: "LEADER",
                targetUserId: "member-1",
                members: baseMembers,
                newRole: "LEADER",
            })
        ).toEqual({ ok: true });

        // Fundador pode rebaixar co-líder -> MEMBER
        expect(
            validatePromoteMemberGovernance({
                ownerId: "owner-1",
                actorUserId: "owner-1",
                actorRole: "LEADER",
                targetUserId: "co-leader-1",
                members: baseMembers,
                newRole: "MEMBER",
            })
        ).toEqual({ ok: true });
    });

    test("kickMember bloqueia auto-expulsão, fundador, co-líder vs co-líder e 0 membros ativos", () => {
        const selfKick = validateKickMemberGovernance({
            ownerId: "owner-1",
            actorUserId: "co-leader-1",
            actorRole: "LEADER",
            targetUserId: "co-leader-1",
            members: baseMembers,
        });
        expect(selfKick.ok).toBe(false);
        if (!selfKick.ok) expect(selfKick.error).toMatch(/expulsar a si mesmo/i);

        const kickOwner = validateKickMemberGovernance({
            ownerId: "owner-1",
            actorUserId: "co-leader-1",
            actorRole: "LEADER",
            targetUserId: "owner-1",
            members: baseMembers,
        });
        expect(kickOwner.ok).toBe(false);

        const coLeaderKicksPeer = validateKickMemberGovernance({
            ownerId: "owner-1",
            actorUserId: "co-leader-1",
            actorRole: "LEADER",
            targetUserId: "co-leader-2",
            members: baseMembers,
        });
        expect(coLeaderKicksPeer.ok).toBe(false);
        if (!coLeaderKicksPeer.ok) expect(coLeaderKicksPeer.error).toMatch(/outro líder/i);

        // Expulsar único membro ativo bloqueado
        const onlyMemberActive: GovernanceMember[] = [
            { userId: "owner-1", role: "LEADER", isActive: false },
            { userId: "member-1", role: "MEMBER", isActive: true },
        ];
        const kickLastActive = validateKickMemberGovernance({
            ownerId: "owner-1",
            actorUserId: "owner-1",
            actorRole: "LEADER",
            targetUserId: "member-1",
            members: onlyMemberActive,
        });
        expect(kickLastActive.ok).toBe(false);
        if (!kickLastActive.ok) expect(kickLastActive.error).toMatch(/único membro ativo/i);

        // Co-líder pode expulsar membro comum quando há outro ativo
        expect(
            validateKickMemberGovernance({
                ownerId: "owner-1",
                actorUserId: "co-leader-1",
                actorRole: "LEADER",
                targetUserId: "member-1",
                members: baseMembers,
            })
        ).toEqual({ ok: true });
    });

    test("toggleMemberActiveStatus impede deixar 0 membros ativos na guilda", () => {
        const singleActive: GovernanceMember[] = [
            { userId: "owner-1", role: "LEADER", isActive: true },
            { userId: "member-1", role: "MEMBER", isActive: false },
        ];

        const deactivateLast = validateToggleActiveGovernance({
            actorRole: "LEADER",
            targetUserId: "owner-1",
            nextIsActive: false,
            members: singleActive,
        });
        expect(deactivateLast.ok).toBe(false);
        if (!deactivateLast.ok) expect(deactivateLast.error).toMatch(/pelo menos 1 membro ativo/i);

        // Ativar outro membro sempre permitido
        expect(
            validateToggleActiveGovernance({
                actorRole: "LEADER",
                targetUserId: "member-1",
                nextIsActive: true,
                members: singleActive,
            })
        ).toEqual({ ok: true });

        // Desativar quando outro está ativo é permitido
        expect(
            validateToggleActiveGovernance({
                actorRole: "LEADER",
                targetUserId: "member-1",
                nextIsActive: false,
                members: baseMembers,
            })
        ).toEqual({ ok: true });
    });

    test("leaveGuild protege fundador e reativa fundador se o único membro ativo sair", () => {
        // Fundador com outros membros
        const ownerWithOthers = evaluateLeaveGuildGovernance({
            ownerId: "owner-1",
            actorUserId: "owner-1",
            members: baseMembers,
        });
        expect(ownerWithOthers.ok).toBe(false);
        if (!ownerWithOthers.ok) expect(ownerWithOthers.error).toMatch(/transfira a posse/i);

        // Fundador solo
        const ownerSolo = evaluateLeaveGuildGovernance({
            ownerId: "owner-1",
            actorUserId: "owner-1",
            members: [{ userId: "owner-1", role: "LEADER", isActive: true }],
        });
        expect(ownerSolo.ok).toBe(false);
        if (!ownerSolo.ok) expect(ownerSolo.error).toContain("único membro desta guilda");

        // Co-líder não-fundador pode sair normalmente
        expect(
            evaluateLeaveGuildGovernance({
                ownerId: "owner-1",
                actorUserId: "co-leader-1",
                members: baseMembers,
            })
        ).toEqual({ ok: true, reactivateUserId: null });

        // Único membro ativo saindo enquanto fundador está inativo -> reativa fundador
        expect(
            evaluateLeaveGuildGovernance({
                ownerId: "owner-1",
                actorUserId: "co-leader-1",
                members: [
                    { userId: "owner-1", role: "LEADER", isActive: false },
                    { userId: "co-leader-1", role: "LEADER", isActive: true },
                ],
            })
        ).toEqual({ ok: true, reactivateUserId: "owner-1" });
    });

    test("transferGuildOwnership e deleteGuild seguem regras 2A e 3A", () => {
        // Somente fundador pode transferir
        expect(
            validateTransferOwnershipGovernance({
                ownerId: "owner-1",
                actorUserId: "co-leader-1",
                newOwnerUserId: "member-1",
                members: baseMembers,
            }).ok
        ).toBe(false);

        // Não pode transferir para si mesmo
        expect(
            validateTransferOwnershipGovernance({
                ownerId: "owner-1",
                actorUserId: "owner-1",
                newOwnerUserId: "owner-1",
                members: baseMembers,
            }).ok
        ).toBe(false);

        // Transferência para membro comum é válida (2A)
        expect(
            validateTransferOwnershipGovernance({
                ownerId: "owner-1",
                actorUserId: "owner-1",
                newOwnerUserId: "member-1",
                members: baseMembers,
            })
        ).toEqual({ ok: true });

        // Exclusão: bloqueada para não-fundador
        expect(
            validateDeleteGuildGovernance({
                ownerId: "owner-1",
                actorUserId: "co-leader-1",
                guildSlug: "minha-guilda",
                protectedSlugs: ["fundadores", "aposentados"],
                members: [{ userId: "owner-1", role: "LEADER", isActive: true }],
            }).ok
        ).toBe(false);

        // Exclusão: bloqueada para slug protegido
        const protectedRes = validateDeleteGuildGovernance({
            ownerId: "owner-1",
            actorUserId: "owner-1",
            guildSlug: "fundadores",
            protectedSlugs: ["fundadores", "aposentados"],
            members: [{ userId: "owner-1", role: "LEADER", isActive: true }],
        });
        expect(protectedRes.ok).toBe(false);
        if (!protectedRes.ok) expect(protectedRes.error).toMatch(/protegida/i);

        // Exclusão: bloqueada se > 1 membro
        expect(
            validateDeleteGuildGovernance({
                ownerId: "owner-1",
                actorUserId: "owner-1",
                guildSlug: "minha-guilda",
                protectedSlugs: ["fundadores", "aposentados"],
                members: baseMembers,
            }).ok
        ).toBe(false);

        // Exclusão: permitida para fundador solo em guilda comum
        expect(
            validateDeleteGuildGovernance({
                ownerId: "owner-1",
                actorUserId: "owner-1",
                guildSlug: "minha-guilda",
                protectedSlugs: ["fundadores", "aposentados"],
                members: [{ userId: "owner-1", role: "LEADER", isActive: true }],
            })
        ).toEqual({ ok: true });
    });

    test("helpers de UI ocultam ações inválidas sobre fundador e habilitam saída para co-líder", () => {
        expect(canLeaveGuildButton({ isOwner: false })).toBe(true);
        expect(canLeaveGuildButton({ isOwner: true })).toBe(false);

        // Co-líder vendo o fundador -> zero ações
        expect(
            canManageMemberRoleOrKick({
                actorRole: "LEADER",
                actorIsOwner: false,
                actorUserId: "co-leader-1",
                targetMember: { userId: "owner-1", role: "LEADER", isOwner: true },
            })
        ).toEqual({ canChangeRole: false, canKick: false, canTransferOwnership: false });

        // Co-líder vendo outro co-líder -> zero ações (1A)
        expect(
            canManageMemberRoleOrKick({
                actorRole: "LEADER",
                actorIsOwner: false,
                actorUserId: "co-leader-1",
                targetMember: { userId: "co-leader-2", role: "LEADER", isOwner: false },
            })
        ).toEqual({ canChangeRole: false, canKick: false, canTransferOwnership: false });

        // Co-líder vendo membro comum -> pode alterar cargo e expulsar, não transferir posse
        expect(
            canManageMemberRoleOrKick({
                actorRole: "LEADER",
                actorIsOwner: false,
                actorUserId: "co-leader-1",
                targetMember: { userId: "member-1", role: "MEMBER", isOwner: false },
            })
        ).toEqual({ canChangeRole: true, canKick: true, canTransferOwnership: false });

        // Fundador vendo co-líder -> pode tudo
        expect(
            canManageMemberRoleOrKick({
                actorRole: "LEADER",
                actorIsOwner: true,
                actorUserId: "owner-1",
                targetMember: { userId: "co-leader-1", role: "LEADER", isOwner: false },
            })
        ).toEqual({ canChangeRole: true, canKick: true, canTransferOwnership: true });

        expect(
            canDeleteGuildInSettings({
                isOwner: true,
                memberCount: 1,
                slug: "guilda-comum",
                protectedSlugs: ["fundadores"],
            })
        ).toBe(true);
        expect(
            canDeleteGuildInSettings({
                isOwner: true,
                memberCount: 1,
                slug: "fundadores",
                protectedSlugs: ["fundadores"],
            })
        ).toBe(false);
    });

    test("integração PostgreSQL isolada: transferência de posse, saída com reativação e exclusão solo", async () => {
        const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        let userAId: string | null = null;
        let userBId: string | null = null;
        let guildId: string | null = null;

        try {
            const [userA, userB] = await Promise.all([
                prisma.user.create({
                    data: { name: "Founder A2", email: `a2_owner_${stamp}@test.com` },
                    select: { id: true },
                }),
                prisma.user.create({
                    data: { name: "Member A2", email: `a2_member_${stamp}@test.com` },
                    select: { id: true },
                }),
            ]);
            userAId = userA.id;
            userBId = userB.id;

            const guild = await prisma.guild.create({
                data: {
                    name: `Guilda A2 ${stamp}`,
                    slug: `guilda-a2-${stamp}`,
                    invite_code: `A2TEST-${stamp}`,
                    owner_id: userA.id,
                    members: {
                        create: [
                            { user_id: userA.id, role: "LEADER", is_active: true },
                            { user_id: userB.id, role: "MEMBER", is_active: false },
                        ],
                    },
                },
                select: { id: true },
            });
            guildId = guild.id;

            // 1. Transferir posse de userA para userB (userB vira LEADER e owner_id)
            await prisma.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guild.id} FOR UPDATE`;
                const g = await tx.guild.findUnique({
                    where: { id: guild.id },
                    select: {
                        owner_id: true,
                        members: { select: { user_id: true, role: true, is_active: true } },
                    },
                });
                expect(g).not.toBeNull();
                const check = validateTransferOwnershipGovernance({
                    ownerId: g!.owner_id,
                    actorUserId: userA.id,
                    newOwnerUserId: userB.id,
                    members: g!.members.map((m) => ({
                        userId: m.user_id,
                        role: m.role,
                        isActive: m.is_active,
                    })),
                });
                expect(check.ok).toBe(true);
                await tx.guild.update({ where: { id: guild.id }, data: { owner_id: userB.id } });
                await tx.guildMember.update({
                    where: { guild_id_user_id: { guild_id: guild.id, user_id: userB.id } },
                    data: { role: "LEADER" },
                });
            });

            // 2. Ex-fundador (único ativo) sai -> novo fundador (inativo) é reativado automaticamente
            await prisma.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guild.id} FOR UPDATE`;
                const g = await tx.guild.findUnique({
                    where: { id: guild.id },
                    select: {
                        owner_id: true,
                        members: { select: { user_id: true, role: true, is_active: true } },
                    },
                });
                const leaveCheck = evaluateLeaveGuildGovernance({
                    ownerId: g!.owner_id,
                    actorUserId: userA.id,
                    members: g!.members.map((m) => ({
                        userId: m.user_id,
                        role: m.role,
                        isActive: m.is_active,
                    })),
                });
                expect(leaveCheck).toEqual({ ok: true, reactivateUserId: userB.id });
                await tx.guildMember.delete({
                    where: { guild_id_user_id: { guild_id: guild.id, user_id: userA.id } },
                });
                await tx.guildMember.update({
                    where: { guild_id_user_id: { guild_id: guild.id, user_id: userB.id } },
                    data: { is_active: true },
                });
            });

            const afterLeave = await prisma.guild.findUnique({
                where: { id: guild.id },
                select: {
                    owner_id: true,
                    members: { select: { user_id: true, role: true, is_active: true } },
                },
            });
            expect(afterLeave?.owner_id).toBe(userB.id);
            expect(afterLeave?.members).toEqual([
                { user_id: userB.id, role: "LEADER", is_active: true },
            ]);

            // 3. Novo fundador (agora único membro) exclui a guilda com segurança
            await prisma.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT id FROM guilds WHERE id = ${guild.id} FOR UPDATE`;
                const g = await tx.guild.findUnique({
                    where: { id: guild.id },
                    select: {
                        owner_id: true,
                        slug: true,
                        members: { select: { user_id: true, role: true, is_active: true } },
                    },
                });
                const delCheck = validateDeleteGuildGovernance({
                    ownerId: g!.owner_id,
                    actorUserId: userB.id,
                    guildSlug: g!.slug,
                    protectedSlugs: ["fundadores", "aposentados"],
                    members: g!.members.map((m) => ({
                        userId: m.user_id,
                        role: m.role,
                        isActive: m.is_active,
                    })),
                });
                expect(delCheck.ok).toBe(true);
                await tx.guild.delete({ where: { id: guild.id } });
            });

            expect(await prisma.guild.findUnique({ where: { id: guild.id } })).toBeNull();
            guildId = null;
        } finally {
            if (guildId) {
                await prisma.guild.deleteMany({ where: { id: guildId } });
            }
            const userIds = [userAId, userBId].filter((id): id is string => !!id);
            if (userIds.length > 0) {
                await prisma.user.deleteMany({ where: { id: { in: userIds } } });
            }
        }
    });

    test("verificação estrutural de UI: Header (saída de co-líder), Roster (isOwner) e Settings (deleteGuild)", () => {
        const readSrc = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

        const headerSrc = readSrc("src/components/guild/GuildHeader.tsx");
        expect(headerSrc).toContain("canLeaveGuildButton");
        expect(headerSrc).toContain("{isLeader && (");
        expect(headerSrc).toContain("{canLeave && (");

        const rosterSrc = readSrc("src/components/guild/GuildRoster.tsx");
        expect(rosterSrc).toContain("canManageMemberRoleOrKick");
        expect(rosterSrc).toContain("m.isOwner");
        expect(rosterSrc).toContain("transferGuildOwnership");
        expect(rosterSrc).toContain('role="alert"');

        const settingsSrc = readSrc("src/components/guild/GuildSettingsModal.tsx");
        expect(settingsSrc).toContain("deleteGuild");
        expect(settingsSrc).toContain("isProtectedFounderGuild");
        expect(settingsSrc).toContain("guild-delete-confirm-name");
    });
});
