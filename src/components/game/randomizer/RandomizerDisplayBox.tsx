"use client";

import Image from "next/image";
import { Loader2, Trophy, History, Sparkles, Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import { WinnerState, LockStatus } from "./types";

interface RandomizerDisplayBoxProps {
    winner: WinnerState;
    isRolling: boolean;
    cycleText: string;
    poolIsComplete: boolean;
    hasUnsavedChanges: boolean;
    lockStatus: LockStatus;
    isSaving: boolean;
    poolId: string | null;
    isLeader: boolean;
    totalGames: number;
    requiredTotal: number;
    onClearBoard: () => void;
    onRoll: (forceEmergency: boolean) => void;
    onTestRoll: () => void;
}

export function RandomizerDisplayBox({
    winner,
    isRolling,
    cycleText,
    poolIsComplete,
    hasUnsavedChanges,
    lockStatus,
    isSaving,
    poolId,
    isLeader,
    totalGames,
    requiredTotal,
    onClearBoard,
    onRoll,
    onTestRoll,
}: RandomizerDisplayBoxProps) {
    return (
        <div id="randomizer-display-box" className="lg:sticky lg:top-24 scroll-mt-24 flex flex-col gap-3">
            <div className="glass-card border border-theme bg-theme-card group relative flex min-h-[340px] sm:min-h-[420px] lg:min-h-[500px] flex-col items-center justify-center overflow-hidden rounded-3xl p-5 sm:p-8 lg:p-12 shadow-2xl backdrop-blur-md">
                {/* Glow effect */}
                <div aria-hidden="true" className="absolute -top-24 -right-24 size-64 rounded-full bg-primary/20 blur-[100px]" />

                <div className="relative z-10 flex w-full max-w-lg flex-col items-center gap-6 sm:gap-8">
                    {/* Display Box */}
                    <div className="flex w-full flex-col items-center gap-4">
                        <div className="relative flex min-h-[240px] sm:min-h-[320px] lg:min-h-[380px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-theme bg-black/50 px-4 py-8 shadow-[0_0_40px_var(--theme-glow)] backdrop-blur-sm">
                            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-primary/10 to-transparent opacity-50" />

                            {winner && winner.imageUrl && (
                                <div className="absolute inset-0 z-0 opacity-30 mix-blend-overlay">
                                    <Image
                                        src={winner.imageUrl}
                                        alt=""
                                        aria-hidden="true"
                                        fill
                                        sizes="100vw"
                                        unoptimized
                                        className="scale-125 object-cover blur-3xl"
                                    />
                                </div>
                            )}

                            <div className="relative z-10 flex w-full flex-col items-center justify-center text-center">
                                {isRolling ? (
                                    <div className="flex flex-col items-center gap-6">
                                        <Loader2
                                            aria-hidden="true"
                                            className="h-12 w-12 animate-spin motion-reduce:animate-none text-primary"
                                        />
                                        <div className="min-h-20">
                                            <span className="text-shadow-glow text-balance animate-pulse motion-reduce:animate-none text-4xl font-black tracking-tighter text-white uppercase md:text-5xl">
                                                {cycleText || "SORTEANDO…"}
                                            </span>
                                        </div>
                                    </div>
                                ) : winner ? (
                                    <div className="animate-in zoom-in spin-in-2 motion-reduce:animate-none flex flex-col items-center gap-6 duration-700">
                                        <div className="relative aspect-3/4 w-48 overflow-hidden rounded-2xl border-2 border-primary/50 shadow-[0_0_40px_var(--theme-glow)]">
                                            <div aria-hidden="true" className="absolute inset-0 bg-primary/20 blur-xl" />
                                            {winner.imageUrl ? (
                                                <Image
                                                    src={winner.imageUrl}
                                                    alt={winner.title}
                                                    fill
                                                    sizes="(max-width: 768px) 50vw, 33vw"
                                                    unoptimized
                                                    className="relative z-10 object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-full w-full items-center justify-center bg-zinc-900">
                                                    <span className="text-xs font-bold text-primary/60 uppercase">
                                                        Sem Capa
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <span className="text-shadow-glow text-balance text-4xl leading-tight font-black tracking-tighter text-white uppercase md:text-5xl">
                                            {winner.title}
                                        </span>
                                    </div>
                                ) : (
                                    <span className="text-balance animate-pulse motion-reduce:animate-none text-3xl sm:text-4xl leading-tight font-black tracking-tighter text-primary uppercase opacity-80 lg:text-5xl">
                                        {poolIsComplete && !hasUnsavedChanges
                                            ? "PRONTO PARA GIRAR"
                                            : hasUnsavedChanges
                                              ? "SALVE PRIMEIRO"
                                              : "ADICIONE JOGOS PRIMEIRO"}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Roll Button */}
                    {lockStatus.locked ? (
                        <div
                            role="status"
                            aria-live="polite"
                            className="mx-auto w-full max-w-sm rounded-2xl border-[1.5px] border-red-500/30 bg-red-500/10 px-8 py-5 text-center"
                        >
                            <p className="text-base leading-relaxed font-black tracking-widest text-red-400 uppercase drop-shadow-[0_0_5px_rgba(248,113,113,0.5)] md:text-lg">
                                SORTEIO BLOQUEADO
                            </p>
                            <p className="mt-2 text-sm font-medium text-red-300/90">
                                {lockStatus.message}
                            </p>
                        </div>
                    ) : winner ? (
                        <button
                            type="button"
                            onClick={onClearBoard}
                            className="no-theme mx-auto flex min-h-12 w-full max-w-sm items-center justify-center gap-3 rounded-2xl bg-zinc-800 px-8 py-4 text-white transition-[background-color,transform] hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95"
                        >
                            <History className="h-6 w-6" aria-hidden="true" />
                            <span className="text-xl font-bold tracking-tighter uppercase">
                                Limpar Quadro
                            </span>
                        </button>
                    ) : (
                        <div className="mx-auto flex flex-col items-center justify-center gap-4 w-full max-w-xl">
                            <button
                                type="button"
                                onClick={() => onRoll(false)}
                                disabled={
                                    !poolIsComplete ||
                                    hasUnsavedChanges ||
                                    isRolling ||
                                    isSaving ||
                                    !poolId
                                }
                                className={cn(
                                    "no-theme flex min-h-12 w-full items-center justify-center gap-3 rounded-2xl border px-8 py-4 transition-[border-color,background-color,color,box-shadow,transform] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                                    poolIsComplete &&
                                        !hasUnsavedChanges &&
                                        !isRolling &&
                                        !isSaving &&
                                        poolId
                                        ? "border-primary/50 bg-primary/20 text-primary shadow-[0_10px_40px_var(--theme-glow)] hover:bg-primary/30 active:scale-[0.97]"
                                        : "cursor-not-allowed border-white/10 bg-zinc-900/90 text-zinc-500 shadow-none opacity-60",
                                )}
                            >
                                <Trophy
                                    aria-hidden="true"
                                    className={cn(
                                        "h-8 w-8 shrink-0",
                                        isRolling && "animate-spin motion-reduce:animate-none",
                                    )}
                                />
                                <span className="text-xl font-black tracking-tighter whitespace-nowrap uppercase lg:text-2xl">
                                    {isRolling ? "Sorteando…" : "Girar Roleta"}
                                </span>
                            </button>

                            {/* Emergency Roll Button for Leader */}
                            {isLeader && totalGames > 0 && !poolIsComplete && (
                                <button
                                    type="button"
                                    onClick={() => onRoll(true)}
                                    disabled={isRolling || isSaving || !poolId}
                                    className="no-theme min-h-12 w-full flex items-center justify-center gap-2.5 rounded-2xl border border-amber-500/50 bg-amber-500/15 py-3.5 px-6 text-xs sm:text-sm font-black uppercase tracking-wider text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.25)] hover:bg-amber-500/25 hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 active:scale-95 transition-[border-color,background-color,transform] disabled:cursor-not-allowed disabled:opacity-50"
                                    title="Sortear antecipadamente com as indicações presentes"
                                >
                                    <Flame className="h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
                                    <span className="tabular-nums">
                                        Forçar Sorteio de Emergência ({totalGames}/{requiredTotal})
                                    </span>
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Discreet secondary test-animation trigger below card (UX03-1 A) */}
            {!lockStatus.locked && !winner && (
                <div className="flex justify-center">
                    <button
                        type="button"
                        onClick={onTestRoll}
                        disabled={isRolling}
                        className="no-theme inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <Sparkles className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                        <span>Testar animação da roleta</span>
                    </button>
                </div>
            )}
        </div>
    );
}
