"use client";

import { Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { QuestType } from "./types";

interface RandomizerHeaderProps {
    questType: QuestType;
    onQuestTypeChange: (type: QuestType) => void;
    saveStatus: { success?: boolean; message?: string } | null;
    isOnlyMain?: boolean;
}

export function RandomizerHeader({
    questType,
    onQuestTypeChange,
    saveStatus,
    isOnlyMain = false,
}: RandomizerHeaderProps) {
    return (
        <>
            {/* Header Area (Padrão do Aplicativo) */}
            <div className="flex flex-col justify-between gap-5 sm:gap-6 border-b border-white/5 pb-6 sm:pb-8 md:flex-row md:items-end">
                <div className="space-y-1.5 sm:space-y-3">
                    <h1 className="text-balance text-3xl font-black tracking-tight text-white uppercase drop-shadow-md sm:text-4xl md:text-5xl">
                        Randomizer
                    </h1>
                    <p className="max-w-2xl text-sm sm:text-lg font-medium text-zinc-400">
                        Que o RNG esteja ao seu favor, Comandante.
                    </p>
                </div>
                {isOnlyMain ? (
                    <div className="flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.15)] backdrop-blur-md">
                        <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                        <span className="text-xs font-black uppercase tracking-wider">
                            Modo da Guilda: Apenas Main Quest (1 Jogo)
                        </span>
                    </div>
                ) : (
                    <div className="relative flex w-full rounded-2xl border border-white/5 bg-zinc-900/40 p-1.5 shadow-xl backdrop-blur-md sm:inline-flex sm:w-[440px]">
                        <div
                            aria-hidden="true"
                            className={cn(
                                "ease-spring absolute top-1 bottom-1 left-1 w-[calc(50%-0.5rem)] rounded-xl border transition-transform duration-500 motion-reduce:transition-none",
                                questType === "MAIN"
                                    ? "translate-x-0 border-amber-400/50 bg-amber-400/20 shadow-[0_0_20px_rgba(251,191,36,0.2)]"
                                    : "translate-x-full border-primary/50 bg-primary/20 shadow-[0_0_20px_var(--theme-glow)]",
                            )}
                        />
                        <button
                            type="button"
                            onClick={() => onQuestTypeChange("MAIN")}
                            className={cn(
                                "no-theme relative z-10 min-h-11 w-1/2 py-3 text-center text-xs font-black tracking-wider uppercase transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm sm:tracking-widest",
                                questType === "MAIN"
                                    ? "text-amber-400"
                                    : "text-zinc-500 hover:text-zinc-300",
                            )}
                        >
                            Main Quest{" "}
                            <span
                                className={cn(
                                    "ml-0.5 font-normal sm:ml-1",
                                    questType === "MAIN" ? "text-amber-400/70" : "text-zinc-600",
                                )}
                            >
                                (3 meses)
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onQuestTypeChange("SIDE")}
                            className={cn(
                                "no-theme relative z-10 min-h-11 w-1/2 py-3 text-center text-xs font-black tracking-wider uppercase transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm sm:tracking-widest",
                                questType === "SIDE"
                                    ? "text-primary"
                                    : "text-zinc-500 hover:text-zinc-300",
                            )}
                        >
                            Side Quest{" "}
                            <span
                                className={cn(
                                    "ml-1 font-normal",
                                    questType === "SIDE" ? "text-primary/70" : "text-zinc-600",
                                )}
                            >
                                (1 mês)
                            </span>
                        </button>
                    </div>
                )}
            </div>

            {/* Alert Notification */}
            {saveStatus && (
                <div
                    role={saveStatus.success ? "status" : "alert"}
                    aria-live="polite"
                    className={cn(
                        "animate-in fade-in slide-in-from-top-4 motion-reduce:animate-none flex items-center gap-3 rounded-xl border px-4 py-3",
                        saveStatus.success
                            ? "bg-primary/10 border-primary/50 text-white"
                            : "border-red-500/50 bg-red-500/10 text-red-400",
                    )}
                >
                    <Trophy
                        aria-hidden="true"
                        className={cn(
                            "h-5 w-5 shrink-0",
                            saveStatus.success ? "text-primary" : "text-red-400",
                        )}
                    />
                    <p className="text-sm font-bold">{saveStatus.message}</p>
                </div>
            )}
        </>
    );
}
