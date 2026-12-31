"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
    Shield,
    Crown,
    ChevronRight,
    Sparkles,
    Swords,
    Gamepad2,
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
} from "lucide-react";
import { type ActiveGuildDetailsDTO } from "@/app/lib/guild-actions";
import { getGuildLevelProgress } from "@/lib/guild-xp-engine";
import { GUILD_REWARDS_CATALOG } from "@/lib/constants/guild-rewards";
import { BannerFxOverlay } from "@/components/profile/banner-fx-overlay";
import { GuildMascotCompanion } from "@/components/guild/GuildMascotCompanion";
import { cn } from "@/lib/utils";

export interface GuildDashboardWidgetProps {
    guild: ActiveGuildDetailsDTO;
    stats?: {
        totalCompletedGames: number;
        totalPools: number;
        totalPlatinums?: number;
        /** @deprecated Use totalPlatinums. Mantido por compatibilidade com M2. */
        totalHoursPlayed?: number;
        totalMembers: number;
    } | null;
}

function matchesGuildReward(
    item: (typeof GUILD_REWARDS_CATALOG)[number],
    rawValue: string
): boolean {
    const normalized = rawValue.trim().toLowerCase();
    if (!normalized) return false;
    return (
        item.id.toLowerCase() === normalized ||
        item.name.toLowerCase() === normalized ||
        (item.assetUrl?.toLowerCase() ?? "") === normalized
    );
}

