"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
    Gamepad2,
    Flame,
    CheckCircle,
    XCircle,
    RefreshCw,
    Swords,
    Compass,
    Scroll,
    Loader2,
    AlertCircle,
} from "lucide-react";
import { updateQuestProgress, completeQuest, dropQuest, joinQuest } from "@/app/lib/quest-actions";
import { UserLink } from "@/components/ui/user-link";
import { HltbBadge } from "@/components/game/HltbBadge";
import { SpecialReleaseBadge } from "@/components/game/SpecialReleaseBadge";
import { ThemedProgressBar } from "@/components/ui/themed-progress-bar";

export interface QuestHeroGame {
    id: string;
    title: string;
    cover_url: string | null;
    hltb_time: number | null;
    nominator: { id: string; name: string | null; username: string | null } | null;
    is_special_release?: boolean;
}

export interface QuestHeroProgress {
    status: string;
    progress_percentage: number;
    game: QuestHeroGame;
}

export interface QuestHeroPool {
    is_special?: boolean;
    winner_game: QuestHeroGame | null;
}

export interface QuestHeroCardProps {
    variant: "MAIN" | "SIDE";
    progress: QuestHeroProgress | null;
    activePool?: QuestHeroPool | null;
}

function getStatusTheme(status?: string) {
    if (status === "COMPLETED") {
        return { text: "text-green-500", bg: "bg-green-500" };
    }
    if (status === "DROPPED") {
        return { text: "text-red-500", bg: "bg-red-500" };
    }
    return { text: "text-[var(--theme-primary)]", bg: "bg-[var(--theme-primary)]" };
}

