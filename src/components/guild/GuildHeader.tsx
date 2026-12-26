"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import {
    Shield,
    Crown,
    Copy,
    Check,
    Settings,
    LogOut,
    Sparkles,
    Trophy,
    Dices,
    Users,
    Gamepad2,
    Swords,
    ShieldCheck,
    Flame,
    Skull,
    Radio,
    Moon,
    Hourglass,
    Compass,
    Atom,
    Sun,
    Scroll,
    Loader2,
} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { type ActiveGuildDetailsDTO, leaveGuild } from "@/app/lib/guild-actions";
import { GuildSettingsModal } from "./GuildSettingsModal";
import { GuildStatusBanner } from "./GuildStatusBanner";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { getGuildLevelProgress } from "@/lib/guild-xp-engine";
import { resolveGuildCosmetic } from "@/lib/constants/guild-rewards";
import { BannerFxOverlay } from "@/components/profile/banner-fx-overlay";
import { canLeaveGuildButton } from "@/lib/guild-governance";
import { copyTextSafely } from "@/lib/guild-client-ux";

interface GuildHeaderProps {
    guild: ActiveGuildDetailsDTO;
    stats: {
        totalCompletedGames: number;
        totalPools: number;
        totalPlatinums: number;
        /** @deprecated Use totalPlatinums. */
        totalHoursPlayed?: number;
        totalMembers: number;
    };
}

