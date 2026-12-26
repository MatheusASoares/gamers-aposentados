"use client";

import { useEffect, useRef, useState } from "react";
import {
    Crown,
    Swords,
    Shield,
    MoreVertical,
    UserMinus,
    ArrowUpCircle,
    ArrowDownCircle,
    Loader2,
    X,
} from "lucide-react";
import {
    toggleMemberActiveStatus,
    promoteMember,
    kickMember,
    transferGuildOwnership,
    type ActiveGuildDetailsDTO,
} from "@/app/lib/guild-actions";
import { canManageMemberRoleOrKick } from "@/lib/guild-governance";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { GuildStatusBanner } from "./GuildStatusBanner";

interface GuildRosterProps {
    guild: ActiveGuildDetailsDTO;
    currentUserId: string;
}

interface MemberActionTarget {
    userId: string;
    name: string;
    image: string | null;
    role: string;
    level: number;
}

export function GuildRoster({ guild, currentUserId }: GuildRosterProps) {
    const router = useRouter();
    const isLeader = guild.myRole === "LEADER";
    const [loadingUserId, setLoadingUserId] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [statusMessage, setStatusMessage] = useState<string | null>(null);
    const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [memberToKick, setMemberToKick] = useState<MemberActionTarget | null>(null);
    const [isKicking, setIsKicking] = useState(false);
    const [memberToTransfer, setMemberToTransfer] = useState<MemberActionTarget | null>(null);
    const [isTransferring, setIsTransferring] = useState(false);
    const [memberToChangeRole, setMemberToChangeRole] = useState<
        (MemberActionTarget & { newRole: "LEADER" | "MEMBER" }) | null
    >(null);
    const [isChangingRole, setIsChangingRole] = useState(false);
    const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

    useEffect(() => {
        return () => {
            if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
        };
    }, []);

    const showStatus = (message: string) => {
        if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
        setStatusMessage(message);
        statusTimerRef.current = setTimeout(() => {
            setStatusMessage(null);
            statusTimerRef.current = null;
        }, 3500);
    };

    const markAvatarFailed = (avatarKey: string) => {
        setFailedAvatars((prev) => (prev[avatarKey] ? prev : { ...prev, [avatarKey]: true }));
    };

    const handleToggleActive = async (targetUserId: string, currentActive: boolean) => {
        if (!isLeader) return;
        setActionError(null);
        setLoadingUserId(targetUserId);
        try {
            const res = await toggleMemberActiveStatus(guild.id, targetUserId, !currentActive);
            if (!res.success) {
                setActionError(res.error || "Erro ao atualizar status do membro.");
                return;
            }
            showStatus(
                !currentActive
                    ? "Membro ativado no sorteio do Randomizer."
                    : "Membro definido como espectador.",
            );
            router.refresh();
        } catch {
            setActionError("Falha na comunicação com o servidor.");
        } finally {
            setLoadingUserId(null);
        }
    };

    const handleConfirmRoleChange = async () => {
        if (!memberToChangeRole) return;
        const target = memberToChangeRole;
        setActionError(null);
        setIsChangingRole(true);
        setLoadingUserId(target.userId);
        try {
            const res = await promoteMember(guild.id, target.userId, target.newRole);
            if (!res.success) {
                setActionError(res.error || "Erro ao alterar cargo do membro.");
                setMemberToChangeRole(null);
                return;
            }
            setMemberToChangeRole(null);
            showStatus(
                target.newRole === "LEADER"
                    ? `${target.name} foi promovido a Líder.`
                    : `${target.name} foi rebaixado para Membro.`,
            );
            router.refresh();
        } catch {
            setActionError("Falha na comunicação com o servidor.");
        } finally {
            setIsChangingRole(false);
            setLoadingUserId(null);
        }
    };

    const handleConfirmKick = async () => {
        if (!memberToKick) return;
        const kickedName = memberToKick.name;
        setActionError(null);
        setIsKicking(true);
        setLoadingUserId(memberToKick.userId);
        try {
            const res = await kickMember(guild.id, memberToKick.userId);
            if (!res.success) {
                setActionError(res.error || "Erro ao expulsar membro.");
                setMemberToKick(null);
                return;
            }
            setMemberToKick(null);
            showStatus(`${kickedName} foi removido da guilda.`);
            router.refresh();
        } catch (error) {
            console.error("Erro ao expulsar membro:", error);
            setActionError("Falha na comunicação com o servidor.");
        } finally {
            setIsKicking(false);
            setLoadingUserId(null);
        }
    };

    const handleConfirmTransfer = async () => {
        if (!memberToTransfer) return;
        const newOwnerName = memberToTransfer.name;
        setActionError(null);
        setIsTransferring(true);
        setLoadingUserId(memberToTransfer.userId);
        try {
            const res = await transferGuildOwnership(guild.id, memberToTransfer.userId);
            if (!res.success) {
                setActionError(res.error || "Erro ao transferir posse da guilda.");
                setMemberToTransfer(null);
                return;
            }
            setMemberToTransfer(null);
            showStatus(`Posse transferida para ${newOwnerName}.`);
            router.refresh();
        } catch (error) {
            console.error("Erro ao transferir posse:", error);
            setActionError("Falha na comunicação com o servidor.");
        } finally {
            setIsTransferring(false);
            setLoadingUserId(null);
        }
    };

    return (
        <div className="rounded-2xl border border-theme bg-theme-card/85 p-4 sm:p-6 backdrop-blur-xl shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800/80 pb-4">
                <div>
                    <h2 className="text-base sm:text-lg font-black uppercase tracking-wider text-white flex items-center gap-2 tabular-nums">
                        <Swords aria-hidden="true" className="h-5 w-5 text-theme-primary" />
                        Quartel de Membros ({guild.members.length})
                    </h2>
                    <p className="text-xs text-zinc-400">
                        {isLeader
                            ? "Como Líder, você pode gerenciar cargos e ativar/desativar membros nas cotas do Randomizer."
                            : "Membros do seu esquadrão."}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-bold text-emerald-400">
                        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse motion-reduce:animate-none" />
                        {guild.activeMemberCount} Ativos no Randomizer
                    </span>
                    <span className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 font-bold text-zinc-400">
                        {guild.members.length - guild.activeMemberCount} Espectadores
                    </span>
                </div>
            </div>

            {statusMessage && (
                <GuildStatusBanner
                    message={statusMessage}
                    onDismiss={() => setStatusMessage(null)}
                    dismissLabel="Fechar aviso de status"
                />
            )}

            {actionError && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-300"
                >
                    <span>{actionError}</span>
                    <button
                        type="button"
                        onClick={() => setActionError(null)}
                        aria-label="Fechar aviso de erro"
                        className="flex h-11 w-11 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/20 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                    >
                        <X aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                </div>
            )}

            <div className="grid grid-cols-1 gap-3">
                {guild.members.map((m) => {
                    const isSelf = m.userId === currentUserId;
                    const isLoading = loadingUserId === m.userId;
                    const isLastActiveMember = m.isActive && guild.activeMemberCount <= 1;
                    const permissions = canManageMemberRoleOrKick({
                        actorRole: guild.myRole,
                        actorIsOwner: guild.isOwner,
                        actorUserId: currentUserId,
                        targetMember: {
                            userId: m.userId,
                            role: m.role,
                            isOwner: m.isOwner,
                        },
                    });
                    const hasAnyMenuAction =
                        permissions.canChangeRole ||
                        permissions.canKick ||
                        permissions.canTransferOwnership;

                    return (
                        <div
                            key={m.id}
                            className={cn(
                                "flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-3.5 sm:p-4 transition-[border-color,opacity]",
                                m.isActive
                                    ? "border-zinc-800/90 bg-zinc-900/60 hover:border-theme/60"
                                    : "border-zinc-850 bg-zinc-950/40 opacity-75 hover:opacity-100"
                            )}
                        >
                            {/* Member Identity */}
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="relative h-11 w-11 shrink-0 rounded-xl overflow-hidden border border-zinc-700 bg-zinc-800">
                                    {m.image && !failedAvatars[`${m.userId}:${m.image}`] ? (
                                        <Image
                                            src={m.image}
                                            alt={m.name}
                                            fill
                                            sizes="44px"
                                            onError={() => markAvatarFailed(`${m.userId}:${m.image}`)}
                                            className="object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-sm font-black text-zinc-400">
                                            {m.name.slice(0, 2).toUpperCase()}
                                        </div>
                                    )}
                                    <div className="absolute bottom-0 right-0 bg-zinc-950/90 px-1 py-0.5 text-xs leading-none font-black text-amber-400 border-t border-l border-zinc-800 tabular-nums">
                                        Nv{m.level}
                                    </div>
                                </div>

                                <div className="flex flex-col min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold text-white truncate">
                                            {m.name}
                                        </span>
                                        {isSelf && (
                                            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs font-black text-zinc-300 uppercase">
                                                Você
                                            </span>
                                        )}
                                        {m.isOwner ? (
                                            <span className="flex items-center gap-1 rounded-md border border-amber-400/60 bg-amber-500/20 px-2 py-0.5 text-xs font-black text-amber-300 uppercase tracking-wider">
                                                <Crown className="h-3 w-3" /> Fundador
                                            </span>
                                        ) : m.role === "LEADER" ? (
                                            <span className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-black text-amber-400 uppercase tracking-wider">
                                                <Shield className="h-3 w-3" /> Líder
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800/80 px-2 py-0.5 text-xs font-bold text-zinc-400 uppercase tracking-wider">
                                                <Swords className="h-3 w-3 text-zinc-500" /> Membro
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                                        {m.equippedTitle ? (
                                            <span className="text-xs font-bold text-theme-primary truncate max-w-full">
                                                {m.equippedTitle}
                                            </span>
                                        ) : (
                                            <span className="text-xs text-zinc-400 font-mono tabular-nums">
                                                {m.xpPoints.toLocaleString("pt-BR")} XP
                                            </span>
                                        )}
                                        <span aria-hidden="true">•</span>
                                        <span className="text-xs text-zinc-400 tabular-nums">
                                            Desde {new Date(m.joinedAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Status & Actions Controls */}
                            <div className="flex items-center justify-between sm:justify-end gap-2 border-t border-zinc-800/50 pt-2.5 sm:border-0 sm:pt-0">
                                {/* Toggle Randomizer Status Button */}
                                {isLeader ? (
                                    <button
                                        type="button"
                                        disabled={isLoading || isLastActiveMember}
                                        onClick={() => handleToggleActive(m.userId, m.isActive)}
                                        className={cn(
                                            "no-theme flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black uppercase tracking-wider transition-[background-color,border-color,color,transform] active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950",
                                            m.isActive
                                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 shadow-[0_0_10px_rgba(16,185,129,0.2)]"
                                                : "border-zinc-800 bg-zinc-900/80 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                                        )}
                                        title={
                                            isLastActiveMember
                                                ? "A guilda precisa manter pelo menos 1 membro ativo no Randomizer."
                                                : "Clique para alternar entre Ativo no Randomizer e Espectador"
                                        }
                                    >
                                        {isLoading ? (
                                            <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                                        ) : m.isActive ? (
                                            <>
                                                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse motion-reduce:animate-none" />
                                                Ativo no Sorteio
                                            </>
                                        ) : (
                                            <>
                                                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-zinc-500" />
                                                Espectador
                                            </>
                                        )}
                                    </button>
                                ) : (
                                    <span
                                        className={cn(
                                            "flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold uppercase tracking-wider",
                                            m.isActive
                                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                                : "border-zinc-800 bg-zinc-900/50 text-zinc-500"
                                        )}
                                    >
                                        {m.isActive ? (
                                            <>
                                                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse motion-reduce:animate-none" />
                                                Ativo no Sorteio
                                            </>
                                        ) : (
                                            <>
                                                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-zinc-500" />
                                                Espectador
                                            </>
                                        )}
                                    </span>
                                )}

                                {/* Leader / Founder Action Dropdown (Promote, Demote, Transfer Ownership, Kick) */}
                                {hasAnyMenuAction && (
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <button
                                                type="button"
                                                disabled={isLoading}
                                                className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-theme/40 bg-theme-card/80 text-zinc-400 hover:text-theme-primary hover:border-primary/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                                                title="Opções de Membro"
                                                aria-label={`Opções de ${m.name}`}
                                            >
                                                <MoreVertical aria-hidden="true" className="h-4 w-4" />
                                            </button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-56 border border-theme bg-theme-card p-1 shadow-2xl backdrop-blur-xl">
                                            {permissions.canChangeRole &&
                                                (m.role === "MEMBER" ? (
                                                    <DropdownMenuItem
                                                        onClick={() =>
                                                            setMemberToChangeRole({
                                                                userId: m.userId,
                                                                name: m.name,
                                                                image: m.image,
                                                                role: m.role,
                                                                level: m.level,
                                                                newRole: "LEADER",
                                                            })
                                                        }
                                                        className="flex min-h-11 sm:min-h-9 items-center gap-2 text-xs font-bold text-amber-400 cursor-pointer"
                                                    >
                                                        <ArrowUpCircle aria-hidden="true" className="h-4 w-4" />
                                                        Promover a Líder
                                                    </DropdownMenuItem>
                                                ) : (
                                                    <DropdownMenuItem
                                                        onClick={() =>
                                                            setMemberToChangeRole({
                                                                userId: m.userId,
                                                                name: m.name,
                                                                image: m.image,
                                                                role: m.role,
                                                                level: m.level,
                                                                newRole: "MEMBER",
                                                            })
                                                        }
                                                        className="flex min-h-11 sm:min-h-9 items-center gap-2 text-xs font-bold text-zinc-300 cursor-pointer"
                                                    >
                                                        <ArrowDownCircle aria-hidden="true" className="h-4 w-4" />
                                                        Rebaixar para Membro
                                                    </DropdownMenuItem>
                                                ))}
                                            {permissions.canTransferOwnership && (
                                                <DropdownMenuItem
                                                    onClick={() =>
                                                        setMemberToTransfer({
                                                            userId: m.userId,
                                                            name: m.name,
                                                            image: m.image,
                                                            role: m.role,
                                                            level: m.level,
                                                        })
                                                    }
                                                    className="flex min-h-11 sm:min-h-9 items-center gap-2 text-xs font-bold text-amber-300 focus:bg-amber-500/15 focus:text-amber-200 cursor-pointer"
                                                >
                                                    <Crown aria-hidden="true" className="h-4 w-4" />
                                                    Transferir Posse
                                                </DropdownMenuItem>
                                            )}
                                            {permissions.canKick && (
                                                <DropdownMenuItem
                                                    onClick={() =>
                                                        setMemberToKick({
                                                            userId: m.userId,
                                                            name: m.name,
                                                            image: m.image,
                                                            role: m.role,
                                                            level: m.level,
                                                        })
                                                    }
                                                    className="flex min-h-11 sm:min-h-9 items-center gap-2 text-xs font-bold text-rose-400 focus:bg-rose-500/15 focus:text-rose-300 cursor-pointer"
                                                >
                                                    <UserMinus aria-hidden="true" className="h-4 w-4" />
                                                    Expulsar da Guilda
                                                </DropdownMenuItem>
                                            )}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Modal de Confirmação de Alteração de Cargo (Promover / Rebaixar) */}
            <Dialog
                open={!!memberToChangeRole}
                onOpenChange={(open) => !open && !isChangingRole && setMemberToChangeRole(null)}
            >
                <DialogContent className="border border-primary/50 bg-zinc-950/95 p-6 overscroll-contain shadow-[0_0_50px_var(--theme-glow)] backdrop-blur-2xl sm:max-w-md">
                    <DialogHeader className="space-y-3 text-left">
                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/50 bg-primary/15 text-theme-primary shadow-[0_0_20px_var(--theme-glow)]">
                                {memberToChangeRole?.newRole === "LEADER" ? (
                                    <ArrowUpCircle aria-hidden="true" className="h-6 w-6 text-amber-400" />
                                ) : (
                                    <ArrowDownCircle aria-hidden="true" className="h-6 w-6 text-zinc-300" />
                                )}
                            </div>
                            <div>
                                <DialogTitle className="text-lg font-black uppercase tracking-wider text-white">
                                    {memberToChangeRole?.newRole === "LEADER"
                                        ? "Promover a Líder"
                                        : "Rebaixar para Membro"}
                                </DialogTitle>
                                <span className="text-xs font-bold text-zinc-400 uppercase tracking-widest">
                                    Confirmação de Cargo
                                </span>
                            </div>
                        </div>
                        <DialogDescription className="text-xs text-zinc-300 leading-relaxed pt-1">
                            {memberToChangeRole?.newRole === "LEADER" ? (
                                <>
                                    <strong className="text-white font-bold">{memberToChangeRole.name}</strong> passará a poder editar informações da guilda, equipar cosméticos e gerenciar membros.
                                </>
                            ) : (
                                <>
                                    <strong className="text-white font-bold">{memberToChangeRole?.name}</strong> perderá permissões administrativas e voltará ao cargo de Membro.
                                </>
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    {memberToChangeRole && (
                        <div className="flex items-center gap-3 rounded-xl border border-zinc-800/90 bg-zinc-900/70 p-3.5 my-2">
                            <div className="relative h-12 w-12 shrink-0 rounded-xl overflow-hidden border border-zinc-700 bg-zinc-800">
                                {memberToChangeRole.image && !failedAvatars[`${memberToChangeRole.userId}:${memberToChangeRole.image}`] ? (
                                    <Image
                                        src={memberToChangeRole.image}
                                        alt={memberToChangeRole.name}
                                        fill
                                        sizes="48px"
                                        onError={() => markAvatarFailed(`${memberToChangeRole.userId}:${memberToChangeRole.image}`)}
                                        className="object-cover"
                                    />
                                ) : (
                                    <div className="flex h-full w-full items-center justify-center bg-zinc-800 text-sm font-black text-zinc-400">
                                        {memberToChangeRole.name.slice(0, 2).toUpperCase()}
                                    </div>
                                )}
                                <div className="absolute bottom-0 right-0 bg-zinc-950/90 px-1 py-0.5 text-xs leading-none font-black text-amber-400 border-t border-l border-zinc-800 tabular-nums">
                                    Nv{memberToChangeRole.level}
                                </div>
                            </div>
                            <div className="flex flex-col min-w-0">
                                <span className="text-sm font-black text-white truncate">
                                    {memberToChangeRole.name}
                                </span>
                                <span className="text-xs text-zinc-400">
                                    {memberToChangeRole.role === "LEADER" ? "Líder" : "Membro"} →{" "}
                                    <strong className="text-white">
                                        {memberToChangeRole.newRole === "LEADER" ? "Líder" : "Membro"}
                                    </strong>
                                </span>
                            </div>
                        </div>
                    )}

                    <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                        <button
                            type="button"
                            disabled={isChangingRole}
                            onClick={() => setMemberToChangeRole(null)}
                            className="min-h-11 sm:min-h-10 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs font-bold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors disabled:opacity-50"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            disabled={isChangingRole}
                            onClick={handleConfirmRoleChange}
                            className="no-theme flex min-h-11 sm:min-h-10 items-center justify-center gap-2 rounded-xl border border-primary bg-primary px-5 py-2.5 text-xs font-black uppercase tracking-wider text-primary-foreground shadow-[0_0_15px_var(--theme-glow)] hover:brightness-110 transition-[filter,transform] active:scale-95 disabled:opacity-50"
                        >
                            {isChangingRole ? (
                                <>
                                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                                    {memberToChangeRole?.newRole === "LEADER" ? "Promovendo…" : "Rebaixando…"}
                                </>
                            ) : memberToChangeRole?.newRole === "LEADER" ? (
                                <>
                                    <ArrowUpCircle aria-hidden="true" className="h-4 w-4" />
                                    Confirmar Promoção
                                </>
                            ) : (
                                <>
                                    <ArrowDownCircle aria-hidden="true" className="h-4 w-4" />
                                    Confirmar Rebaixamento
                                </>
                            )}
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Cyberpunk Modal de Confirmação de Expulsão */}
            <Dialog open={!!memberToKick} onOpenChange={(open) => !open && !isKicking && setMemberToKick(null)}>
                <DialogContent className="border border-rose-500/50 bg-zinc-950/95 p-6 overscroll-contain shadow-[0_0_50px_rgba(244,63,94,0.3)] backdrop-blur-2xl sm:max-w-md">
                    <DialogHeader className="space-y-3 text-left">
                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/50 bg-rose-500/15 text-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.35)]">
                                <UserMinus aria-hidden="true" className="h-6 w-6" />
                            </div>
                            <div>
                                <DialogTitle className="text-lg font-black uppercase tracking-wider text-white">
                                    Expulsar Membro
                                </DialogTitle>
                                <span className="text-xs font-bold text-rose-400 uppercase tracking-widest">
                                    Ação Destrutiva Irreversível
                                </span>
                            </div>
                        </div>
                        <DialogDescription className="text-xs text-zinc-300 leading-relaxed pt-1">
                            Você está prestes a remover este jogador do esquadrão. Ele perderá o acesso imediato à sede da guilda, sorteios do Randomizer e histórico de conquistas compartilhadas.
                        </DialogDescription>
                    </DialogHeader>

                    {memberToKick && (
                        <div className="flex items-center gap-3 rounded-xl border border-zinc-800/90 bg-zinc-900/70 p-3.5 my-2">
                            <div className="relative h-12 w-12 shrink-0 rounded-xl overflow-hidden border border-zinc-700 bg-zinc-800">
                                {memberToKick.image && !failedAvatars[`${memberToKick.userId}:${memberToKick.image}`] ? (
                                    <Image
                                        src={memberToKick.image}
                                        alt={memberToKick.name}
                                        fill
                                        sizes="48px"
                                        onError={() => markAvatarFailed(`${memberToKick.userId}:${memberToKick.image}`)}
                                        className="object-cover"
                                    />
                                ) : (
                                    <div className="flex h-full w-full items-center justify-center bg-zinc-800 text-sm font-black text-zinc-400">
                                        {memberToKick.name.slice(0, 2).toUpperCase()}
                                    </div>
                                )}
                                <div className="absolute bottom-0 right-0 bg-zinc-950/90 px-1 py-0.5 text-xs leading-none font-black text-amber-400 border-t border-l border-zinc-800 tabular-nums">
                                    Nv{memberToKick.level}
                                </div>
                            </div>
                            <div className="flex flex-col min-w-0">
                                <span className="text-sm font-black text-white truncate">
                                    {memberToKick.name}
                                </span>
                                <span className="text-xs text-zinc-400">
                                    Cargo Atual: {memberToKick.role === "LEADER" ? "Líder" : "Membro"}
                                </span>
                            </div>
                        </div>
                    )}

                    <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                        <button
                            type="button"
                            disabled={isKicking}
                            onClick={() => setMemberToKick(null)}
                            className="min-h-11 sm:min-h-10 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs font-bold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors disabled:opacity-50"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            disabled={isKicking}
                            onClick={handleConfirmKick}
                            className="flex min-h-11 sm:min-h-10 items-center justify-center gap-2 rounded-xl border border-rose-500/80 bg-rose-600/30 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-rose-200 hover:bg-rose-600 hover:text-white shadow-[0_0_20px_rgba(244,63,94,0.4)] transition-[background-color,color,transform] active:scale-95 disabled:opacity-50"
                        >
                            {isKicking ? (
                                <>
                                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                                    Expulsando…
                                </>
                            ) : (
                                <>
                                    <UserMinus aria-hidden="true" className="h-4 w-4" />
                                    Sim, Expulsar Membro
                                </>
                            )}
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal de Confirmação de Transferência de Posse */}
            <Dialog
                open={!!memberToTransfer}
                onOpenChange={(open) => !open && !isTransferring && setMemberToTransfer(null)}
            >
                <DialogContent className="border border-amber-500/50 bg-zinc-950/95 p-6 overscroll-contain shadow-[0_0_50px_rgba(245,158,11,0.25)] backdrop-blur-2xl sm:max-w-md">
                    <DialogHeader className="space-y-3 text-left">
                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/50 bg-amber-500/15 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.3)]">
                                <Crown aria-hidden="true" className="h-6 w-6" />
                            </div>
                            <div>
                                <DialogTitle className="text-lg font-black uppercase tracking-wider text-white">
                                    Transferir Posse
                                </DialogTitle>
                                <span className="text-xs font-bold text-amber-400 uppercase tracking-widest">
                                    Novo Fundador da Guilda
                                </span>
                            </div>
                        </div>
                        <DialogDescription className="text-xs text-zinc-300 leading-relaxed pt-1">
                            Você está prestes a transferir a posse de <strong className="text-white font-bold">{guild.name}</strong>. O novo fundador será promovido a Líder e você permanecerá como co-líder.
                        </DialogDescription>
                    </DialogHeader>

                    {memberToTransfer && (
                        <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-zinc-900/70 p-3.5 my-2">
                            <div className="relative h-12 w-12 shrink-0 rounded-xl overflow-hidden border border-amber-500/40 bg-zinc-800">
                                {memberToTransfer.image && !failedAvatars[`${memberToTransfer.userId}:${memberToTransfer.image}`] ? (
                                    <Image
                                        src={memberToTransfer.image}
                                        alt={memberToTransfer.name}
                                        fill
                                        sizes="48px"
                                        onError={() => markAvatarFailed(`${memberToTransfer.userId}:${memberToTransfer.image}`)}
                                        className="object-cover"
                                    />
                                ) : (
                                    <div className="flex h-full w-full items-center justify-center bg-zinc-800 text-sm font-black text-zinc-400">
                                        {memberToTransfer.name.slice(0, 2).toUpperCase()}
                                    </div>
                                )}
                                <div className="absolute bottom-0 right-0 bg-zinc-950/90 px-1 text-xs font-black text-amber-400 border-t border-l border-zinc-800 tabular-nums">
                                    Nv{memberToTransfer.level}
                                </div>
                            </div>
                            <div className="flex flex-col min-w-0">
                                <span className="text-sm font-black text-white truncate">
                                    {memberToTransfer.name}
                                </span>
                                <span className="text-xs text-zinc-400">
                                    Cargo Atual: {memberToTransfer.role === "LEADER" ? "Líder" : "Membro"}
                                </span>
                            </div>
                        </div>
                    )}

                    <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                        <button
                            type="button"
                            disabled={isTransferring}
                            onClick={() => setMemberToTransfer(null)}
                            className="min-h-11 sm:min-h-10 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs font-bold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors disabled:opacity-50"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            disabled={isTransferring}
                            onClick={handleConfirmTransfer}
                            className="flex min-h-11 sm:min-h-10 items-center justify-center gap-2 rounded-xl border border-amber-500/80 bg-amber-600/30 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-amber-100 hover:bg-amber-600 hover:text-white shadow-[0_0_20px_rgba(245,158,11,0.35)] transition-[background-color,color,transform] active:scale-95 disabled:opacity-50"
                        >
                            {isTransferring ? (
                                <>
                                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                                    Transferindo…
                                </>
                            ) : (
                                <>
                                    <Crown aria-hidden="true" className="h-4 w-4" />
                                    Confirmar Transferência
                                </>
                            )}
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
