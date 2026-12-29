"use client";

import { useEffect } from "react";
import { Loader2, Flame, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemedEmblemIcon } from "./ThemedEmblemIcon";

interface RandomizerRollOverlayProps {
    isRolling: boolean;
    equippedTheme: string;
    cycleText: string;
    onCancel?: () => void;
}

export function RandomizerRollOverlay({
    isRolling,
    equippedTheme,
    cycleText,
    onCancel,
}: RandomizerRollOverlayProps) {
    useEffect(() => {
        if (!isRolling || !onCancel) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                onCancel();
            }
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [isRolling, onCancel]);

    if (!isRolling) return null;

    const isAscendant = equippedTheme === "theme-ascendant" || equippedTheme === "theme-darksouls";
    const isPixel = equippedTheme === "theme-pixel";

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Sorteio da Roleta em andamento"
            className="fixed inset-0 z-[150] flex flex-col items-center justify-center overflow-y-auto overscroll-contain bg-black/95 p-6 backdrop-blur-2xl"
        >
            <span className="sr-only" role="status" aria-live="polite">
                Sorteio em andamento. Aguarde o resultado.
            </span>

            {/* Ambient Particle & Sound Wave Backdrops */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
                <div className="absolute inset-0 bg-radial-gradient from-transparent via-black/80 to-black" />

                {/* Theme Specific Ambient Motion Background */}
                {equippedTheme === "theme-medieval" ? (
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.25)_0%,transparent_70%)] animate-pulse motion-reduce:animate-none" />
                ) : equippedTheme === "theme-space" ? (
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.25)_0%,transparent_70%)] animate-pulse motion-reduce:animate-none" />
                ) : isPixel ? (
                    <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.5)_50%)] bg-[length:100%_6px] opacity-60" />
                ) : isAscendant ? (
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(225,29,72,0.28)_0%,transparent_70%)] animate-pulse motion-reduce:animate-none" />
                ) : (
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(189,13,242,0.25)_0%,transparent_70%)] animate-pulse motion-reduce:animate-none" />
                )}
            </div>

            <div className="relative z-10 flex max-w-2xl flex-col items-center justify-center gap-6 sm:gap-8 text-center w-full px-2">
                {/* THEMED EMBLEM CONTAINER */}
                <div aria-hidden="true" className="relative flex h-40 w-40 sm:h-52 sm:w-52 items-center justify-center perspective-[1000px]">
                    {equippedTheme === "theme-medieval" ? (
                        /* MEDIEVAL FLAMING RUNE EMBLEM */
                        <div className="relative flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center rounded-3xl border-4 border-amber-500 bg-gradient-to-br from-amber-950 via-stone-900 to-black p-4 shadow-[0_0_90px_rgba(245,158,11,0.9),inset_0_0_35px_rgba(245,158,11,0.5)] animate-pulse motion-reduce:animate-none">
                            <div className="absolute inset-0 rounded-3xl border-2 border-dashed border-amber-400/50 animate-spin motion-reduce:animate-none" />
                            <ThemedEmblemIcon theme="theme-medieval" />
                            <Flame aria-hidden="true" className="absolute -bottom-3 -left-3 h-10 w-10 text-amber-400 drop-shadow-[0_0_10px_rgba(245,158,11,0.8)] animate-pulse motion-reduce:animate-none" />
                        </div>
                    ) : equippedTheme === "theme-space" ? (
                        /* SPACE QUANTUM GYROSCOPE EMBLEM */
                        <div className="relative flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center rounded-full border-4 border-sky-400 bg-gradient-to-br from-slate-950 via-sky-950 to-black p-4 shadow-[0_0_90px_rgba(56,189,248,0.9),inset_0_0_35px_rgba(56,189,248,0.5)] animate-pulse motion-reduce:animate-none">
                            <div className="absolute inset-0 rounded-full border-2 border-cyan-300/70 animate-spin motion-reduce:animate-none" />
                            <div className="absolute inset-2 rounded-full border border-dashed border-amber-400/60 animate-spin motion-reduce:animate-none" />
                            <ThemedEmblemIcon theme="theme-space" />
                        </div>
                    ) : isPixel ? (
                        /* PIXEL ART 16-BIT RETRO EMBLEM */
                        <div className="relative flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center rounded-none border-4 border-amber-400 bg-indigo-950 p-4 shadow-[6px_6px_0px_#000,0_0_40px_rgba(34,197,94,0.45)]">
                            <ThemedEmblemIcon theme="theme-pixel" />
                        </div>
                    ) : isAscendant ? (
                        /* NOITE DE YHARNAM GOTHIC BLOOD MOON EMBLEM */
                        <div className="relative flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center rounded-sm border-4 border-[#e11d48] bg-gradient-to-br from-[#2a0712] via-[#12040a] to-black p-4 shadow-[0_0_85px_rgba(225,29,72,0.8),inset_0_0_30px_rgba(159,18,57,0.5)]">
                            <div className="absolute inset-0 rounded-sm border border-dashed border-[#fda4af]/40 animate-spin-slow motion-reduce:animate-none" />
                            <ThemedEmblemIcon theme="theme-ascendant" />
                        </div>
                    ) : (
                        /* CYBERPUNK NEON HOLO EMBLEM */
                        <div className="relative flex h-36 w-36 sm:h-44 sm:w-44 items-center justify-center rounded-3xl border-4 border-[#bd0df2] border-l-4 border-l-[#06b6d4] bg-gradient-to-br from-purple-950 via-zinc-950 to-black p-4 shadow-[0_0_90px_rgba(189,13,242,0.9),0_0_40px_rgba(6,182,212,0.6)] animate-pulse motion-reduce:animate-none">
                            <div className="absolute inset-0 rounded-3xl border-2 border-cyan-400/50 animate-spin motion-reduce:animate-none" />
                            <ThemedEmblemIcon theme="cyberpunk" />
                        </div>
                    )}
                </div>

                {/* STATUS BANNER & SLOT-MACHINE CYCLING TEXT */}
                <div className="flex w-full flex-col items-center gap-4">
                    <span
                        className={cn(
                            "text-xs font-black tracking-widest uppercase px-2",
                            equippedTheme === "theme-medieval"
                                ? "font-serif text-amber-400"
                                : equippedTheme === "theme-space"
                                ? "font-mono text-sky-400"
                                : isPixel
                                ? "font-mono text-emerald-400"
                                : isAscendant
                                ? "font-serif text-[#fda4af]"
                                : "font-mono text-[#bd0df2]",
                        )}
                    >
                        {equippedTheme === "theme-medieval"
                            ? "O Oráculo das Runas está invocando o Destino…"
                            : equippedTheme === "theme-space"
                            ? "Calculando Trajetória Quântica Estelar…"
                            : isPixel
                            ? "ROLETA RETRÔ 16-BIT GIRANDO…"
                            : isAscendant
                            ? "O Eclipse de Yharnam está selando o Destino…"
                            : "PROTOCOLO NETRUNNER: EXECUTANDO HOLO-ROLETA…"}
                    </span>

                    <div
                        aria-live="off"
                        className={cn(
                            "glass-card border border-theme bg-theme-card relative w-full overflow-hidden px-4 py-4 sm:px-8 sm:py-6 shadow-2xl backdrop-blur-xl",
                            isPixel
                                ? "rounded-none border-2 border-amber-400 shadow-[4px_4px_0px_#000]"
                                : "rounded-2xl",
                        )}
                    >
                        <span
                            className={cn(
                                "block truncate text-xl sm:text-3xl font-black tracking-wide drop-shadow-lg md:text-4xl lg:text-5xl",
                                equippedTheme === "theme-medieval"
                                    ? "font-serif text-amber-300"
                                    : equippedTheme === "theme-space"
                                    ? "font-mono text-sky-300 uppercase"
                                    : isPixel
                                    ? "font-mono text-emerald-400 uppercase"
                                    : isAscendant
                                    ? "font-serif text-[#fda4af]"
                                    : "text-cyan-300 uppercase",
                            )}
                        >
                            {cycleText || "SORTEANDO NOME…"}
                        </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-bold text-zinc-400 tracking-widest uppercase">
                        <Loader2 aria-hidden="true" className="text-primary h-4 w-4 animate-spin motion-reduce:animate-none" />
                        <span>Aguarde o veredito do RNG…</span>
                    </div>

                    {onCancel && (
                        <button
                            type="button"
                            onClick={onCancel}
                            className="no-theme mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-zinc-900/90 px-4 py-2 text-xs font-bold uppercase tracking-wider text-zinc-200 transition-colors hover:border-white/30 hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <X className="h-4 w-4" aria-hidden="true" />
                            <span>Fechar simulação (Esc)</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