export function GuildHeader({ guild, stats }: GuildHeaderProps) {
    const router = useRouter();
    const isLeader = guild.myRole === "LEADER";
    const canLeave = canLeaveGuildButton({ isOwner: guild.isOwner });
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [copied, setCopied] = useState(false);
    const [copyError, setCopyError] = useState<string | null>(null);
    const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [isLeaving, setIsLeaving] = useState(false);
    const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
    const [leaveError, setLeaveError] = useState<string | null>(null);
    const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);
    const settingsSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (copyTimeoutRef.current) {
                clearTimeout(copyTimeoutRef.current);
                copyTimeoutRef.current = null;
            }
            if (settingsSuccessTimerRef.current) {
                clearTimeout(settingsSuccessTimerRef.current);
                settingsSuccessTimerRef.current = null;
            }
        };
    }, []);

    const handleSettingsSaved = (message: string) => {
        if (settingsSuccessTimerRef.current) clearTimeout(settingsSuccessTimerRef.current);
        setSettingsSuccess(message);
        settingsSuccessTimerRef.current = setTimeout(() => {
            setSettingsSuccess(null);
            settingsSuccessTimerRef.current = null;
        }, 3500);
    };


    // XP calculation via guild engine (adapted to active members)
    const activeMembers = Math.max(2, guild.members.filter((m) => m.isActive).length);
    const { nextLevelXP, progressPercentage, xpInCurrentLevel, xpNeededForNext, isMaxLevel } =
        getGuildLevelProgress(guild.xpPoints, guild.level, activeMembers);

    // Find equipped cosmetics strictly enforcing unlock level
    const bannerItem = resolveGuildCosmetic("BANNER", guild.equippedBanner, {
        guildLevel: guild.level,
        fallbackToUnlocked: true,
    });

    const emblemItem = resolveGuildCosmetic("EMBLEM", guild.equippedEmblem, {
        guildLevel: guild.level,
    });

    const titleItem = resolveGuildCosmetic("TITLE", guild.equippedTitle, {
        guildLevel: guild.level,
    });

    const renderTitleIcon = (iconName?: string, className = "h-4 w-4") => {
        switch (iconName) {
            case "Radio":
                return <Radio aria-hidden="true" className={cn(className, "text-emerald-400 shrink-0 animate-pulse motion-reduce:animate-none")} />;
            case "Moon":
                return <Moon aria-hidden="true" className={cn(className, "text-rose-400 shrink-0")} />;
            case "Hourglass":
                return <Hourglass aria-hidden="true" className={cn(className, "text-cyan-400 shrink-0")} />;
            case "Flame":
                return <Flame aria-hidden="true" className={cn(className, "text-orange-400 shrink-0")} />;
            case "Compass":
                return <Compass aria-hidden="true" className={cn(className, "text-amber-400 shrink-0")} />;
            case "Atom":
                return <Atom aria-hidden="true" className={cn(className, "text-cyan-400 shrink-0 animate-pulse motion-reduce:animate-none")} />;
            case "Sun":
                return <Sun aria-hidden="true" className={cn(className, "text-amber-400 shrink-0 animate-pulse motion-reduce:animate-none")} />;
            default:
                return <Scroll aria-hidden="true" className={cn(className, "text-amber-400 shrink-0")} />;
        }
    };

    const renderEmblemIcon = (iconName?: string, className = "h-10 w-10 sm:h-12 sm:w-12") => {
        switch (iconName) {
            case "Shield":
                return <Shield aria-hidden="true" className={cn(className, "drop-shadow-[0_0_12px_var(--theme-glow)]")} />;
            case "Swords":
                return <Swords aria-hidden="true" className={cn(className, "drop-shadow-[0_0_12px_var(--theme-glow)]")} />;
            case "Gamepad2":
                return <Gamepad2 aria-hidden="true" className={cn(className, "drop-shadow-[0_0_12px_#f59e0b]")} />;
            case "ShieldCheck":
                return <ShieldCheck aria-hidden="true" className={cn(className, "drop-shadow-[0_0_12px_#06b6d4]")} />;
            case "Flame":
                return <Flame aria-hidden="true" className={cn(className, "drop-shadow-[0_0_12px_#f43f5e]")} />;
            case "Crown":
                return <Crown aria-hidden="true" className={cn(className, "drop-shadow-[0_0_12px_#fbbf24]")} />;
            case "Skull":
                return <Skull aria-hidden="true" className={cn(className, "drop-shadow-[0_0_12px_#a855f7]")} />;
            default:
                return <Shield aria-hidden="true" className={cn(className, "drop-shadow-[0_0_12px_var(--theme-glow)]")} />;
        }
    };

    const handleCopyInvite = async () => {
        if (copyTimeoutRef.current) {
            clearTimeout(copyTimeoutRef.current);
            copyTimeoutRef.current = null;
        }
        const url = `${window.location.origin}/invite/${guild.inviteCode}`;
        const result = await copyTextSafely(
            url,
            typeof navigator !== "undefined" ? navigator.clipboard : null
        );

        if (result.ok) {
            setCopyError(null);
            setCopied(true);
            copyTimeoutRef.current = setTimeout(() => {
                setCopied(false);
                copyTimeoutRef.current = null;
            }, 2500);
            return;
        }

        setCopied(false);
        setCopyError("Não foi possível copiar o link. Selecione o código acima.");
        copyTimeoutRef.current = setTimeout(() => {
            setCopyError(null);
            copyTimeoutRef.current = null;
        }, 4500);
    };

    const handleConfirmLeave = async () => {
        setIsLeaving(true);
        setLeaveError(null);
        try {
            const res = await leaveGuild(guild.id);
            if (!res.success) {
                setLeaveError(res.error || "Erro ao sair da guilda.");
                setIsLeaving(false);
                return;
            }
            setIsLeaveModalOpen(false);
            router.push("/guild");
            router.refresh();
        } catch {
            setLeaveError("Falha na comunicação com o servidor.");
            setIsLeaving(false);
        }
    };

    return (
        <div className="flex flex-col gap-6 sm:gap-8">
            {/* 1. HERO BANNER & GUILD IDENTITY */}
            <div className="relative overflow-hidden rounded-3xl border border-theme bg-theme-card/90 p-5 sm:p-8 backdrop-blur-xl shadow-2xl">
                {/* Custom Guild Banner Background (if equipped) */}
                {bannerItem?.assetUrl && (
                    <div className="absolute inset-0 z-0">
                        <Image
                            src={bannerItem.assetUrl}
                            alt="Guild Banner"
                            fill
                            priority
                            unoptimized
                            className="object-cover opacity-35 filter blur-[0.5px] scale-105 transition-[opacity,transform] duration-700"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />
                        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-transparent to-black/80" />
                        <BannerFxOverlay effectType={bannerItem.effectType} bannerId={bannerItem.id} />
                    </div>
                )}

                {/* Ambient Glow Orbs */}
                <div className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-primary/20 blur-[120px]" />
                <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-secondary/15 blur-[100px]" />

                {/* 2-Row Hero Layout: Row 1 (Identity 8 cols + Invite & Actions 4 cols) | Row 2 (Full-width XP Progress) */}
                <div className="relative z-10 flex flex-col gap-4 sm:gap-5">
                    {/* ROW 1 */}
                    <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 lg:items-stretch">
                        {/* COLUMN 1: Guild Crest & Name (8 cols) */}
                        <div className="flex items-center gap-3 sm:gap-5 lg:gap-6 rounded-2xl border border-theme/40 bg-theme-card/85 p-4 sm:p-5 backdrop-blur-md shadow-xl lg:col-span-8 min-w-0 overflow-hidden">
                            {/* Emblem Crest */}
                            {emblemItem?.assetUrl ? (
                                <div className="relative flex h-16 w-16 sm:h-24 sm:w-24 lg:h-28 lg:w-28 shrink-0 items-center justify-center transition-transform hover:scale-105">
                                    <div className={cn(
                                        "pointer-events-none absolute inset-0 rounded-full blur-xl sm:blur-2xl animate-pulse motion-reduce:animate-none",
                                        emblemItem.id === "guild-emblem-5" ? "bg-cyan-500/35" : "bg-amber-500/30"
                                    )} />
                                    <Image
                                        src={emblemItem.assetUrl}
                                        alt={emblemItem.name}
                                        fill
                                        unoptimized
                                        sizes="(max-width: 640px) 64px, (max-width: 1024px) 96px, 112px"
                                        className={cn(
                                            "object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.95)]",
                                            emblemItem.id === "guild-emblem-5"
                                                ? "drop-shadow-[0_0_20px_rgba(6,182,212,0.6)]"
                                                : "drop-shadow-[0_0_16px_rgba(245,158,11,0.5)]"
                                        )}
                                    />
                                    <div className="absolute -bottom-1 -right-1 flex items-center gap-1 rounded-full border border-amber-400/80 bg-zinc-950/95 px-2 py-0.5 text-xs font-black text-amber-400 shadow-xl z-10 backdrop-blur-md tabular-nums">
                                        <Crown aria-hidden="true" className="h-3 w-3" /> Nv {guild.level}
                                    </div>
                                </div>
                            ) : (
                                <div className={cn(
                                    "relative flex h-16 w-16 sm:h-24 sm:w-24 shrink-0 items-center justify-center rounded-2xl border-2 bg-gradient-to-br from-zinc-900/90 via-zinc-950 to-black text-theme-primary shadow-2xl backdrop-blur-md",
                                    emblemItem?.cssClass || "border-primary/60 text-theme-primary shadow-[0_0_25px_var(--theme-glow)]"
                                )}>
                                    {renderEmblemIcon(emblemItem?.icon, "h-8 w-8 sm:h-12 sm:w-12")}
                                    <div className="absolute -bottom-1 -right-1 flex items-center gap-1 rounded-full border border-amber-400/60 bg-zinc-950 px-2 py-0.5 text-xs font-black text-amber-400 shadow-md z-10 tabular-nums">
                                        <Crown aria-hidden="true" className="h-3 w-3" /> Nv {guild.level}
                                    </div>
                                </div>
                            )}

                            {/* Guild Title & Description */}
                            <div className="flex flex-col gap-1 sm:gap-2 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                    <h2 className="text-[clamp(1.25rem,2.4vw,2.25rem)] font-black tracking-tight text-white drop-shadow-[0_4px_16px_rgba(0,0,0,1)] uppercase break-words [overflow-wrap:anywhere] leading-tight">
                                        {guild.name}
                                    </h2>
                                </div>

                                {guild.equippedTitle && (
                                    <div className="pt-0.5 max-w-full">
                                        <span className={cn(
                                            "inline-flex items-center gap-1 sm:gap-1.5 rounded-xl border px-2.5 sm:px-3 py-1 text-xs md:text-sm font-black uppercase tracking-wider shadow-lg backdrop-blur-md transition-colors duration-300 max-w-full truncate",
                                            titleItem?.cssClass || "border-primary/60 bg-primary/20 text-theme-primary shadow-[0_0_15px_var(--theme-glow)]"
                                        )}>
                                            {renderTitleIcon(titleItem?.icon, "h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0")}
                                            <span className="drop-shadow-sm truncate">{guild.equippedTitle}</span>
                                        </span>
                                    </div>
                                )}

                                {guild.description && (
                                    <p className="text-xs sm:text-sm text-zinc-300 line-clamp-2 leading-relaxed pt-0.5">
                                        {guild.description}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* COLUMN 2: Invite Widget & Actions (4 cols) */}
                        <div className="flex flex-col justify-center lg:col-span-4">
                            <div className="flex h-full flex-col justify-between gap-3 rounded-2xl border border-theme/40 bg-theme-card/85 p-4 sm:p-5 shadow-xl backdrop-blur-md">
                                {/* Invite Code Row */}
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex flex-col min-w-0">
                                        <span className="text-xs font-black uppercase tracking-widest text-zinc-400">
                                            Código de Convite
                                        </span>
                                        <span className="font-mono text-sm sm:text-base font-black text-amber-400 tracking-wider truncate">
                                            {guild.inviteCode}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleCopyInvite}
                                        className="shrink-0 flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800/90 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-theme-primary hover:text-white transition-[border-color,color,transform] active:scale-95 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                                        title="Copiar link de convite"
                                    >
                                        {copied ? (
                                            <>
                                                <Check aria-hidden="true" className="h-3.5 w-3.5 text-emerald-400" />
                                                <span className="text-emerald-400 font-bold">Copiado!</span>
                                            </>
                                        ) : (
                                            <>
                                                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                                                <span>Copiar</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                                <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                                    {copied ? "Link de convite copiado para a área de transferência." : ""}
                                </span>
                                {copyError && (
                                    <p
                                        role="alert"
                                        className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-bold text-amber-300"
                                    >
                                        {copyError}
                                    </p>
                                )}

                                {/* Actions Buttons */}
                                {(isLeader || canLeave) && (
                                    <div className="flex flex-col gap-2">
                                        {isLeader && (
                                            <button
                                                type="button"
                                                onClick={() => setIsSettingsOpen(true)}
                                                className="flex min-h-11 sm:min-h-9 items-center justify-center gap-2 rounded-xl border border-primary/50 bg-primary/20 py-2 px-3 text-xs font-black uppercase tracking-wider text-white hover:bg-primary/35 transition-[background-color,transform] shadow-[0_0_15px_var(--theme-glow)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                                            >
                                                <Settings aria-hidden="true" className="h-3.5 w-3.5 text-theme-primary" />
                                                <span>Editar Informações</span>
                                            </button>
                                        )}
                                        {canLeave && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setLeaveError(null);
                                                    setIsLeaveModalOpen(true);
                                                }}
                                                className="flex min-h-11 sm:min-h-9 items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-950/40 py-2 px-3 text-xs font-black uppercase tracking-wider text-red-300 hover:bg-red-900/60 transition-[background-color,transform] shadow-sm active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                                            >
                                                <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                                                <span>Sair da Guilda</span>
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* ROW 2: Full-width Guild XP Progress */}
                    <div className="flex flex-col gap-2 rounded-2xl border border-theme/40 bg-theme-card/85 p-4 sm:p-5 shadow-xl backdrop-blur-md">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-black tracking-wider uppercase">
                            <span className="text-zinc-300 drop-shadow-sm flex items-center gap-1.5">
                                <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-theme-primary" />
                                Progresso da Guilda
                            </span>
                            <span className="text-theme-primary font-black drop-shadow-sm font-mono tabular-nums">
                                {isMaxLevel
                                    ? `Nível Máximo (${guild.level}) • ${guild.xpPoints.toLocaleString("pt-BR")} XP (100%)`
                                    : `Nível ${guild.level} • ${xpInCurrentLevel.toLocaleString("pt-BR")} / ${xpNeededForNext.toLocaleString("pt-BR")} XP neste nível (${progressPercentage}%)`}
                            </span>
                        </div>
                        <div className="themed-progress-track h-3.5 w-full overflow-hidden rounded-full p-0.5">
                            <div
                                className="themed-progress-fill h-full rounded-full transition-[width] duration-700"
                                style={{ width: `${progressPercentage}%` }}
                            />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold text-zinc-400 tabular-nums">
                            <span>Total acumulado: {guild.xpPoints.toLocaleString("pt-BR")} XP</span>
                            <span>
                                {isMaxLevel
                                    ? "Nível máximo atingido"
                                    : `Faltam ${Math.max(0, nextLevelXP - guild.xpPoints).toLocaleString("pt-BR")} XP para o Nível ${guild.level + 1}`}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {settingsSuccess && (
                <GuildStatusBanner
                    message={settingsSuccess}
                    onDismiss={() => setSettingsSuccess(null)}
                    dismissLabel="Fechar aviso de configurações salvas"
                />
            )}

            {/* 2. CONSOLIDATED STATS GRID (Dual-Paradigm: 4x1 Desktop, 2x2 Mobile) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {/* Stat 1: Games Completed */}
                <div className="rounded-2xl border border-theme/40 bg-theme-card/85 p-5 sm:p-6 backdrop-blur-md flex items-center gap-4 shadow-lg hover:border-theme/60 transition-colors">
                    <div className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 shadow-[0_0_18px_rgba(16,185,129,0.25)]">
                        <Gamepad2 aria-hidden="true" className="h-6 w-6 sm:h-7 sm:w-7" />
                    </div>
                    <div className="flex flex-col min-w-0">
                        <span className="text-xs font-black uppercase tracking-wider text-zinc-400">
                            Jogos Zerados
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-white tabular-nums">
                            {stats.totalCompletedGames}
                        </span>
                    </div>
                </div>

                {/* Stat 2: Pools Closed */}
                <div className="rounded-2xl border border-theme/40 bg-theme-card/85 p-5 sm:p-6 backdrop-blur-md flex items-center gap-4 shadow-lg hover:border-theme/60 transition-colors">
                    <div className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl border border-primary/40 bg-primary/15 text-theme-primary shadow-[0_0_18px_var(--theme-glow)]">
                        <Dices aria-hidden="true" className="h-6 w-6 sm:h-7 sm:w-7" />
                    </div>
                    <div className="flex flex-col min-w-0">
                        <span className="text-xs font-black uppercase tracking-wider text-zinc-400">
                            Potes da Guilda
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-white tabular-nums">
                            {stats.totalPools}
                        </span>
                    </div>
                </div>

                {/* Stat 3: Members Active */}
                <div className="rounded-2xl border border-theme/40 bg-theme-card/85 p-5 sm:p-6 backdrop-blur-md flex items-center gap-4 shadow-lg hover:border-theme/60 transition-colors">
                    <div className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl border border-secondary/40 bg-secondary/15 text-secondary shadow-[0_0_18px_rgba(var(--theme-secondary-rgb),0.25)]">
                        <Users aria-hidden="true" className="h-6 w-6 sm:h-7 sm:w-7" />
                    </div>
                    <div className="flex flex-col min-w-0">
                        <span className="text-xs font-black uppercase tracking-wider text-zinc-400">
                            Membros Ativos
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-white tabular-nums">
                            {guild.activeMemberCount} <span className="text-sm font-normal text-zinc-500">/ {guild.memberCount}</span>
                        </span>
                    </div>
                </div>

                {/* Stat 4: Total Platinums */}
                <div className="rounded-2xl border border-theme/40 bg-theme-card/85 p-5 sm:p-6 backdrop-blur-md flex items-center gap-4 shadow-lg hover:border-theme/60 transition-colors">
                    <div className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/15 text-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.25)]">
                        <Trophy aria-hidden="true" className="h-6 w-6 sm:h-7 sm:w-7" />
                    </div>
                    <div className="flex flex-col min-w-0">
                        <span className="text-xs font-black uppercase tracking-wider text-zinc-400">
                            Platinas do Grupo
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-white tabular-nums">
                            {stats.totalPlatinums}
                        </span>
                    </div>
                </div>
            </div>

            {/* Guild Settings Modal */}
            <GuildSettingsModal
                guild={guild}
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                onSaved={handleSettingsSaved}
            />

            {/* Cyberpunk Leave Guild Modal */}
            <Dialog open={isLeaveModalOpen} onOpenChange={(open) => !open && !isLeaving && setIsLeaveModalOpen(false)}>
                <DialogContent className="border border-rose-500/50 bg-zinc-950/95 p-6 overscroll-contain shadow-[0_0_50px_rgba(244,63,94,0.3)] backdrop-blur-2xl sm:max-w-md">
                    <DialogHeader className="space-y-3 text-left">
                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/50 bg-rose-500/15 text-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.35)]">
                                <LogOut aria-hidden="true" className="h-6 w-6" />
                            </div>
                            <div>
                                <DialogTitle className="text-lg font-black uppercase tracking-wider text-white">
                                    Sair da Guilda
                                </DialogTitle>
                                <span className="text-xs font-bold text-rose-400 uppercase tracking-widest">
                                    Confirmação de Deserção
                                </span>
                            </div>
                        </div>
                        <DialogDescription className="text-xs text-zinc-300 leading-relaxed pt-1">
                            Você está prestes a abandonar <strong className="text-white font-bold">{guild.name}</strong>. Ao sair, você perderá acesso imediato ao quartel, sorteios ativos no Randomizer e benefícios compartilhados.
                        </DialogDescription>
                    </DialogHeader>

                    {leaveError && (
                        <div
                            role="alert"
                            className="rounded-xl border border-rose-500/50 bg-rose-500/10 p-3 text-xs font-bold text-rose-300"
                        >
                            {leaveError}
                        </div>
                    )}

                    <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                        <button
                            type="button"
                            disabled={isLeaving}
                            onClick={() => setIsLeaveModalOpen(false)}
                            className="min-h-11 sm:min-h-10 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs font-bold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors disabled:opacity-50"
                        >
                            Permanecer no Esquadrão
                        </button>
                        <button
                            type="button"
                            disabled={isLeaving}
                            onClick={handleConfirmLeave}
                            className="flex min-h-11 sm:min-h-10 items-center justify-center gap-2 rounded-xl border border-rose-500/80 bg-rose-600/30 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-rose-200 hover:bg-rose-600 hover:text-white shadow-[0_0_20px_rgba(244,63,94,0.4)] transition-[background-color,color,transform] active:scale-95 disabled:opacity-50"
                        >
                            {isLeaving ? (
                                <>
                                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                                    Abandonando…
                                </>
                            ) : (
                                <>
                                    <LogOut aria-hidden="true" className="h-4 w-4" />
                                    Sim, Sair da Guilda
                                </>
                            )}
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
