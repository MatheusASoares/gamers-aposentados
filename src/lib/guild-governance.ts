export type GovernanceRole = "LEADER" | "MEMBER";

export interface GovernanceMember {
    userId: string;
    role: GovernanceRole;
    isActive: boolean;
}

export type GovernanceCheckResult = { ok: true } | { ok: false; error: string };

export type LeaveGuildGovernanceResult =
    | { ok: true; reactivateUserId: string | null }
    | { ok: false; error: string };

export function validatePromoteMemberGovernance(params: {
    ownerId: string;
    actorUserId: string;
    actorRole: GovernanceRole | null | undefined;
    targetUserId: string;
    members: GovernanceMember[];
    newRole: GovernanceRole;
}): GovernanceCheckResult {
    const { ownerId, actorUserId, actorRole, targetUserId, members } = params;

    if (actorRole !== "LEADER") {
        return { ok: false, error: "Apenas líderes podem alterar cargos." };
    }

    if (actorUserId === targetUserId) {
        return { ok: false, error: "Você não pode alterar seu próprio cargo." };
    }

    if (targetUserId === ownerId) {
        return { ok: false, error: "Não é possível alterar o cargo do fundador da guilda." };
    }

    const target = members.find((m) => m.userId === targetUserId);
    if (!target) {
        return { ok: false, error: "Membro não encontrado na guilda." };
    }

    if (target.role === "LEADER" && actorUserId !== ownerId) {
        return {
            ok: false,
            error: "Apenas o fundador da guilda pode alterar o cargo de outro líder.",
        };
    }

    return { ok: true };
}

export function validateKickMemberGovernance(params: {
    ownerId: string;
    actorUserId: string;
    actorRole: GovernanceRole | null | undefined;
    targetUserId: string;
    members: GovernanceMember[];
}): GovernanceCheckResult {
    const { ownerId, actorUserId, actorRole, targetUserId, members } = params;

    if (actorRole !== "LEADER") {
        return { ok: false, error: "Apenas líderes podem expulsar membros." };
    }

    if (actorUserId === targetUserId) {
        return {
            ok: false,
            error: "Você não pode expulsar a si mesmo. Use a opção Sair da Guilda.",
        };
    }

    if (targetUserId === ownerId) {
        return { ok: false, error: "Não é possível expulsar o fundador da guilda." };
    }

    const target = members.find((m) => m.userId === targetUserId);
    if (!target) {
        return { ok: false, error: "Membro não encontrado na guilda." };
    }

    if (target.role === "LEADER" && actorUserId !== ownerId) {
        return {
            ok: false,
            error: "Apenas o fundador da guilda pode expulsar outro líder.",
        };
    }

    if (target.isActive) {
        const remainingActiveCount = members.filter(
            (m) => m.userId !== targetUserId && m.isActive
        ).length;
        if (remainingActiveCount === 0) {
            return {
                ok: false,
                error: "Não é possível expulsar o único membro ativo no Randomizer. Ative outro membro antes.",
            };
        }
    }

    return { ok: true };
}

export function validateToggleActiveGovernance(params: {
    actorRole: GovernanceRole | null | undefined;
    targetUserId: string;
    nextIsActive: boolean;
    members: GovernanceMember[];
}): GovernanceCheckResult {
    const { actorRole, targetUserId, nextIsActive, members } = params;

    if (actorRole !== "LEADER") {
        return { ok: false, error: "Apenas líderes podem alterar o status de membros." };
    }

    const target = members.find((m) => m.userId === targetUserId);
    if (!target) {
        return { ok: false, error: "Membro não encontrado na guilda." };
    }

    if (!nextIsActive && target.isActive) {
        const remainingActiveCount = members.filter(
            (m) => m.userId !== targetUserId && m.isActive
        ).length;
        if (remainingActiveCount === 0) {
            return {
                ok: false,
                error: "A guilda precisa manter pelo menos 1 membro ativo no Randomizer.",
            };
        }
    }

    return { ok: true };
}

