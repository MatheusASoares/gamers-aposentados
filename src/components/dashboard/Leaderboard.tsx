"use client";

import { useState } from "react";
import { Trophy, Swords, Globe } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { calculateLevelFromXP } from "@/app/lib/xp-engine";

export interface PlayerStats {
    id: string;
    name: string;
    image: string | null;
    goldMedals: number; // Main Quests completadas
    silverMedals: number; // Side Quests completadas
}

export interface MemberLeaderboardStats {
    id: string;
    name: string;
    username: string | null;
    image: string | null;
    level: number;
    xp_points: number;
    goldMedals: number;
    silverMedals: number;
    platinumCount: number;
}

interface LeaderboardProps {
    players: PlayerStats[];
    allMembers?: MemberLeaderboardStats[];
}

function GoldMedalIcon({ className = "h-5 w-5" }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
        >
            <path d="M6 2L9 9L12 2" stroke="#d97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M18 2L15 9L12 2" stroke="#d97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="14" r="6" fill="url(#goldGradient)" stroke="#fbbf24" strokeWidth="1.5" />
            <defs>
                <linearGradient id="goldGradient" x1="12" y1="8" x2="12" y2="20" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#fbbf24" />
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
            </defs>
        </svg>
    );
}

function SilverMedalIcon({ className = "h-5 w-5" }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
        >
            <path d="M6 2L9 9L12 2" stroke="var(--theme-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M18 2L15 9L12 2" stroke="var(--theme-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="14" r="6" fill="url(#silverGradient)" stroke="var(--theme-primary)" strokeWidth="1.5" />
            <defs>
                <linearGradient id="silverGradient" x1="12" y1="8" x2="12" y2="20" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#f3f4f6" />
                    <stop offset="50%" stopColor="#d1d5db" />
                    <stop offset="100%" stopColor="#9ca3af" />
                </linearGradient>
            </defs>
        </svg>
    );
}

