"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Radio, Shield, Gamepad2, ChevronRight, ChevronDown, ChevronUp } from "lucide-react";
import type { GuildRadarDTO } from "@/lib/guild-radar-auth";

const INITIAL_VISIBLE = 4;

interface GuildRadarWidgetProps {
    guilds: GuildRadarDTO[];
}

export function GuildRadarWidget({ guilds }: GuildRadarWidgetProps) {
    const [showAll, setShowAll] = useState(false);

    if (!guilds || guilds.length === 0) {
        return null;
    }

    const visibleGuilds = showAll ? guilds : guilds.slice(0, INITIAL_VISIBLE);
    const hiddenCount = Math.max(0, guilds.length - INITIAL_VISIBLE);

    return (
        <section
            aria-label="Radar das Guildas"
            className="glass-card border border-theme bg-theme-card animate-fade-in-up motion-reduce:animate-none relative flex flex-col overflow-hidden rounded-[1.5rem] shadow-2xl"
            style={{ animationDelay: "200ms" }}
            data-testid="guild-radar-widget"
        >
            {/* Unified subtle background matching Histórico do Asilo & Fila do INSS */}
            <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-br from-zinc-950 via-zinc-900 to-[rgba(var(--theme-primary-rgb),0.12)]" />
            <div
                className="pointer-events-none absolute inset-0 z-0 opacity-[0.03] mix-blend-overlay"
                style={{ backgroundImage: "url('/noise.svg')" }}
            />

            {/* Standardized dark header */}
            <div className="relative z-10 flex flex-col justify-between gap-2.5 border-b border-white/5 bg-zinc-950/40 px-5 py-4 backdrop-blur-sm sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-2.5">
                    <Radio
                        className="motion-reduce:animate-none h-5 w-5 shrink-0 animate-pulse text-[var(--theme-primary)]"
                        aria-hidden="true"
                    />
                    <h3 className="text-base font-black tracking-widest text-white uppercase drop-shadow-sm sm:text-[17px]">
                        Radar das Guildas
                    </h3>
                    <span className="rounded-full border border-[rgba(var(--theme-primary-rgb),0.35)] bg-[rgba(var(--theme-primary-rgb),0.12)] px-2.5 py-0.5 text-xs font-bold tracking-normal text-[var(--theme-title-accent)] tabular-nums">
                        {guilds.length} {guilds.length === 1 ? "esquadrão" : "esquadrões"}
                    </span>
                </div>

                <Link
                    href="/quests"
                    className="inline-flex min-h-[44px] w-fit items-center gap-1 rounded-md text-xs font-bold tracking-wider text-zinc-300 uppercase transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 sm:min-h-[40px]"
                >
                    <span>Explorar Quests</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
            </div>

            {/* Editorial horizontal list */}
            <div className="relative z-10 divide-y divide-white/5 bg-zinc-950/60 backdrop-blur-md">
                {visibleGuilds.map((g) => {
                    const primaryGame = g.activeGames[0] || null;
                    const secondaryGame = g.activeGames[1] || null;

                    return (
                        <div
                            key={g.guildId}
                            className="group flex flex-col gap-3 px-5 py-3.5 transition-colors duration-200 hover:bg-zinc-800/40 sm:py-4 lg:grid lg:grid-cols-12 lg:items-center lg:gap-4"
                        >
                            {/* Zone 1: Guild Identity (full name, no aggressive truncation) */}
                            <div className="flex min-w-0 items-center gap-3 lg:col-span-4">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[rgba(var(--theme-primary-rgb),0.35)] bg-[rgba(var(--theme-primary-rgb),0.12)] text-[var(--theme-primary)]">
                                    <Shield className="h-4.5 w-4.5" aria-hidden="true" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="break-words text-sm leading-snug font-black tracking-tight text-white uppercase transition-colors group-hover:text-[var(--theme-title-accent)] sm:text-base">
                                        {g.guildName}
                                    </p>
                                    <p className="text-xs font-semibold text-zinc-400 tabular-nums">
                                        Nv. {g.guildLevel} •{" "}
                                        {g.questMode === "ONLY_MAIN" ? "Apenas Main" : "Main + Side"}{" "}
                                        • {g.members.length}{" "}
                                        {g.members.length === 1 ? "membro" : "membros"}
                                    </p>
                                </div>
                            </div>

                            {/* Zone 2: Active Quest(s) */}
                            <div className="flex min-w-0 items-center gap-3 lg:col-span-5">
                                {primaryGame ? (
                                    <>
                                        <div className="relative flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/10 bg-zinc-900 shadow-[0_0_12px_rgba(0,0,0,0.45)]">
                                            {primaryGame.coverUrl ? (
                                                <Image
                                                    src={primaryGame.coverUrl}
                                                    alt={primaryGame.title}
                                                    fill
                                                    sizes="36px"
                                                    className="object-cover"
                                                />
                                            ) : (
                                                <Gamepad2
                                                    className="h-4 w-4 text-zinc-400"
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </div>

                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="flex min-w-0 items-center gap-2">
                                                <span
                                                    className={`shrink-0 rounded px-2 py-0.5 text-xs font-black tracking-wider uppercase ${
                                                        primaryGame.questType === "MAIN"
                                                            ? "border border-amber-400/30 bg-amber-400/15 text-amber-400"
                                                            : "border border-[rgba(var(--theme-primary-rgb),0.35)] bg-[rgba(var(--theme-primary-rgb),0.16)] text-[var(--theme-title-accent)]"
                                                    }`}
                                                >
                                                    {primaryGame.questType === "MAIN"
                                                        ? "Main"
                                                        : "Side"}
                                                </span>
                                                <span className="truncate text-sm font-bold text-white">
                                                    {primaryGame.title}
                                                </span>
                                            </div>

                                            {secondaryGame && (
                                                <div className="flex min-w-0 items-center gap-1.5 text-xs">
                                                    <span className="shrink-0 font-black tracking-wider text-[var(--theme-primary)] uppercase">
                                                        Side:
                                                    </span>
                                                    <span className="truncate font-semibold text-zinc-300">
                                                        {secondaryGame.title}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </>
                                ) : (
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-12 w-9 shrink-0 items-center justify-center rounded-md border border-dashed border-zinc-700 bg-zinc-900/50 text-zinc-400">
                                            <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                                        </div>
                                        <span className="text-xs font-semibold text-zinc-400 sm:text-sm">
                                            Aguardando sorteio
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Zone 3: Member Stack & History Action */}
                            <div className="flex items-center justify-between gap-3 lg:col-span-3 lg:justify-end">
                                <div className="flex items-center -space-x-2 overflow-hidden py-1">
                                    {(() => {
                                        const seenMembers = new Map<string, number>();
                                        return g.members.slice(0, 4).map((m) => {
                                            const baseKey = `${g.guildId}-${m.name}-${m.level}-${m.image ?? "noimg"}`;
                                            const seenCount = seenMembers.get(baseKey) ?? 0;
                                            seenMembers.set(baseKey, seenCount + 1);
                                            const memberKey =
                                                seenCount === 0 ? baseKey : `${baseKey}-${seenCount}`;
                                            return (
                                                <div
                                                    key={memberKey}
                                                    className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border-2 border-zinc-900 bg-zinc-800"
                                                    title={`${m.name} (Nv. ${m.level})`}
                                                >
                                                    {m.image ? (
                                                        <Image
                                                            src={m.image}
                                                            alt={m.name}
                                                            fill
                                                            sizes="32px"
                                                            className="object-cover"
                                                        />
                                                    ) : (
                                                        <div className="flex h-full w-full items-center justify-center bg-[rgba(var(--theme-primary-rgb),0.25)] text-xs font-black text-white">
                                                            {m.name.charAt(0).toUpperCase()}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        });
                                    })()}
                                    {g.members.length > 4 && (
                                        <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-zinc-900 bg-zinc-800 text-xs font-black text-zinc-300 tabular-nums">
                                            +{g.members.length - 4}
                                        </div>
                                    )}
                                </div>

                                <Link
                                    href={`/quests?guildId=${g.guildId}`}
                                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-1.5 text-xs font-bold text-zinc-300 transition-[color,background-color,border-color] hover:border-[rgba(var(--theme-primary-rgb),0.45)] hover:bg-[rgba(var(--theme-primary-rgb),0.14)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 sm:min-h-[36px]"
                                >
                                    <span>Histórico</span>
                                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </Link>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Standardized footer with progressive disclosure */}
            <div className="relative z-10 border-t border-white/5 bg-zinc-950/40 px-5 py-3 text-center backdrop-blur-sm">
                {hiddenCount > 0 ? (
                    <button
                        type="button"
                        onClick={() => setShowAll((prev) => !prev)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-black tracking-widest text-[var(--theme-title-accent)] uppercase transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 sm:min-h-[40px]"
                    >
                        {showAll ? (
                            <>
                                <span>Mostrar menos</span>
                                <ChevronUp className="h-4 w-4" aria-hidden="true" />
                            </>
                        ) : (
                            <>
                                <span>
                                    Mostrar mais {hiddenCount}{" "}
                                    {hiddenCount === 1 ? "esquadrão" : "esquadrões"}
                                </span>
                                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                            </>
                        )}
                    </button>
                ) : (
                    <p className="text-xs font-bold tracking-widest text-zinc-400 uppercase">
                        Acompanhe as jornadas paralelas das outras guildas da comunidade.
                    </p>
                )}
            </div>
        </section>
    );
}