export function evaluateLeaveGuildGovernance(params: {
    ownerId: string;
    actorUserId: string;
    members: GovernanceMember[];
}): LeaveGuildGovernanceResult {
    const { ownerId, actorUserId, members } = params;

    const actor = members.find((m) => m.userId === actorUserId);
    if (!actor) {
        return { ok: false, error: "Você não é membro desta guilda." };
    }

    if (actorUserId === ownerId) {
        if (members.length > 1) {
            return {
                ok: false,
                error: "Como fundador, transfira a posse para outro membro no Quartel de Membros antes de sair.",
            };
        }
        return {
            ok: false,
            error: "Você é o único membro desta guilda. Exclua a guilda nas configurações ou convide outro membro para transferir a posse.",
        };
    }

    const remaining = members.filter((m) => m.userId !== actorUserId);
    if (actor.isActive && remaining.length > 0 && remaining.every((m) => !m.isActive)) {
        const ownerMember = remaining.find((m) => m.userId === ownerId);
        const firstLeader = remaining.find((m) => m.role === "LEADER");
        const reactivateMember = ownerMember ?? firstLeader ?? remaining[0];
        return { ok: true, reactivateUserId: reactivateMember.userId };
    }

    return { ok: true, reactivateUserId: null };
}

export function validateTransferOwnershipGovernance(params: {
    ownerId: string;
    actorUserId: string;
    newOwnerUserId: string;
    members: GovernanceMember[];
}): GovernanceCheckResult {
    const { ownerId, actorUserId, newOwnerUserId, members } = params;

    if (actorUserId !== ownerId) {
        return { ok: false, error: "Apenas o fundador pode transferir a posse da guilda." };
    }

    if (newOwnerUserId === actorUserId) {
        return { ok: false, error: "Você já é o fundador desta guilda." };
    }

    const target = members.find((m) => m.userId === newOwnerUserId);
    if (!target) {
        return { ok: false, error: "O novo dono precisa ser um membro atual da guilda." };
    }

    return { ok: true };
}

function isProtectedSlug(guildSlug: string, protectedSlugs: string[]): boolean {
    const normalizedSlug = guildSlug.toLowerCase();
    return protectedSlugs.some((slug) => slug.toLowerCase() === normalizedSlug);
}

export function validateDeleteGuildGovernance(params: {
    ownerId: string;
    actorUserId: string;
    guildSlug: string;
    protectedSlugs: string[];
    members: GovernanceMember[];
}): GovernanceCheckResult {
    const { ownerId, actorUserId, guildSlug, protectedSlugs, members } = params;

    if (actorUserId !== ownerId) {
        return { ok: false, error: "Apenas o fundador pode excluir a guilda." };
    }

    if (isProtectedSlug(guildSlug, protectedSlugs)) {
        return {
            ok: false,
            error: "A Guilda dos Fundadores é protegida e não pode ser excluída.",
        };
    }

    if (members.length !== 1 || members[0].userId !== ownerId) {
        return {
            ok: false,
            error: "Só é possível excluir a guilda quando você for o único membro. Remova os demais membros ou transfira a posse antes.",
        };
    }

    return { ok: true };
}

export function canManageMemberRoleOrKick(params: {
    actorRole: GovernanceRole;
    actorIsOwner: boolean;
    actorUserId: string;
    targetMember: {
        userId: string;
        role: GovernanceRole;
        isOwner: boolean;
    };
}): {
    canChangeRole: boolean;
    canKick: boolean;
    canTransferOwnership: boolean;
} {
    const { actorRole, actorIsOwner, actorUserId, targetMember } = params;

    const isSelf = targetMember.userId === actorUserId;
    if (isSelf || targetMember.isOwner) {
        return { canChangeRole: false, canKick: false, canTransferOwnership: false };
    }

    const canTransferOwnership = actorIsOwner;
    if (actorRole !== "LEADER") {
        return { canChangeRole: false, canKick: false, canTransferOwnership };
    }

    if (targetMember.role === "LEADER" && !actorIsOwner) {
        return { canChangeRole: false, canKick: false, canTransferOwnership: false };
    }

    return { canChangeRole: true, canKick: true, canTransferOwnership };
}

export function canLeaveGuildButton(params: { isOwner: boolean }): boolean {
    return !params.isOwner;
}

export function canDeleteGuildInSettings(params: {
    isOwner: boolean;
    memberCount: number;
    slug: string;
    protectedSlugs: string[];
}): boolean {
    const { isOwner, memberCount, slug, protectedSlugs } = params;
    return isOwner && memberCount === 1 && !isProtectedSlug(slug, protectedSlugs);
}