export function GuildDashboardWidget({ guild, stats }: GuildDashboardWidgetProps) {
    const [bannerError, setBannerError] = useState(false);

    const activeMembers = Math.max(
        2,
        guild.members?.filter((m) => m.isActive).length || guild.activeMemberCount || 2
    );
    const { currentLevelXP, nextLevelXP, progressPercentage } = getGuildLevelProgress(
        guild.xpPoints,
        guild.level,
        activeMembers
    );

    const bannerItem = guild.equippedBanner
        ? GUILD_REWARDS_CATALOG.find(
              (r) => r.type === "BANNER" && matchesGuildReward(r, guild.equippedBanner!)
          ) ?? null
        : GUILD_REWARDS_CATALOG.find((r) => r.type === "BANNER" && r.level <= guild.level) ?? null;

    const emblemItem = guild.equippedEmblem
        ? GUILD_REWARDS_CATALOG.find(
              (r) => r.type === "EMBLEM" && matchesGuildReward(r, guild.equippedEmblem!)
          ) ?? null
        : null;

    const mascotItem = guild.equippedMascot
        ? GUILD_REWARDS_CATALOG.find(
              (r) => r.type === "MASCOT" && matchesGuildReward(r, guild.equippedMascot!)
          ) ?? null
        : GUILD_REWARDS_CATALOG.find((r) => r.type === "MASCOT" && r.level <= guild.level) ?? null;

    const titleItem = guild.equippedTitle
        ? GUILD_REWARDS_CATALOG.find(
              (r) => r.type === "TITLE" && matchesGuildReward(r, guild.equippedTitle!)
          ) ?? null
        : null;

    const totalPlatinums = stats?.totalPlatinums ?? stats?.totalHoursPlayed ?? 0;

    const renderTitleIcon = (iconName?: string, className = "h-4 w-4") => {
        switch (iconName) {
            case "Radio":
                return <Radio className={cn(className, "shrink-0 text-emerald-400")} aria-hidden="true" />;
            case "Moon":
                return <Moon className={cn(className, "shrink-0 text-rose-400")} aria-hidden="true" />;
            case "Hourglass":
                return <Hourglass className={cn(className, "shrink-0 text-cyan-400")} aria-hidden="true" />;
            case "Flame":
                return <Flame className={cn(className, "shrink-0 text-orange-400")} aria-hidden="true" />;
            case "Compass":
                return <Compass className={cn(className, "shrink-0 text-amber-400")} aria-hidden="true" />;
            case "Atom":
                return <Atom className={cn(className, "shrink-0 text-cyan-400")} aria-hidden="true" />;
            case "Sun":
                return <Sun className={cn(className, "shrink-0 text-amber-400")} aria-hidden="true" />;
            default:
                return <Scroll className={cn(className, "shrink-0 text-amber-400")} aria-hidden="true" />;
        }
    };

    const renderEmblemIcon = (iconName?: string, className = "h-10 w-10 sm:h-12 sm:w-12") => {
        switch (iconName) {
            case "Shield":
                return <Shield className={className} aria-hidden="true" />;
            case "Swords":
                return <Swords className={className} aria-hidden="true" />;
            case "Gamepad2":
                return <Gamepad2 className={className} aria-hidden="true" />;
            case "ShieldCheck":
                return <ShieldCheck className={className} aria-hidden="true" />;
            case "Flame":
                return <Flame className={className} aria-hidden="true" />;
            case "Crown":
                return <Crown className={className} aria-hidden="true" />;
            case "Skull":
                return <Skull className={className} aria-hidden="true" />;
            default:
                return <Shield className={className} aria-hidden="true" />;
        }
    };

    return (
        <div
            className={cn(
                "glass-card animate-fade-in-up motion-reduce:animate-none relative flex min-h-[260px] flex-col justify-center rounded-[1.5rem] border border-theme p-4 shadow-2xl sm:p-6 md:min-h-[320px] md:p-8 lg:min-h-[340px]"
            )}
            data-testid="guild-dashboard-widget"
        >
            {/* Clipped background wrapper so Mascot speech bubble stays overflow-visible */}
            <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[1.5rem]">
                <div className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-[rgba(var(--theme-primary-rgb),0.2)] blur-[120px]" />
                <div className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-[rgba(var(--theme-secondary-rgb),0.15)] blur-[120px]" />

                {bannerItem?.assetUrl && !bannerError && (
                    <>
                        <Image
                            src={bannerItem.assetUrl}
                            alt={bannerItem.name || "Banner da Guilda"}
                            fill
                            priority
                            unoptimized
                            onError={() => setBannerError(true)}
                            sizes="100vw"
                            className="object-cover object-center opacity-95 transition-transform duration-700"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/70 via-black/20 to-black/30" />
                        <BannerFxOverlay effectType={bannerItem.effectType} bannerId={bannerItem.id} />
                    </>
                )}
            </div>

            {/* Balanced 3-Column Panoramic Layout (5 - 4 - 3 Grid matching UserProfileWidget) */}
            <div className="relative z-10 grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:items-center">
                {/* Column 1: Guild Emblem & Identity (5 cols) */}
                <div className="flex min-w-0 items-center gap-3.5 rounded-2xl border border-[var(--theme-border)] bg-black/40 p-4 shadow-xl backdrop-blur-md sm:gap-6 sm:p-5 lg:col-span-5">
                    <div className="relative shrink-0">
                        {emblemItem?.assetUrl ? (
                            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center transition-transform hover:scale-105 sm:h-20 sm:w-20 md:h-24 md:w-24">
                                <div
                                    className={cn(
                                        "motion-reduce:animate-none pointer-events-none absolute inset-0 animate-pulse rounded-full blur-xl",
                                        emblemItem.id === "guild-emblem-5"
                                            ? "bg-cyan-500/35"
                                            : "bg-amber-500/30"
                                    )}
                                />
                                <Image
                                    src={emblemItem.assetUrl}
                                    alt={emblemItem.name}
                                    fill
                                    unoptimized
                                    sizes="96px"
                                    className="object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.95)]"
                                />
                                <div className="absolute -right-1 -bottom-1 z-10 flex items-center gap-1 rounded-full border border-amber-400/80 bg-zinc-950/95 px-2 py-0.5 text-xs font-black text-amber-400 tabular-nums shadow-xl backdrop-blur-md">
                                    <Crown className="h-3 w-3 text-amber-400" aria-hidden="true" />
                                    Nv {guild.level}
                                </div>
                            </div>
                        ) : (
                            <div
                                className={cn(
                                    "relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 bg-gradient-to-br from-zinc-900/90 via-zinc-950 to-black text-[var(--theme-primary)] shadow-2xl backdrop-blur-md sm:h-20 sm:w-20 md:h-24 md:w-24",
                                    emblemItem?.cssClass ||
                                        "border-[rgba(var(--theme-primary-rgb),0.6)] text-[var(--theme-primary)] shadow-[0_0_25px_var(--theme-glow)]"
                                )}
                            >
                                {renderEmblemIcon(emblemItem?.icon, "h-8 w-8 sm:h-10 sm:w-10")}
                                <div className="absolute -right-1 -bottom-1 z-10 flex items-center gap-1 rounded-full border border-amber-400/60 bg-zinc-950 px-2 py-0.5 text-xs font-black text-amber-400 tabular-nums shadow-md">
                                    <Crown className="h-3 w-3" aria-hidden="true" />
                                    Nv {guild.level}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-1 sm:gap-2">
                        <h2 className="text-xl leading-tight font-black tracking-tight text-white uppercase drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)] sm:text-2xl">
                            {guild.name}
                        </h2>

                        {guild.equippedTitle && (
                            <div className="max-w-full pt-0.5">
                                <span
                                    className={cn(
                                        "inline-flex max-w-full items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-black tracking-wider uppercase shadow-lg backdrop-blur-md transition-[color,background-color,border-color]",
                                        titleItem?.cssClass ||
                                            "border-[rgba(var(--theme-primary-rgb),0.6)] bg-[rgba(var(--theme-primary-rgb),0.22)] text-[var(--theme-title-accent)] shadow-[0_0_15px_var(--theme-glow)]"
                                    )}
                                >
                                    {renderTitleIcon(titleItem?.icon, "h-3.5 w-3.5 shrink-0")}
                                    <span className="truncate drop-shadow-sm">{guild.equippedTitle}</span>
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Column 2: Featured Guild Mascot Showcase Card (3 cols) */}
                <div className="relative flex flex-col items-center justify-center gap-2 overflow-visible rounded-2xl border border-[var(--theme-border)] bg-black/40 p-3.5 shadow-xl backdrop-blur-md sm:p-4 lg:col-span-3">
                    <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[var(--theme-title-accent)] uppercase drop-shadow-sm">
                        <Sparkles className="h-4 w-4 shrink-0 text-[var(--theme-primary)]" aria-hidden="true" />
                        <span>Mascote da Sede</span>
                        {mascotItem?.gameTag && (
                            <span className="rounded-full border border-[rgba(var(--theme-primary-rgb),0.4)] bg-[rgba(var(--theme-primary-rgb),0.15)] px-2 py-0.5 text-xs font-bold text-[var(--theme-title-accent)]">
                                {mascotItem.gameTag}
                            </span>
                        )}
                    </div>

                    <div className="group relative flex aspect-[3/4] h-44 w-auto flex-col items-center justify-center overflow-visible rounded-2xl border border-[rgba(var(--theme-primary-rgb),0.3)] bg-gradient-to-b from-zinc-950 via-zinc-900/60 to-zinc-950 p-3 shadow-[0_0_25px_var(--theme-glow)] sm:h-48">
                        <div className="pointer-events-none absolute bottom-4 h-12 w-28 rounded-full bg-[rgba(var(--theme-primary-rgb),0.25)] blur-xl transition-colors group-hover:bg-[rgba(var(--theme-primary-rgb),0.4)]" />

                        {mascotItem ? (
                            <div className="relative z-10 flex flex-col items-center justify-center">
                                <GuildMascotCompanion
                                    mascot={mascotItem}
                                    size="sm"
                                    interactive={true}
                                    bubblePosition="top"
                                />
                                <div className="mt-2 flex flex-col items-center">
                                    <span className="text-center text-xs font-black tracking-wider text-white uppercase drop-shadow-md sm:text-sm">
                                        {mascotItem.name}
                                    </span>
                                    <span className="text-center text-xs font-medium text-zinc-400">
                                        Clique para interagir
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="flex aspect-[3/4] h-44 w-auto items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/40 p-4 text-xs font-bold text-zinc-400 uppercase">
                                Nenhum mascote equipado
                            </div>
                        )}
                    </div>
                </div>

                {/* Column 3: Stats Summary & Guild XP Progress (4 cols) */}
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--theme-border)] bg-black/40 p-4 shadow-xl backdrop-blur-md lg:col-span-4">
                    <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs font-black tracking-wider uppercase">
                            <span className="whitespace-nowrap text-zinc-300">XP da Guilda</span>
                            <span className="whitespace-nowrap font-mono font-black text-[var(--theme-title-accent)] tabular-nums">
                                {currentLevelXP.toLocaleString("pt-BR")} / {nextLevelXP.toLocaleString("pt-BR")} XP
                            </span>
                        </div>
                        <div
                            role="progressbar"
                            aria-label="Progresso de XP da Guilda"
                            aria-valuenow={Math.round(progressPercentage)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className="h-3 w-full overflow-hidden rounded-full border border-white/10 bg-zinc-950 p-0.5"
                        >
                            <div
                                className="h-full rounded-full bg-[var(--theme-primary)] shadow-[0_0_12px_var(--theme-glow)] transition-[width] duration-700"
                                style={{ width: `${progressPercentage}%` }}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                        <div className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-white/10 bg-black/40 px-1.5 py-2 text-center shadow-sm">
                            <span className="whitespace-nowrap text-xs font-black tracking-normal text-zinc-400 uppercase">
                                Zerados
                            </span>
                            <span className="whitespace-nowrap text-lg font-black text-white tabular-nums drop-shadow-md sm:text-xl">
                                {stats?.totalCompletedGames ?? 0}
                            </span>
                        </div>

                        <div className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-amber-500/30 bg-black/40 px-1.5 py-2 text-center shadow-sm">
                            <span className="whitespace-nowrap text-xs font-black tracking-normal text-amber-400 uppercase">
                                Platinas
                            </span>
                            <span className="whitespace-nowrap text-lg font-black text-amber-300 tabular-nums drop-shadow-md sm:text-xl">
                                {totalPlatinums} 🏆
                            </span>
                        </div>

                        <div className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-[rgba(var(--theme-primary-rgb),0.3)] bg-black/40 px-1.5 py-2 text-center shadow-sm">
                            <span className="whitespace-nowrap text-xs font-black tracking-normal text-[var(--theme-primary)] uppercase">
                                Potes
                            </span>
                            <span className="whitespace-nowrap text-lg font-black text-[var(--theme-title-accent)] tabular-nums drop-shadow-md sm:text-xl">
                                {stats?.totalPools ?? 0} 🎲
                            </span>
                        </div>
                    </div>

                    <Link
                        href="/guild"
                        className="group flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[rgba(var(--theme-primary-rgb),0.4)] bg-[rgba(var(--theme-primary-rgb),0.2)] px-4 py-2.5 text-xs font-black tracking-widest text-[var(--theme-title-accent)] uppercase shadow-[0_0_20px_var(--theme-glow)] transition-[color,background-color,border-color,box-shadow,transform] duration-300 hover:border-[var(--theme-primary)] hover:bg-[rgba(var(--theme-primary-rgb),0.3)] hover:text-white hover:shadow-[0_0_30px_var(--theme-glow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 active:scale-95"
                    >
                        <Shield
                            className="h-3.5 w-3.5 text-[var(--theme-primary)] transition-transform duration-300 group-hover:scale-110"
                            aria-hidden="true"
                        />
                        <span>Sede da Guilda</span>
                        <ChevronRight
                            className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1"
                            aria-hidden="true"
                        />
                    </Link>
                </div>
            </div>
        </div>
    );
}