export function QuestHeroCard({ variant, progress, activePool }: QuestHeroCardProps) {
    const game = progress?.game || activePool?.winner_game || null;

    if (!game) {
        if (variant === "MAIN") {
            return (
                <div
                    className="glass-card animate-fade-in-up motion-reduce:animate-none overflow-hidden"
                    style={{ animationDelay: "0ms" }}
                >
                    <div className="flex min-h-[280px] flex-col items-center justify-center space-y-4 p-8 text-center md:p-12">
                        <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900">
                            <Gamepad2 className="h-10 w-10 text-zinc-400" aria-hidden="true" />
                        </div>
                        <div className="space-y-2">
                            <h2 className="text-2xl font-black text-white">Nenhuma Quest Ativa</h2>
                            <p className="max-w-md text-sm text-zinc-400">
                                Nenhum jogo de Main Quest está em andamento. Vá ao Randomizer para
                                sortear o próximo!
                            </p>
                        </div>
                        <Link
                            href="/randomizer"
                            className="neon-glow mt-2 flex min-h-[44px] transform items-center gap-2 rounded-lg bg-[var(--theme-primary)] px-8 py-3 text-sm font-bold text-white transition-[transform,filter] hover:scale-105 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 active:scale-95"
                        >
                            <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                            Ir ao Randomizer
                        </Link>
                    </div>
                </div>
            );
        }

        return (
            <div
                className="glass-card animate-fade-in-up motion-reduce:animate-none group flex h-full min-h-[400px] flex-col overflow-hidden border-t-4 border-t-zinc-600"
                style={{ animationDelay: "100ms" }}
            >
                <div className="relative flex h-48 w-full flex-shrink-0 flex-col items-center justify-center space-y-4 bg-zinc-900/50 sm:h-64">
                    <Flame className="h-20 w-20 text-zinc-400" aria-hidden="true" />
                    <span className="text-base font-bold tracking-widest text-zinc-300 uppercase">
                        Aguardando Sorteio
                    </span>
                </div>
                <div className="z-10 flex w-full flex-1 flex-col items-start space-y-3 bg-[#09090b] p-6 sm:p-8">
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold tracking-widest text-zinc-400 uppercase">
                            Side Quest
                        </span>
                    </div>
                    <h3 className="text-2xl font-bold text-zinc-200">Nenhum Jogo Ativo</h3>
                    <p className="text-sm text-zinc-400">
                        Nenhum Side Quest em andamento no momento. Vá ao Randomizer para escolher.
                    </p>
                    <Link
                        href="/randomizer"
                        className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[rgba(var(--theme-primary-rgb),0.45)] bg-[rgba(var(--theme-primary-rgb),0.16)] px-6 py-2.5 text-sm font-bold text-[var(--theme-title-accent)] transition-[color,background-color,border-color,transform] hover:border-[var(--theme-primary)] hover:bg-[rgba(var(--theme-primary-rgb),0.28)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 active:scale-[0.98]"
                    >
                        <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                        Ir ao Randomizer
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <QuestHeroCardBody
            key={game.id}
            variant={variant}
            game={game}
            progress={progress}
            isPoolSpecial={Boolean(activePool?.is_special)}
        />
    );
}

interface QuestHeroCardBodyProps {
    variant: "MAIN" | "SIDE";
    game: QuestHeroGame;
    progress: QuestHeroProgress | null;
    isPoolSpecial: boolean;
}

function QuestHeroCardBody({ variant, game, progress, isPoolSpecial }: QuestHeroCardBodyProps) {
    const router = useRouter();
    const [isUpdating, setIsUpdating] = useState(false);
    const [draftPercentage, setDraftPercentage] = useState<number | null>(null);
    const [activeAction, setActiveAction] = useState<"JOIN" | "UPDATE" | "COMPLETE" | "DROP" | null>(
        null
    );
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [pendingConfirm, setPendingConfirm] = useState<"COMPLETE" | "DROP" | null>(null);

    const isLoading = activeAction !== null;
    const isMain = variant === "MAIN";
    const percentage = draftPercentage ?? (progress?.progress_percentage || 0);
    const theme = getStatusTheme(progress?.status);

    const closeSlider = () => {
        setIsUpdating(false);
        setErrorMessage(null);
        setDraftPercentage(null);
    };

    const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key === "Escape") {
            e.preventDefault();
            if (!isLoading) closeSlider();
        }
    };

    const handleJoin = async () => {
        setActiveAction("JOIN");
        setErrorMessage(null);
        try {
            const res = await joinQuest(game.id);
            if (!res.success) {
                setErrorMessage(res.error || "Erro ao entrar na quest.");
            } else {
                router.refresh();
            }
        } catch {
            setErrorMessage("Erro de comunicação ao atualizar a quest. Tente novamente.");
        } finally {
            setActiveAction(null);
        }
    };

    const handleUpdate = async () => {
        setActiveAction("UPDATE");
        setErrorMessage(null);
        try {
            const res = await updateQuestProgress(game.id, percentage);
            if (!res.success) {
                setErrorMessage(res.error || "Erro ao atualizar progresso.");
            } else {
                setDraftPercentage(null);
                setIsUpdating(false);
                router.refresh();
            }
        } catch {
            setErrorMessage("Erro de comunicação ao atualizar a quest. Tente novamente.");
        } finally {
            setActiveAction(null);
        }
    };

    const handleComplete = async () => {
        setActiveAction("COMPLETE");
        setErrorMessage(null);
        try {
            const res = await completeQuest(game.id);
            if (!res.success) {
                setErrorMessage(res.error || "Erro ao completar a quest.");
            } else {
                setPendingConfirm(null);
                router.refresh();
            }
        } catch {
            setErrorMessage("Erro de comunicação ao atualizar a quest. Tente novamente.");
        } finally {
            setActiveAction(null);
        }
    };

    const handleDrop = async () => {
        setActiveAction("DROP");
        setErrorMessage(null);
        try {
            const res = await dropQuest(game.id);
            if (!res.success) {
                setErrorMessage(res.error || "Erro ao dropar a quest.");
            } else {
                setPendingConfirm(null);
                router.refresh();
            }
        } catch {
            setErrorMessage("Erro de comunicação ao atualizar a quest. Tente novamente.");
        } finally {
            setActiveAction(null);
        }
    };

    const quickChips: Array<{ label: string; getValue: () => number }> = [
        { label: "+25%", getValue: () => Math.min(100, percentage + 25) },
        { label: "50%", getValue: () => 50 },
        { label: "75%", getValue: () => 75 },
        { label: "100%", getValue: () => 100 },
    ];

    return (
        <div
            className="glass-card border border-theme bg-theme-card animate-fade-in-up motion-reduce:animate-none group flex h-full min-h-[400px] flex-col overflow-hidden rounded-[2rem] shadow-2xl transition-[border-color,box-shadow] duration-500 hover:border-[rgba(var(--theme-primary-rgb),0.45)] hover:shadow-[0_0_30px_var(--theme-glow)]"
            style={{ animationDelay: isMain ? "0ms" : "100ms" }}
        >
            {/* Dark/Grain/Glow Background Effects */}
            <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-br from-black/60 via-transparent to-[rgba(var(--theme-primary-rgb),0.1)]" />
            <div
                className="pointer-events-none absolute inset-0 z-0 opacity-[0.03] mix-blend-overlay"
                style={{ backgroundImage: "url('/noise.svg')" }}
            />

            {/* Cover Image Side (Top Banner) */}
            <div className="relative flex min-h-[16rem] w-full flex-shrink-0 items-end overflow-hidden sm:min-h-[20rem]">
                {game.cover_url ? (
                    <div className="absolute inset-0 z-0 opacity-40 mix-blend-overlay">
                        <Image
                            alt={game.title}
                            className="scale-125 object-cover blur-3xl"
                            src={game.cover_url.replace("t_cover_big", "t_1080p")}
                            fill
                            sizes="100vw"
                            unoptimized
                        />
                    </div>
                ) : (
                    <div className="absolute inset-0 z-0 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black" />
                )}
                <div className="absolute inset-0 z-0 bg-gradient-to-t from-zinc-950 via-zinc-950/70 to-transparent" />

                <div className="relative z-10 flex w-full flex-row items-end gap-4 p-4 sm:gap-6 sm:p-8">
                    <div className="relative h-36 w-28 flex-shrink-0 overflow-hidden rounded-xl border border-white/10 shadow-[0_0_40px_rgba(0,0,0,0.8)] transition-transform duration-500 group-hover:scale-105 sm:h-56 sm:w-40">
                        {game.cover_url ? (
                            <Image
                                alt={game.title}
                                className="object-cover"
                                src={game.cover_url.replace("t_cover_big", "t_1080p")}
                                fill
                                sizes="(max-width: 768px) 100vw, 30vw"
                                unoptimized
                            />
                        ) : (
                            <div className="flex h-full w-full items-center justify-center bg-zinc-900/90">
                                {isMain ? (
                                    <Gamepad2
                                        className="h-10 w-10 text-amber-400/70 sm:h-12 sm:w-12"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <Compass
                                        className="h-10 w-10 text-[var(--theme-primary)]/70 sm:h-12 sm:w-12"
                                        aria-hidden="true"
                                    />
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex min-h-[9rem] min-w-0 flex-1 flex-col justify-start pb-1 sm:h-56 sm:pb-2">
                        <div className="mb-2 flex flex-wrap items-center gap-2 sm:mb-3">
                            {isMain ? (
                                <span className="relative z-10 flex cursor-default select-none items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-black tracking-widest text-amber-400 uppercase shadow-[0_0_15px_rgba(251,191,36,0.15)] ring-1 ring-amber-400/20 sm:gap-2 sm:px-4 sm:py-1.5 sm:text-sm">
                                    <Swords className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                                    Main Quest
                                </span>
                            ) : (
                                <span className="relative z-10 flex cursor-default select-none items-center gap-1.5 rounded-full border border-[rgba(var(--theme-primary-rgb),0.35)] bg-[rgba(var(--theme-primary-rgb),0.15)] px-3 py-1 text-xs font-black tracking-widest text-[var(--theme-title-accent)] uppercase shadow-[0_0_15px_var(--theme-glow)] ring-1 ring-[rgba(var(--theme-primary-rgb),0.25)] sm:gap-2 sm:px-4 sm:py-1.5 sm:text-sm">
                                    <Compass className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                                    Side Quest
                                </span>
                            )}
                            {(game.is_special_release || isPoolSpecial) && (
                                <SpecialReleaseBadge variant="hero" label="Special Release" />
                            )}
                        </div>
                        <h2 className="line-clamp-2 text-2xl leading-[1.15] font-black tracking-tighter text-white drop-shadow-md sm:text-4xl md:text-5xl">
                            {game.title}
                        </h2>
                        <p className="mt-auto truncate pb-1 text-xs font-medium text-zinc-400 sm:text-sm">
                            Indicado por:{" "}
                            {game.nominator ? (
                                <span className="font-bold text-white transition-colors hover:text-[var(--theme-primary)]">
                                    <UserLink
                                        userId={game.nominator.id}
                                        name={game.nominator.name}
                                        username={game.nominator.username}
                                    />
                                </span>
                            ) : (
                                <span className="font-bold text-white">Anônimo</span>
                            )}
                        </p>
                    </div>
                </div>
            </div>

            {/* Info Side */}
            <div className="relative z-10 flex w-full flex-1 flex-col justify-between bg-theme-card/90 p-6 pt-0 backdrop-blur-sm sm:p-8 sm:pt-4">
                <div className="space-y-4">
                    {progress && progress.status !== "SUGGESTED" ? (
                        <div className="pt-2">
                            <ThemedProgressBar
                                value={progress.progress_percentage}
                                status={
                                    progress.status === "COMPLETED" ||
                                    progress.status === "DROPPED" ||
                                    progress.status === "SUGGESTED"
                                        ? progress.status
                                        : "ACTIVE"
                                }
                                label={
                                    <span>
                                        Progresso{" "}
                                        {progress.status === "COMPLETED"
                                            ? "Finalizado"
                                            : progress.status === "DROPPED"
                                              ? "Dropado"
                                              : "Atual"}
                                    </span>
                                }
                                rightElement={<HltbBadge hours={game.hltb_time} className="h-5" />}
                                size={isMain ? "lg" : "md"}
                                showValue
                                showMilestones
                            />
                        </div>
                    ) : (
                        <div className={isMain ? "pt-2" : "pt-3"}>
                            <HltbBadge hours={game.hltb_time} className="h-5" />
                        </div>
                    )}
                </div>

                {/* Actions Buttons */}
                <div className={`${isMain ? "mt-8 gap-3" : "mt-6 gap-2"} flex flex-col`}>
                    {errorMessage && (
                        <div
                            role="alert"
                            className="flex items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-300 sm:text-sm"
                        >
                            <div className="flex min-w-0 items-center gap-2">
                                <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
                                <span>{errorMessage}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setErrorMessage(null)}
                                className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg px-3 text-xs font-bold text-red-300/80 uppercase transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]"
                            >
                                Fechar
                            </button>
                        </div>
                    )}

                    {!progress || progress.status === "SUGGESTED" ? (
                        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-white/5 bg-zinc-900/40 py-6">
                            <p className="px-4 text-center text-sm font-medium text-zinc-400">
                                Você não está participando desta quest com a comunidade.
                            </p>
                            <button
                                type="button"
                                disabled={isLoading}
                                onClick={handleJoin}
                                className={`mt-2 flex min-h-[44px] items-center justify-center gap-2 ${theme.bg} rounded-xl px-8 py-3 text-sm font-bold text-white shadow-[0_0_15px_var(--theme-glow)] transition-[transform,filter] hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 disabled:opacity-50`}
                            >
                                {activeAction === "JOIN" && (
                                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                )}
                                Entrar na Quest
                            </button>
                        </div>
                    ) : !isUpdating && progress.status === "COMPLETED" ? (
                        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-green-500/20 bg-green-500/10 py-6">
                            <CheckCircle
                                className="mb-1 h-10 w-10 text-green-500 drop-shadow-[0_0_8px_rgba(34,197,94,0.8)]"
                                aria-hidden="true"
                            />
                            <p className="text-center text-xl font-black text-green-500 drop-shadow-[0_0_8px_rgba(34,197,94,0.3)]">
                                Parabéns por finalizar!
                            </p>
                            <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
                                <Link
                                    href="/reviews"
                                    className="inline-flex min-h-[44px] items-center rounded-full bg-green-500 px-5 py-2 text-sm font-black tracking-widest text-zinc-950 uppercase shadow-[0_0_15px_rgba(34,197,94,0.3)] transition-[transform,background-color,box-shadow] hover:scale-105 hover:bg-green-400 hover:shadow-[0_0_20px_rgba(34,197,94,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]"
                                >
                                    Fazer Review
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => setIsUpdating(true)}
                                    className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-bold text-green-500/80 underline transition-colors hover:text-green-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]"
                                >
                                    Ajustar Progresso
                                </button>
                            </div>
                        </div>
                    ) : !isUpdating && progress.status === "DROPPED" ? (
                        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 py-6">
                            <XCircle
                                className="mb-1 h-10 w-10 text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]"
                                aria-hidden="true"
                            />
                            <p className="text-center text-xl font-black text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.3)]">
                                Sem problemas, na próxima vai!
                            </p>
                            <button
                                type="button"
                                onClick={() => setIsUpdating(true)}
                                className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-bold text-red-500/80 underline transition-colors hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]"
                            >
                                Ajustar Progresso
                            </button>
                        </div>
                    ) : isUpdating ? (
                        <div
                            onKeyDown={handleSliderKeyDown}
                            className="flex flex-col gap-4 rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 shadow-inner backdrop-blur-sm"
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold tracking-wider text-zinc-400 uppercase sm:text-sm">
                                    Ajustar Progresso
                                </span>
                                <span
                                    className={`text-2xl font-black tabular-nums sm:text-3xl ${theme.text}`}
                                >
                                    {percentage}%
                                </span>
                            </div>

                            <input
                                type="range"
                                aria-label="Ajustar porcentagem de progresso do jogo"
                                aria-valuenow={percentage}
                                min="0"
                                max="100"
                                value={percentage}
                                onKeyDown={handleSliderKeyDown}
                                onChange={(e) => setDraftPercentage(Number(e.target.value))}
                                className="h-3 w-full cursor-pointer appearance-none rounded-lg bg-zinc-950 accent-[var(--theme-primary)] transition-colors hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]"
                            />

                            <div className="grid grid-cols-4 gap-2">
                                {quickChips.map((chip) => (
                                    <button
                                        key={chip.label}
                                        type="button"
                                        disabled={isLoading}
                                        onClick={() => setDraftPercentage(chip.getValue())}
                                        className="min-h-[44px] rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-xs font-bold text-zinc-200 tabular-nums transition-[color,background-color,border-color] hover:border-[rgba(var(--theme-primary-rgb),0.55)] hover:bg-[rgba(var(--theme-primary-rgb),0.18)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] disabled:opacity-50"
                                    >
                                        {chip.label}
                                    </button>
                                ))}
                            </div>

                            <div className="mt-1 flex gap-3">
                                <button
                                    type="button"
                                    disabled={isLoading}
                                    onClick={handleUpdate}
                                    className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 ${theme.bg} rounded-xl py-3 text-sm font-bold text-white shadow-[0_0_15px_var(--theme-glow)] transition-[filter,transform] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] disabled:opacity-50`}
                                >
                                    {activeAction === "UPDATE" && (
                                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                    )}
                                    Salvar
                                </button>
                                <button
                                    type="button"
                                    disabled={isLoading}
                                    onClick={closeSlider}
                                    className="min-h-[44px] rounded-xl bg-zinc-800 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] disabled:opacity-50"
                                >
                                    Cancelar
                                </button>
                            </div>
                        </div>
                    ) : pendingConfirm !== null ? (
                        <div
                            className={`flex flex-col gap-3 rounded-xl border p-4 ${
                                pendingConfirm === "COMPLETE"
                                    ? "border-green-500/30 bg-green-500/10"
                                    : "border-red-500/30 bg-red-500/10"
                            }`}
                        >
                            <p
                                className={`text-center text-sm font-bold ${
                                    pendingConfirm === "COMPLETE" ? "text-green-300" : "text-red-300"
                                }`}
                            >
                                {pendingConfirm === "COMPLETE"
                                    ? `Confirmar conclusão de "${game.title}"? Isso registrará XP e medalha.`
                                    : `Confirmar drop de "${game.title}"? Você poderá ajustar depois.`}
                            </p>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    disabled={isLoading}
                                    onClick={pendingConfirm === "COMPLETE" ? handleComplete : handleDrop}
                                    className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border py-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] disabled:opacity-50 ${
                                        pendingConfirm === "COMPLETE"
                                            ? "border-green-500/50 bg-green-500/20 text-green-300 hover:bg-green-500/30"
                                            : "border-red-500/50 bg-red-500/20 text-red-300 hover:bg-red-500/30"
                                    }`}
                                >
                                    {activeAction === pendingConfirm && (
                                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                    )}
                                    {pendingConfirm === "COMPLETE"
                                        ? "Confirmar Conclusão"
                                        : "Confirmar Drop"}
                                </button>
                                <button
                                    type="button"
                                    disabled={isLoading}
                                    onClick={() => setPendingConfirm(null)}
                                    className="min-h-[44px] rounded-xl bg-zinc-800 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] disabled:opacity-50"
                                >
                                    Cancelar
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <button
                                type="button"
                                disabled={isLoading}
                                onClick={() => {
                                    setErrorMessage(null);
                                    setPendingConfirm(null);
                                    setDraftPercentage(null);
                                    setIsUpdating(true);
                                }}
                                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-zinc-800 py-3.5 text-sm font-bold text-white transition-colors hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] disabled:opacity-50"
                            >
                                <RefreshCw className="h-5 w-5" aria-hidden="true" />
                                ATUALIZAR PROGRESSO
                            </button>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    disabled={isLoading}
                                    onClick={() => {
                                        setErrorMessage(null);
                                        setPendingConfirm("COMPLETE");
                                    }}
                                    className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-green-500/20 bg-green-500/10 py-3 text-sm font-bold text-green-400 transition-colors hover:border-green-500/40 hover:bg-green-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] disabled:opacity-50"
                                >
                                    <CheckCircle className="h-5 w-5" aria-hidden="true" />
                                    COMPLETAR
                                </button>
                                <button
                                    type="button"
                                    disabled={isLoading}
                                    onClick={() => {
                                        setErrorMessage(null);
                                        setPendingConfirm("DROP");
                                    }}
                                    className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 py-3 text-sm font-bold text-red-400 transition-colors hover:border-red-500/40 hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] disabled:opacity-50"
                                >
                                    <XCircle className="h-5 w-5" aria-hidden="true" />
                                    DROPAR
                                </button>
                            </div>
                            {isMain && (
                                <Link
                                    href="/board"
                                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-900/60 py-2.5 text-xs font-black tracking-widest text-zinc-300 uppercase transition-[color,background-color,border-color,transform] hover:border-[rgba(var(--theme-primary-rgb),0.4)] hover:bg-[rgba(var(--theme-primary-rgb),0.12)] hover:text-[var(--theme-title-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] active:scale-[0.98]"
                                >
                                    <Scroll className="h-4 w-4 text-rose-400" aria-hidden="true" />
                                    <span>Ver Mural de Contratos</span>
                                </Link>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