export function Leaderboard({ players, allMembers = [] }: LeaderboardProps) {
    const hasDuel = players.length === 2;
    const [tab, setTab] = useState<"DUEL" | "GLOBAL">(hasDuel ? "DUEL" : "GLOBAL");
    const effectiveTab: "DUEL" | "GLOBAL" = hasDuel ? tab : "GLOBAL";

    const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
        if (!hasDuel) return;
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            setTab((prev) => (prev === "DUEL" ? "GLOBAL" : "DUEL"));
        }
    };

    return (
        <div
            className="glass-card border border-theme bg-theme-card animate-fade-in-up motion-reduce:animate-none relative flex flex-col overflow-hidden rounded-[1.5rem] shadow-2xl"
            style={{ animationDelay: "500ms" }}
            data-testid="leaderboard"
        >
            {/* Background effects */}
            <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-br from-zinc-950 via-zinc-900 to-[rgba(var(--theme-primary-rgb),0.12)]" />
            <div
                className="pointer-events-none absolute inset-0 z-0 opacity-[0.03] mix-blend-overlay"
                style={{ backgroundImage: "url('/noise.svg')" }}
            />

            {/* Header com Abas ARIA */}
            <div className="relative z-10 flex flex-col justify-between gap-3 border-b border-white/5 bg-zinc-950/40 px-5 py-4 backdrop-blur-sm sm:flex-row sm:items-center">
                <h3 className="flex items-center gap-2 text-base font-black tracking-widest text-white uppercase drop-shadow-sm sm:text-[17px]">
                    <Trophy
                        className="h-5 w-5 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.45)]"
                        aria-hidden="true"
                    />
                    Fila do INSS
                </h3>

                <div
                    role="tablist"
                    aria-label="Visualização da Fila do INSS"
                    className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/90 p-1 shadow-inner"
                >
                    {hasDuel && (
                        <button
                            id="leaderboard-tab-duel"
                            type="button"
                            role="tab"
                            aria-selected={effectiveTab === "DUEL"}
                            aria-controls="leaderboard-panel-duel"
                            tabIndex={effectiveTab === "DUEL" ? 0 : -1}
                            onClick={() => setTab("DUEL")}
                            onKeyDown={handleTabKeyDown}
                            className={cn(
                                "flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold tracking-wider uppercase transition-[color,background-color,border-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950",
                                effectiveTab === "DUEL"
                                    ? "border border-amber-500/40 bg-amber-500/20 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.2)]"
                                    : "text-zinc-400 hover:text-zinc-200"
                            )}
                        >
                            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                            Duelo Fundadores
                        </button>
                    )}
                    <button
                        id="leaderboard-tab-global"
                        type="button"
                        role="tab"
                        aria-selected={effectiveTab === "GLOBAL"}
                        aria-controls="leaderboard-panel-global"
                        tabIndex={effectiveTab === "GLOBAL" ? 0 : -1}
                        onClick={() => setTab("GLOBAL")}
                        onKeyDown={handleTabKeyDown}
                        className={cn(
                            "flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold tracking-wider uppercase transition-[color,background-color,border-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950",
                            effectiveTab === "GLOBAL"
                                ? "border border-[rgba(var(--theme-primary-rgb),0.45)] bg-[rgba(var(--theme-primary-rgb),0.18)] text-[var(--theme-title-accent)] shadow-[0_0_10px_var(--theme-glow)]"
                                : "text-zinc-400 hover:text-zinc-200"
                        )}
                    >
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                        Geral
                    </button>
                </div>
            </div>

            {/* Conteúdo Aba 1: Duelo dos Fundadores (apenas 2 membros ativos) */}
            {effectiveTab === "DUEL" && (
                <div
                    id="leaderboard-panel-duel"
                    role="tabpanel"
                    aria-labelledby="leaderboard-tab-duel"
                    className="relative z-10 grid flex-1 grid-cols-2 items-center divide-x divide-white/5 bg-zinc-950/60 p-3 backdrop-blur-md sm:p-5"
                >
                    {players.slice(0, 2).map((player) => (
                        <div
                            key={player.id}
                            className="flex w-full min-w-0 flex-col items-center px-2 py-3 text-center sm:px-4 sm:py-4"
                        >
                            {/* Avatar */}
                            <div className="group relative mb-2 sm:mb-3">
                                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-amber-500 to-[var(--theme-primary)] opacity-45 blur-md transition-[opacity,transform] duration-300 group-hover:scale-110 group-hover:opacity-70" />
                                <div className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 border-white/10 bg-zinc-900 shadow-[0_0_16px_rgba(0,0,0,0.8)] transition-transform duration-300 group-hover:scale-105 sm:h-16 sm:w-16">
                                    {player.image ? (
                                        <Image
                                            src={player.image}
                                            alt={player.name}
                                            fill
                                            sizes="64px"
                                            className="object-cover"
                                        />
                                    ) : (
                                        <span className="text-lg font-black text-zinc-300 uppercase sm:text-xl">
                                            {player.name[0]}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Name */}
                            <h4 className="mb-3 max-w-full truncate text-sm font-black tracking-tight text-white uppercase sm:mb-4 sm:text-[17px]">
                                {player.name}
                            </h4>

                            {/* Medals grid — full-card clickable links (>= 44px touch target) */}
                            <div className="w-full space-y-2 sm:space-y-3">
                                <Link
                                    href={`/reviews?user=${player.id}&type=MAIN_QUEST`}
                                    title={`Ver reviews de Main Quests do ${player.name}`}
                                    className="group/medal flex min-h-[44px] items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 transition-[background-color,border-color,transform] duration-200 hover:scale-[1.02] hover:border-amber-400/60 hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] sm:px-4 sm:py-3.5"
                                >
                                    <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
                                        <GoldMedalIcon className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                                        <span className="truncate text-xs font-bold tracking-wider text-amber-400 uppercase">
                                            Main
                                        </span>
                                    </div>
                                    <span className="shrink-0 text-base font-black text-white tabular-nums transition-colors duration-200 group-hover/medal:text-amber-400 sm:text-xl">
                                        {player.goldMedals}
                                    </span>
                                </Link>

                                <Link
                                    href={`/reviews?user=${player.id}&type=SIDE_QUEST`}
                                    title={`Ver reviews de Side Quests do ${player.name}`}
                                    className="group/medal flex min-h-[44px] items-center justify-between rounded-xl border border-[rgba(var(--theme-primary-rgb),0.35)] bg-[rgba(var(--theme-primary-rgb),0.12)] px-3 py-2.5 transition-[background-color,border-color,transform] duration-200 hover:scale-[1.02] hover:border-[rgba(var(--theme-primary-rgb),0.65)] hover:bg-[rgba(var(--theme-primary-rgb),0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] sm:px-4 sm:py-3.5"
                                >
                                    <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
                                        <SilverMedalIcon className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                                        <span className="truncate text-xs font-bold tracking-wider text-[var(--theme-title-accent)] uppercase">
                                            Side
                                        </span>
                                    </div>
                                    <span className="shrink-0 text-base font-black text-white tabular-nums transition-colors duration-200 group-hover/medal:text-[var(--theme-primary)] sm:text-xl">
                                        {player.silverMedals}
                                    </span>
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Conteúdo Aba 2: Ranking Geral da Comunidade */}
            {effectiveTab === "GLOBAL" && (
                <div
                    id="leaderboard-panel-global"
                    role="tabpanel"
                    aria-labelledby="leaderboard-tab-global"
                    className="relative z-10 flex max-h-[360px] flex-1 flex-col divide-y divide-zinc-800/60 overflow-y-auto bg-zinc-950/60 backdrop-blur-md"
                >
                    {allMembers.length === 0 ? (
                        <div className="py-12 text-center text-xs font-bold tracking-wider text-zinc-400 uppercase">
                            Nenhum membro registrado ainda
                        </div>
                    ) : (
                        allMembers.map((member, rankIdx) => (
                            <Link
                                key={member.id}
                                href={`/profile/${member.username || member.id}`}
                                className="group flex min-h-[56px] items-center justify-between p-3.5 transition-colors hover:bg-zinc-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-primary)] sm:px-5"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <span
                                        className={cn(
                                            "w-6 text-center font-mono text-xs font-black tabular-nums sm:text-sm",
                                            rankIdx === 0
                                                ? "text-base font-black text-amber-400"
                                                : rankIdx === 1
                                                  ? "font-black text-zinc-200"
                                                  : rankIdx === 2
                                                    ? "font-black text-amber-500"
                                                    : "text-zinc-400"
                                        )}
                                    >
                                        #{rankIdx + 1}
                                    </span>

                                    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-800">
                                        {member.image ? (
                                            <Image
                                                src={member.image}
                                                alt={member.name}
                                                fill
                                                className="object-cover"
                                                sizes="36px"
                                            />
                                        ) : (
                                            <span className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-300 uppercase">
                                                {member.name[0]}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex min-w-0 flex-col">
                                        <span className="truncate text-xs font-black text-zinc-100 transition-colors group-hover:text-[var(--theme-title-accent)] sm:text-sm">
                                            {member.name}
                                        </span>
                                        <span className="text-xs font-bold tracking-wider text-zinc-400 uppercase tabular-nums">
                                            Nível {calculateLevelFromXP(member.xp_points).level} •{" "}
                                            {member.xp_points.toLocaleString("pt-BR")} XP
                                        </span>
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-3">
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="flex items-center gap-0.5 text-xs font-black text-amber-400 tabular-nums"
                                            title="Main Quests"
                                        >
                                            <GoldMedalIcon className="h-3.5 w-3.5" />
                                            {member.goldMedals}
                                        </span>
                                        <span
                                            className="flex items-center gap-0.5 text-xs font-black text-[var(--theme-title-accent)] tabular-nums"
                                            title="Side Quests"
                                        >
                                            <SilverMedalIcon className="h-3.5 w-3.5" />
                                            {member.silverMedals}
                                        </span>
                                    </div>
                                </div>
                            </Link>
                        ))
                    )}
                </div>
            )}

            {/* Footer Humorous Subtext */}
            <div className="relative z-10 border-t border-white/5 bg-zinc-950/40 px-5 py-3 text-center backdrop-blur-sm">
                <p className="text-xs font-bold tracking-widest text-zinc-400 uppercase">
                    O primeiro a conseguir a aposentadoria integral ganha.
                </p>
            </div>
        </div>
    );
}
