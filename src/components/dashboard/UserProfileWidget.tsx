"use client";

import Image from "next/image";
import Link from "next/link";
import {
    Trophy,
    ChevronRight,
    Sparkles,
    Gamepad2,
    CheckCircle2,
} from "lucide-react";
import { calculateLevelFromXP, getRankTierDetails } from "@/app/lib/xp-engine";
import { UserAvatar } from "@/components/ui/user-avatar";
import { TitleBadge } from "@/components/ui/title-badge";
import { REWARDS_CATALOG } from "@/lib/constants/rewards";
import { BannerFxOverlay } from "@/components/profile/banner-fx-overlay";
import { cn } from "@/lib/utils";

export interface UserProfileWidgetProps {
    user: {
        name?: string | null;
        image?: string | null;
        level: number;
        xpPoints: number;
        equippedTitle?: string | null;
        equippedFrame?: string | null;
        equippedBanner?: string | null;
        completedGamesCount: number;
        platinumCount: number;
        lastCompletedGame?: {
            title: string;
            coverUrl: string | null;
        } | null;
    };
}

export function UserProfileWidget({ user }: UserProfileWidgetProps) {
    const { level, currentLevelXP, nextLevelXP, progressPercentage } = calculateLevelFromXP(
        user.xpPoints
    );
    const tierDetails = getRankTierDetails(level);
    const title = user.equippedTitle || tierDetails.name;
    const lastGame = user.lastCompletedGame;
    const activeBannerId = user.equippedBanner || null;
    const bannerItem = activeBannerId
        ? REWARDS_CATALOG.find((r) => r.type === "BANNER" && r.id === activeBannerId)
        : null;

    return (
        <div
            className={cn(
                "glass-card animate-fade-in-up motion-reduce:animate-none relative flex min-h-[260px] flex-col justify-center overflow-hidden rounded-[1.5rem] border border-theme p-4 shadow-2xl sm:p-6 md:min-h-[320px] md:p-8 lg:min-h-[340px]"
            )}
            data-testid="user-profile-widget"
        >
            {/* Dynamic Ambient Glow matching the active theme */}
            <div className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-[rgba(var(--theme-primary-rgb),0.14)] blur-[120px]" />
            <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-amber-500/10 blur-[120px]" />

            {/* EQUIPPED HEADER BANNER COVER IMAGE */}
            {bannerItem?.assetUrl && (
                <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
                    <Image
                        src={bannerItem.assetUrl}
                        alt={bannerItem.name || "Banner de Perfil"}
                        fill
                        priority
                        unoptimized
                        sizes="100vw"
                        className="object-cover object-center opacity-95 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/70 via-black/20 to-black/30" />
                    <BannerFxOverlay effectType={bannerItem.effectType} bannerId={bannerItem.id} />
                </div>
            )}

            {/* Balanced 3-Column Panoramic Layout (5 - 4 - 3 Grid) */}
            <div className="relative z-10 grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:items-center">
                {/* Column 1: Player Profile & Info (5 cols) in Frosted Glass Capsule */}
                <div className="flex min-w-0 items-center gap-3.5 rounded-2xl border border-[var(--theme-border)] bg-black/40 p-4 shadow-xl backdrop-blur-md sm:gap-6 sm:p-5 lg:col-span-5">
                    <div className="relative shrink-0">
                        <UserAvatar
                            src={user.image || null}
                            name={user.name || null}
                            frameUrl={user.equippedFrame}
                            size="xl"
                            className="sm:h-20 sm:w-20"
                        />
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-1 sm:gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <h2 className="text-xl leading-tight font-black tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)] sm:text-2xl md:text-3xl">
                                {user.name || "Gamer"}
                            </h2>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500/50 bg-amber-500/20 px-2.5 py-0.5 text-xs font-black text-amber-300 uppercase tabular-nums shadow-[0_0_12px_rgba(251,191,36,0.3)]">
                                <Sparkles className="h-3 w-3 text-amber-400 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                                Lvl {level}
                            </span>
                        </div>

                        <div className="max-w-full pt-0.5">
                            <TitleBadge title={title} className="text-xs" />
                        </div>
                    </div>
                </div>

                {/* Column 2: Featured Last Completed Game Showcase Card (4 cols) */}
                <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--theme-border)] bg-black/40 p-3.5 shadow-xl backdrop-blur-md sm:p-4 lg:col-span-4">
                    <div className="flex items-center gap-2 text-xs font-black tracking-widest text-emerald-400 uppercase drop-shadow-sm">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span>Último Jogo Zerado</span>
                    </div>

                    {lastGame ? (
                        <div className="group relative aspect-[3/4] h-44 w-auto overflow-hidden rounded-2xl border border-emerald-500/40 bg-zinc-950 shadow-[0_0_25px_rgba(16,185,129,0.3)] sm:h-48">
                            {lastGame.coverUrl ? (
                                <Image
                                    src={
                                        lastGame.coverUrl.startsWith("//")
                                            ? `https:${lastGame.coverUrl}`
                                            : lastGame.coverUrl
                                    }
                                    alt={lastGame.title}
                                    fill
                                    unoptimized
                                    sizes="(max-width: 768px) 160px, 200px"
                                    className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
                                />
                            ) : (
                                <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-emerald-400">
                                    <Gamepad2 className="h-10 w-10" aria-hidden="true" />
                                </div>
                            )}

                            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/20 to-transparent" />

                            <div className="absolute right-3 bottom-3 left-3 text-center">
                                <h3 className="line-clamp-2 text-xs font-black tracking-tight text-white drop-shadow-md sm:text-sm">
                                    {lastGame.title}
                                </h3>
                            </div>
                        </div>
                    ) : (
                        <div className="flex aspect-[3/4] h-44 w-auto items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/40 p-4 text-xs font-bold text-zinc-400 uppercase">
                            Nenhum jogo zerado
                        </div>
                    )}
                </div>

                {/* Column 3: Stats Summary & Career XP (3 cols) */}
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--theme-border)] bg-black/40 p-4 shadow-xl backdrop-blur-md lg:col-span-3">
                    <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs font-black tracking-wider uppercase">
                            <span className="whitespace-nowrap text-zinc-300">Career XP</span>
                            <span className="whitespace-nowrap font-mono font-black text-[var(--theme-title-accent)] tabular-nums">
                                {currentLevelXP.toLocaleString("pt-BR")}/{nextLevelXP.toLocaleString("pt-BR")} XP
                            </span>
                        </div>
                        <div
                            role="progressbar"
                            aria-label="Progresso de Career XP"
                            aria-valuenow={Math.round(progressPercentage)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className="h-3 w-full overflow-hidden rounded-full border border-white/10 bg-zinc-950 p-0.5"
                        >
                            <div
                                className="progress-glow h-full rounded-full bg-[var(--theme-primary)] transition-[width] duration-700"
                                style={{ width: `${progressPercentage}%` }}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-black/40 p-2 text-center shadow-sm">
                            <span className="text-xs font-black tracking-widest text-zinc-400 uppercase">
                                Zerados
                            </span>
                            <span className="text-lg font-black text-white tabular-nums drop-shadow-md sm:text-xl">
                                {user.completedGamesCount}
                            </span>
                        </div>

                        <div className="flex flex-col items-center justify-center rounded-xl border border-amber-500/30 bg-black/40 p-2 text-center shadow-sm">
                            <span className="text-xs font-black tracking-widest text-amber-400 uppercase">
                                Platinas
                            </span>
                            <span className="text-lg font-black text-amber-300 tabular-nums drop-shadow-md sm:text-xl">
                                {user.platinumCount} 🏆
                            </span>
                        </div>
                    </div>

                    <Link
                        href="/profile"
                        className="group flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-amber-500/20 px-4 py-2.5 text-xs font-black tracking-widest text-amber-300 uppercase shadow-[0_0_20px_rgba(251,191,36,0.15)] transition-[color,background-color,border-color,box-shadow,transform] duration-300 hover:border-amber-500 hover:bg-amber-500/30 hover:text-white hover:shadow-[0_0_30px_rgba(251,191,36,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 active:scale-95"
                    >
                        <Trophy
                            className="h-3.5 w-3.5 text-amber-400 transition-transform duration-300 group-hover:rotate-12"
                            aria-hidden="true"
                        />
                        <span>Hall of Fame</span>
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
