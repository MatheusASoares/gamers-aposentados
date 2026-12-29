"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { CampaignContract, CampaignContractProgress, Game } from "@prisma/client";
import {
    Scroll,
    Lock,
    CheckCircle2,
    Swords,
    Loader2,
    Compass,
    RotateCcw,
    Sparkles,
    Zap,
    ChevronLeft,
    ChevronRight,
    AlertTriangle,
    X,
} from "lucide-react";
import {
    generateNoticeBoardAction,
    generateManualNoticeBoardAction,
    completeContractAction,
    uncompleteContractAction,
    clearNoticeBoardAction,
} from "@/app/lib/notice-board-actions";
import { calculateCampaignProgressPercentage } from "@/lib/notice-board-utils";
import type { NoticeBoardActionResult } from "@/lib/notice-board-validation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ThemedProgressBar } from "@/components/ui/themed-progress-bar";
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogDescription,
    DialogHeader,
    DialogFooter,
} from "@/components/ui/dialog";

const DRAG_DEADZONE_PX = 6;

function getPreferredScrollBehavior(): ScrollBehavior {
    if (
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
        return "auto";
    }
    return "smooth";
}

function useDragScroll() {
    const ref = useRef<HTMLDivElement>(null);
    const pointerDownRef = useRef(false);
    const startXRef = useRef(0);
    const scrollLeftRef = useRef(0);
    const didDragRef = useRef(false);
    const [isDragging, setIsDragging] = useState(false);

    const onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!ref.current || e.button !== 0) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest("button, a, input, textarea, select, [role='button']")) {
            return;
        }
        pointerDownRef.current = true;
        didDragRef.current = false;
        startXRef.current = e.clientX;
        scrollLeftRef.current = ref.current.scrollLeft;
    };

    const endDrag = () => {
        pointerDownRef.current = false;
        setIsDragging(false);
    };

    const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!pointerDownRef.current || !ref.current) return;
        const delta = e.clientX - startXRef.current;
        if (!didDragRef.current) {
            if (Math.abs(delta) <= DRAG_DEADZONE_PX) {
                return;
            }
            didDragRef.current = true;
            setIsDragging(true);
        }
        e.preventDefault();
        const walk = delta * 1.5;
        ref.current.scrollLeft = scrollLeftRef.current - walk;
    };

    const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
        if (didDragRef.current) {
            e.preventDefault();
            e.stopPropagation();
            didDragRef.current = false;
        }
    };

    return {
        ref,
        isDragging,
        props: {
            onMouseDown,
            onMouseLeave: endDrag,
            onMouseUp: endDrag,
            onMouseMove,
            onClickCapture,
        },
    };
}

interface ContractWithProgress extends CampaignContract {
    user_progresses: CampaignContractProgress[];
}

interface NoticeBoardMuralClientProps {
    isPlayer: boolean;
    canClearContracts?: boolean;
    currentUserId?: string;
    mainGame: Game | null;
    sideGame: Game | null;
    mainContracts: ContractWithProgress[];
    sideContracts: ContractWithProgress[];
    showSideQuest?: boolean;
}

type FeedbackState =
    | {
          type: "error";
          message: string;
          retry?: () => void;
      }
    | {
          type: "success";
          message: string;
      }
    | null;

function resolveUserProgress(contract: ContractWithProgress, currentUserId?: string) {
    if (!contract.user_progresses || contract.user_progresses.length === 0) return undefined;
    if (currentUserId) {
        const found = contract.user_progresses.find((p) => p.user_id === currentUserId);
        if (found) return found;
    }
    return contract.user_progresses[0];
}

function centerActiveCard(ref: React.RefObject<HTMLDivElement | null>) {
    if (!ref.current) return;
    const container = ref.current;
    const activeCard = container.querySelector('[data-active-card="true"]') as HTMLElement | null;

    if (activeCard) {
        const containerWidth = container.clientWidth;
        const cardLeft = activeCard.offsetLeft;
        const cardWidth = activeCard.clientWidth;

        const scrollTarget = cardLeft - containerWidth / 2 + cardWidth / 2;
        container.scrollTo({
            left: Math.max(0, scrollTarget),
            behavior: getPreferredScrollBehavior(),
        });
    }
}

interface ContractLaneProps {
    icon: React.ReactNode;
    game: Game | null;
    contracts: ContractWithProgress[];
    badgeText: string;
    isMainQuest: boolean;
    isPlayer: boolean;
    canClearContracts: boolean;
    pendingActionKey: string | null;
    currentUserId?: string;
    onGenerateBoard: (gameId: string) => void;
    onClearBoard: (gameId: string) => void;
    onCompleteContract: (progressId: string) => void;
    onUncompleteContract: (progressId: string) => void;
}

function ContractLane({
    icon,
    game,
    contracts,
    badgeText,
    isMainQuest,
    isPlayer,
    canClearContracts,
    pendingActionKey,
    currentUserId,
    onGenerateBoard,
    onClearBoard,
    onCompleteContract,
    onUncompleteContract,
}: ContractLaneProps) {
    const {
        ref: dragRef,
        isDragging,
        props: { onMouseDown, onMouseLeave, onMouseUp, onMouseMove, onClickCapture },
    } = useDragScroll();
    const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
    const isCarousel = contracts.length > 4;

    const initialActiveIndex = useMemo(() => {
        const idx = contracts.findIndex(
            (c) => resolveUserProgress(c, currentUserId)?.status === "AVAILABLE",
        );
        return idx >= 0 ? idx : 0;
    }, [contracts, currentUserId]);

    const [activeIndex, setActiveIndex] = useState(initialActiveIndex);

    useEffect(() => {
        setActiveIndex(initialActiveIndex);
    }, [initialActiveIndex]);

    useEffect(() => {
        const timeout = setTimeout(() => {
            if (isCarousel || (typeof window !== "undefined" && window.innerWidth < 1024)) {
                centerActiveCard(dragRef);
            }
        }, 300);

        return () => clearTimeout(timeout);
    }, [contracts, dragRef, isCarousel]);

    const lastCompletedContractId = useMemo(() => {
        let bestOrder = -1;
        let bestId: string | null = null;
        for (const c of contracts) {
            if (
                resolveUserProgress(c, currentUserId)?.status === "COMPLETED" &&
                c.sequence_order > bestOrder
            ) {
                bestOrder = c.sequence_order;
                bestId = c.id;
            }
        }
        return bestId;
    }, [contracts, currentUserId]);

    const scrollToIndex = (index: number) => {
        const clamped = Math.max(0, Math.min(contracts.length - 1, index));
        setActiveIndex(clamped);
        const card = cardRefs.current[clamped];
        const container = dragRef.current;
        if (card && container) {
            const targetLeft = card.offsetLeft - container.clientWidth / 2 + card.clientWidth / 2;
            container.scrollTo({
                left: Math.max(0, targetLeft),
                behavior: getPreferredScrollBehavior(),
            });
        }
    };

    const handleCarouselKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (!isCarousel) return;
        if (e.key === "ArrowLeft") {
            e.preventDefault();
            scrollToIndex(activeIndex - 1);
        } else if (e.key === "ArrowRight") {
            e.preventDefault();
            scrollToIndex(activeIndex + 1);
        }
    };

    if (!game) {
        return (
            <div className="glass-card border-theme [background:var(--theme-card-bg)] flex min-h-[220px] flex-col items-center justify-center rounded-2xl [[data-theme=theme-pixel]_&]:rounded-none p-8 text-center">
                <div className="mb-3 text-zinc-400" aria-hidden="true">
                    {icon}
                </div>
                <h2 className="text-lg font-bold text-balance text-zinc-200">
                    Nenhuma Campanha Ativa
                </h2>
                <p className="mt-1 max-w-sm text-sm text-zinc-400">
                    Não há nenhum jogo definido como ativo nesta categoria no momento.
                </p>
            </div>
        );
    }

    const hasContracts = contracts.length > 0;
    const isGeneratingAi = pendingActionKey === `generate-ai:${game.id}`;
    const isGeneratingManual = pendingActionKey === `generate-manual:${game.id}`;
    const isGeneratingLane = isGeneratingAi || isGeneratingManual;
    const isClearingLane = pendingActionKey === `clear:${game.id}`;

    const completedContractsCount = contracts.filter(
        (c) => resolveUserProgress(c, currentUserId)?.status === "COMPLETED",
    ).length;
    const totalContractsCount = contracts.length;
    const totalCampaignPercentage = calculateCampaignProgressPercentage(contracts, currentUserId);

    return (
        <section className="space-y-4">
            {/* Lane Header */}
            <div className="glass-card border border-theme [background:var(--theme-card-bg)] relative flex min-h-[160px] flex-col justify-between gap-4 overflow-hidden rounded-2xl [[data-theme=theme-pixel]_&]:rounded-none p-4 sm:p-6 sm:min-h-[200px] sm:flex-row sm:items-center">
                {/* Ambient Dual-Layer Artwork Background (Desktop & Compact Mobile) */}
                {(game.artwork_url || game.cover_url) && (
                    <div className="pointer-events-none absolute inset-0">
                        <div
                            className="pointer-events-none absolute inset-0 z-0 bg-cover bg-center opacity-[0.22] mix-blend-luminosity blur-xl filter"
                            style={{
                                backgroundImage: `url(${game.artwork_url || game.cover_url})`,
                            }}
                        />
                        <img
                            src={(game.artwork_url || game.cover_url) ?? undefined}
                            alt=""
                            aria-hidden="true"
                            loading="lazy"
                            decoding="async"
                            className="pointer-events-none absolute inset-y-0 right-0 z-0 h-full w-[75%] sm:w-[55%] object-cover object-right opacity-[0.55] sm:opacity-[0.8] select-none"
                            style={{
                                maskImage: "linear-gradient(to right, transparent, black 35%)",
                                WebkitMaskImage:
                                    "linear-gradient(to right, transparent, black 35%)",
                            }}
                        />
                        <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-r from-zinc-950 via-zinc-950/90 to-zinc-950/35 sm:via-zinc-950/80 sm:to-transparent" />
                    </div>
                )}

                <div className="relative z-10 flex items-center gap-3.5 sm:gap-5 min-w-0 flex-1">
                    <div
                        aria-hidden="true"
                        className={cn(
                            "shrink-0 rounded-2xl [[data-theme=theme-pixel]_&]:rounded-none border bg-zinc-900/90 p-2.5 sm:p-3.5",
                            isMainQuest
                                ? "border-amber-400/30 text-amber-400"
                                : "[border-color:rgba(var(--theme-primary-rgb),0.4)] text-[var(--theme-title-accent)]",
                        )}
                    >
                        {icon}
                    </div>

                    <div className="space-y-1 sm:space-y-2 min-w-0 flex-1">
                        <div className="flex flex-col items-start gap-1 min-w-0">
                            <span
                                className={cn(
                                    "rounded-full [[data-theme=theme-pixel]_&]:rounded-none border px-2.5 py-0.5 text-xs font-black tracking-wider uppercase",
                                    isMainQuest
                                        ? "border-amber-400/30 bg-amber-400/10 text-amber-400"
                                        : "[border-color:rgba(var(--theme-primary-rgb),0.4)] [background-color:rgba(var(--theme-primary-rgb),0.12)] text-[var(--theme-title-accent)]",
                                )}
                            >
                                {badgeText}
                            </span>
                            <h2 className="text-shadow-glow text-xl sm:text-3xl md:text-4xl font-black tracking-tight text-balance text-white uppercase line-clamp-2 break-words">
                                {game.title}
                            </h2>
                        </div>
                        {(game.platform || game.hltb_time) && (
                            <p className="text-xs font-bold text-zinc-300 truncate">
                                {game.platform ? `Plataforma: ${game.platform}` : ""}
                                {game.platform && game.hltb_time ? " | " : ""}
                                {game.hltb_time ? (
                                    <span title="Estimativa HowLongToBeat (HLTB)">
                                        {`Tempo médio (~${game.hltb_time}h)`}
                                    </span>
                                ) : null}
                            </p>
                        )}

                        {hasContracts && (
                            <div className="pt-2 w-full max-w-sm sm:max-w-md">
                                <ThemedProgressBar
                                    value={totalCampaignPercentage}
                                    label={`Campanha: ${completedContractsCount}/${totalContractsCount} Contratos`}
                                    size="sm"
                                    showValue
                                    showMilestones
                                />
                            </div>
                        )}
                    </div>
                </div>

                {/* Admin Action: Generate / Clear Board */}
                {!hasContracts && isPlayer && (
                    <Button
                        type="button"
                        disabled={isGeneratingLane}
                        onClick={() => onGenerateBoard(game.id)}
                        className="no-theme relative z-20 shrink-0 min-h-11 w-full sm:w-auto rounded-xl [[data-theme=theme-pixel]_&]:rounded-none bg-theme-primary text-primary-foreground border border-[var(--theme-border)] px-5 py-2.5 text-xs font-black tracking-wider uppercase shadow-[0_4px_18px_var(--theme-glow)] transition-[transform,filter,box-shadow] motion-reduce:transition-none hover:brightness-110 active:scale-[0.98] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                    >
                        {isGeneratingLane ? (
                            <Loader2
                                aria-hidden="true"
                                className="mr-1.5 h-4 w-4 animate-spin motion-reduce:animate-none"
                            />
                        ) : (
                            <Scroll aria-hidden="true" className="mr-1.5 h-4 w-4" />
                        )}
                        {isGeneratingAi
                            ? "Invocando…"
                            : isGeneratingManual
                              ? "Criando…"
                              : "Summon Contracts"}
                    </Button>
                )}
                {hasContracts && canClearContracts && (
                    <Button
                        type="button"
                        disabled={isClearingLane}
                        onClick={() => onClearBoard(game.id)}
                        variant="destructive"
                        className="no-theme relative z-20 shrink-0 min-h-11 w-full sm:w-auto rounded-xl [[data-theme=theme-pixel]_&]:rounded-none border border-red-500/40 bg-red-950/85 px-5 py-2.5 text-xs font-black tracking-wider text-red-200 uppercase transition-[transform,background-color] motion-reduce:transition-none hover:bg-red-900 active:scale-[0.98] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                    >
                        {isClearingLane ? (
                            <Loader2
                                aria-hidden="true"
                                className="mr-1.5 h-4 w-4 animate-spin motion-reduce:animate-none"
                            />
                        ) : (
                            <Scroll aria-hidden="true" className="mr-1.5 h-4 w-4" />
                        )}
                        {isClearingLane ? "Limpando…" : "Clear Contracts"}
                    </Button>
                )}
            </div>

            {/* Contracts Shelf, AI Skeleton, or Empty State */}
            {!hasContracts && isGeneratingLane ? (
                <div
                    role="status"
                    aria-live="polite"
                    className="space-y-4"
                >
                    <div className="glass-card border-theme [background:var(--theme-card-bg)] flex flex-col items-center justify-center rounded-2xl [[data-theme=theme-pixel]_&]:rounded-none p-6 text-center">
                        <Loader2
                            aria-hidden="true"
                            className="mb-2 h-7 w-7 animate-spin motion-reduce:animate-none text-[var(--theme-title-accent)]"
                        />
                        <h3 className="text-sm sm:text-base font-black tracking-wider text-balance text-white uppercase">
                            {isGeneratingAi
                                ? "Invocando contratos com IA…"
                                : "Criando trilha clássica…"}
                        </h3>
                        <p className="mt-1 max-w-md text-xs text-zinc-300">
                            {isGeneratingAi
                                ? "Consultando a campanha para gerar capítulos e desafios. Isso pode levar alguns segundos."
                                : "Montando os 4 marcos balanceados da campanha."}
                        </p>
                    </div>
                    <div
                        aria-hidden="true"
                        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
                    >
                        {[1, 2, 3, 4].map((slot) => (
                            <div
                                key={slot}
                                className="glass-card border-theme [background:var(--theme-card-bg)] flex min-h-[210px] flex-col justify-between rounded-lg [[data-theme=theme-pixel]_&]:rounded-none p-5"
                            >
                                <div className="space-y-3 motion-safe:animate-pulse motion-reduce:animate-none">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="h-5 w-24 rounded bg-white/10 [[data-theme=theme-pixel]_&]:rounded-none" />
                                        <div className="h-5 w-16 rounded bg-white/10 [[data-theme=theme-pixel]_&]:rounded-none" />
                                    </div>
                                    <div className="h-5 w-3/4 rounded bg-white/10 [[data-theme=theme-pixel]_&]:rounded-none" />
                                    <div className="space-y-2 pt-2">
                                        <div className="h-3.5 w-full rounded bg-white/10 [[data-theme=theme-pixel]_&]:rounded-none" />
                                        <div className="h-3.5 w-5/6 rounded bg-white/10 [[data-theme=theme-pixel]_&]:rounded-none" />
                                        <div className="h-3.5 w-2/3 rounded bg-white/10 [[data-theme=theme-pixel]_&]:rounded-none" />
                                    </div>
                                </div>
                                <div className="mt-6 h-11 w-full rounded-xl bg-white/10 [[data-theme=theme-pixel]_&]:rounded-none motion-safe:animate-pulse motion-reduce:animate-none" />
                            </div>
                        ))}
                    </div>
                </div>
            ) : !hasContracts ? (
                <div className="glass-card border-theme [background:var(--theme-card-bg)] flex min-h-[180px] flex-col items-center justify-center rounded-2xl [[data-theme=theme-pixel]_&]:rounded-none p-8 text-center">
                    <Scroll className="mb-2 h-8 w-8 text-zinc-500" aria-hidden="true" />
                    <h3 className="text-sm font-black tracking-widest text-balance text-zinc-300 uppercase">
                        Board is Empty
                    </h3>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-400">
                        {isPlayer
                            ? "Nenhum contrato foi publicado para este jogo ainda. Clique em Summon Contracts acima para criar a trilha."
                            : "Aguardando os líderes da guilda publicarem os contratos desta campanha."}
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {/* Accessible Desktop Carousel Controls (> 4 contracts) */}
                    {isCarousel && (
                        <div className="hidden lg:flex items-center justify-between gap-3">
                            <p className="text-sm font-black tabular-nums text-zinc-200">
                                Contrato {activeIndex + 1} de {contracts.length}
                            </p>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={activeIndex <= 0}
                                    onClick={() => scrollToIndex(activeIndex - 1)}
                                    className="no-theme min-h-11 rounded-xl [[data-theme=theme-pixel]_&]:rounded-none border border-[var(--theme-border)] [background:var(--theme-card-bg)] px-3.5 text-xs font-bold tracking-wider text-zinc-100 uppercase transition-colors motion-reduce:transition-none hover:brightness-110 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]"
                                >
                                    <ChevronLeft className="mr-1 h-4 w-4" aria-hidden="true" />
                                    Anterior
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={activeIndex >= contracts.length - 1}
                                    onClick={() => scrollToIndex(activeIndex + 1)}
                                    className="no-theme min-h-11 rounded-xl [[data-theme=theme-pixel]_&]:rounded-none border border-[var(--theme-border)] [background:var(--theme-card-bg)] px-3.5 text-xs font-bold tracking-wider text-zinc-100 uppercase transition-colors motion-reduce:transition-none hover:brightness-110 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]"
                                >
                                    Próximo
                                    <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
                                </Button>
                            </div>
                        </div>
                    )}

                    <div
                        ref={dragRef}
                        role={isCarousel ? "region" : undefined}
                        aria-roledescription={isCarousel ? "carousel" : undefined}
                        aria-label={isCarousel ? `Contratos de ${game.title}` : undefined}
                        tabIndex={isCarousel ? 0 : undefined}
                        onKeyDown={isCarousel ? handleCarouselKeyDown : undefined}
                        onMouseDown={isCarousel ? onMouseDown : undefined}
                        onMouseLeave={isCarousel ? onMouseLeave : undefined}
                        onMouseUp={isCarousel ? onMouseUp : undefined}
                        onMouseMove={isCarousel ? onMouseMove : undefined}
                        onClickCapture={isCarousel ? onClickCapture : undefined}
                        className={cn(
                            "custom-scrollbar flex gap-4 overflow-x-auto snap-x snap-mandatory px-1 pt-1 pb-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]",
                            isCarousel
                                ? cn(
                                      "sm:gap-6 cursor-grab",
                                      isDragging && "cursor-grabbing select-none",
                                  )
                                : "lg:grid lg:grid-cols-4 lg:gap-4 xl:gap-5 lg:overflow-visible lg:snap-none lg:px-0",
                        )}
                    >
                        {contracts.map((contract, index) => {
                            const progress = resolveUserProgress(contract, currentUserId);
                            const status = progress?.status || "LOCKED";
                            const progressId = progress?.id || "";

                            const isLocked = status === "LOCKED";
                            const isCompleted = status === "COMPLETED";
                            const isAvailable = status === "AVAILABLE";
                            const canUndo = isCompleted && contract.id === lastCompletedContractId;

                            const isCompletingThis =
                                Boolean(progressId) && pendingActionKey === `complete:${progressId}`;
                            const isUncompletingThis =
                                Boolean(progressId) &&
                                pendingActionKey === `uncomplete:${progressId}`;
                            const actionDisabled =
                                !progressId || isClearingLane || isGeneratingLane;

                            let cardClasses =
                                "relative min-h-[230px] p-5 sm:p-6 rounded-lg [[data-theme=theme-pixel]_&]:rounded-none border-2 transition-[transform,box-shadow,border-color] motion-reduce:transition-none duration-300 flex flex-col justify-between overflow-hidden ";
                            if (isCarousel) {
                                cardClasses +=
                                    "w-[82vw] max-w-[320px] sm:w-88 shrink-0 snap-center ";
                            } else {
                                cardClasses +=
                                    "w-[82vw] max-w-[320px] shrink-0 snap-center lg:w-auto lg:max-w-none lg:min-w-0 lg:shrink ";
                            }

                            let cornerColorClass = "";
                            if (isLocked) {
                                cardClasses +=
                                    "[background:var(--theme-card-bg)] border-zinc-800/90 text-zinc-300 ";
                                cornerColorClass = "border-zinc-700";
                            } else if (isCompleted) {
                                cardClasses +=
                                    "[background:var(--theme-card-bg)] border-green-500/30 text-green-400 shadow-[0_4px_16px_rgba(34,197,94,0.08)] ";
                                cornerColorClass = "border-green-500/50";
                            } else {
                                cardClasses +=
                                    "[background:var(--theme-card-bg)] border-theme-primary text-zinc-100 shadow-[0_6px_22px_var(--theme-glow)] ring-1 ring-[var(--theme-primary)]/25 ";
                                cornerColorClass = "border-[var(--theme-primary)]";
                            }

                            return (
                                <div
                                    key={contract.id}
                                    ref={(el) => {
                                        cardRefs.current[index] = el;
                                    }}
                                    className={cardClasses}
                                    data-active-card={isAvailable ? "true" : "false"}
                                >
                                    {/* Cyberpunk-only corner brackets & subtle grid */}
                                    <div
                                        aria-hidden="true"
                                        className={`hidden [[data-theme=cyberpunk]_&]:block [html:not([data-theme])_&]:block pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t-2 border-l-2 ${cornerColorClass}`}
                                    />
                                    <div
                                        aria-hidden="true"
                                        className={`hidden [[data-theme=cyberpunk]_&]:block [html:not([data-theme])_&]:block pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 border-t-2 border-r-2 ${cornerColorClass}`}
                                    />
                                    <div
                                        aria-hidden="true"
                                        className={`hidden [[data-theme=cyberpunk]_&]:block [html:not([data-theme])_&]:block pointer-events-none absolute bottom-0 left-0 h-2.5 w-2.5 border-b-2 border-l-2 ${cornerColorClass}`}
                                    />
                                    <div
                                        aria-hidden="true"
                                        className={`hidden [[data-theme=cyberpunk]_&]:block [html:not([data-theme])_&]:block pointer-events-none absolute right-0 bottom-0 h-2.5 w-2.5 border-r-2 border-b-2 ${cornerColorClass}`}
                                    />
                                    <div
                                        aria-hidden="true"
                                        className="hidden [[data-theme=cyberpunk]_&]:block [html:not([data-theme])_&]:block pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(to_right,#808080_1px,transparent_1px),linear-gradient(to_bottom,#808080_1px,transparent_1px)] bg-[size:14px_24px] opacity-[0.02]"
                                    />

                                    <div className="relative z-10 flex flex-1 min-w-0 flex-col gap-3">
                                        {/* Card Header Info */}
                                        <div className="flex items-center justify-between gap-2 min-w-0">
                                            <span
                                                className={cn(
                                                    "whitespace-nowrap shrink-0 rounded-md [[data-theme=theme-pixel]_&]:rounded-none px-2 py-0.5 text-xs font-black tracking-wide",
                                                    isCompleted
                                                        ? "border border-green-500/30 bg-green-500/10 text-green-400"
                                                        : isAvailable
                                                          ? "border [border-color:rgba(var(--theme-primary-rgb),0.45)] [background-color:rgba(var(--theme-primary-rgb),0.14)] text-[var(--theme-title-accent)]"
                                                          : "border border-zinc-700/80 bg-zinc-900/90 text-zinc-300",
                                                )}
                                            >
                                                CONTRACT #{contract.sequence_order}
                                            </span>
                                            <span className="whitespace-nowrap text-sm font-black tabular-nums tracking-wider text-amber-400 shrink-0">
                                                {contract.progress_percentage}% Total
                                            </span>
                                        </div>

                                        {/* Title */}
                                        <h3
                                            className={cn(
                                                "text-base font-black tracking-tight text-balance break-words",
                                                isCompleted
                                                    ? "text-zinc-400 line-through"
                                                    : "text-white",
                                            )}
                                        >
                                            {contract.title}
                                        </h3>

                                        {/* Objective / Locked Scrim */}
                                        <div className="relative min-h-[104px] flex-1 min-w-0">
                                            <div
                                                aria-hidden={isLocked || undefined}
                                                inert={isLocked || undefined}
                                                className={cn(
                                                    "transition-opacity motion-reduce:transition-none duration-300",
                                                    isLocked
                                                        ? "pointer-events-none select-none opacity-25 blur-[6px]"
                                                        : "",
                                                )}
                                            >
                                                <p className="text-xs leading-relaxed font-medium text-zinc-200 break-words">
                                                    {contract.objective}
                                                </p>
                                            </div>

                                            {isLocked && (
                                                <div className="absolute inset-0 flex flex-col items-center justify-center rounded-lg [[data-theme=theme-pixel]_&]:rounded-none border border-white/10 bg-zinc-950/95 px-3 py-3 text-center">
                                                    <Lock
                                                        aria-hidden="true"
                                                        className="h-5 w-5 text-zinc-200"
                                                    />
                                                    <p className="mt-1.5 text-xs font-black tracking-widest text-zinc-100 uppercase">
                                                        Contract Locked
                                                    </p>
                                                    <p className="mt-0.5 text-xs font-medium text-zinc-300">
                                                        Conclua o contrato anterior para desbloquear
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="relative z-10 mt-auto pt-4">
                                        {isCompleted && (
                                            <div className="flex flex-col gap-2">
                                                <div className="flex items-center justify-center gap-2 py-1 text-xs font-black tracking-wider text-green-400 uppercase">
                                                    <CheckCircle2
                                                        className="h-4 w-4"
                                                        aria-hidden="true"
                                                    />
                                                    Contract Completed!
                                                </div>
                                                {canUndo && (
                                                    <Button
                                                        type="button"
                                                        disabled={
                                                            actionDisabled || isUncompletingThis
                                                        }
                                                        onClick={() =>
                                                            onUncompleteContract(progressId)
                                                        }
                                                        variant="outline"
                                                        className="no-theme min-h-11 w-full rounded-xl [[data-theme=theme-pixel]_&]:rounded-none border border-white/15 bg-transparent text-xs font-bold tracking-wider text-zinc-300 uppercase transition-colors motion-reduce:transition-none hover:border-white/30 hover:bg-white/5 hover:text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]"
                                                    >
                                                        {isUncompletingThis ? (
                                                            <Loader2
                                                                aria-hidden="true"
                                                                className="mr-1.5 h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                                                            />
                                                        ) : (
                                                            <RotateCcw
                                                                aria-hidden="true"
                                                                className="mr-1.5 h-3.5 w-3.5"
                                                            />
                                                        )}
                                                        {isUncompletingThis
                                                            ? "Desfazendo…"
                                                            : "Desfazer Compleção"}
                                                    </Button>
                                                )}
                                            </div>
                                        )}

                                        {isAvailable && (
                                            <Button
                                                type="button"
                                                disabled={actionDisabled || isCompletingThis}
                                                onClick={() => onCompleteContract(progressId)}
                                                className="no-theme min-h-12 w-full rounded-xl [[data-theme=theme-pixel]_&]:rounded-none bg-theme-primary text-primary-foreground px-3 py-3 text-xs xl:text-sm font-black tracking-wider uppercase shadow-[0_4px_18px_var(--theme-glow)] transition-[transform,filter,box-shadow] motion-reduce:transition-none hover:brightness-110 active:scale-[0.99] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                                            >
                                                {isCompletingThis ? (
                                                    <Loader2
                                                        aria-hidden="true"
                                                        className="mr-1.5 h-4 w-4 animate-spin motion-reduce:animate-none"
                                                    />
                                                ) : (
                                                    <CheckCircle2
                                                        aria-hidden="true"
                                                        className="mr-1.5 h-4 w-4"
                                                    />
                                                )}
                                                {isCompletingThis
                                                    ? "Concluindo…"
                                                    : "Complete Contract"}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </section>
    );
}

export function NoticeBoardMuralClient({
    isPlayer,
    canClearContracts = false,
    currentUserId,
    mainGame,
    sideGame,
    mainContracts,
    sideContracts,
    showSideQuest = true,
}: NoticeBoardMuralClientProps) {
    const router = useRouter();
    const [pendingActionKey, setPendingActionKey] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
    const [targetGameId, setTargetGameId] = useState<string | null>(null);

    const runAction = useCallback(
        async (
            actionKey: string,
            action: () => Promise<NoticeBoardActionResult>,
            options: {
                fallbackError: string;
                successMessage: string;
                retry?: () => void;
            },
        ) => {
            setFeedback(null);
            setPendingActionKey(actionKey);
            try {
                const res = await action();
                if (res.success) {
                    setFeedback({ type: "success", message: options.successMessage });
                    router.refresh();
                } else {
                    setFeedback({
                        type: "error",
                        message: res.error || options.fallbackError,
                        retry: options.retry,
                    });
                }
            } catch {
                setFeedback({
                    type: "error",
                    message: options.fallbackError,
                    retry: options.retry,
                });
            } finally {
                setPendingActionKey(null);
            }
        },
        [router],
    );

    const handleGenerateBoard = (gameId: string) => {
        setTargetGameId(gameId);
        setIsConfirmOpen(true);
    };

    const executeGenerateAi = useCallback(
        (gameId: string) => {
            void runAction(`generate-ai:${gameId}`, () => generateNoticeBoardAction(gameId), {
                fallbackError:
                    "Não foi possível gerar os contratos com IA. Verifique seus tokens ou tente a trilha clássica.",
                successMessage: "Contratos gerados com IA com sucesso.",
                retry: () => executeGenerateAi(gameId),
            });
        },
        [runAction],
    );

    const executeGenerateManual = useCallback(
        (gameId: string) => {
            void runAction(
                `generate-manual:${gameId}`,
                () => generateManualNoticeBoardAction(gameId),
                {
                    fallbackError:
                        "Não foi possível criar a trilha clássica agora. Tente novamente em instantes.",
                    successMessage: "Trilha clássica criada com sucesso.",
                    retry: () => executeGenerateManual(gameId),
                },
            );
        },
        [runAction],
    );

    const executeClearBoard = useCallback(
        (gameId: string) => {
            void runAction(`clear:${gameId}`, () => clearNoticeBoardAction(gameId), {
                fallbackError:
                    "Não foi possível limpar os contratos desta campanha. Tente novamente.",
                successMessage: "Contratos da campanha removidos com sucesso.",
                retry: () => executeClearBoard(gameId),
            });
        },
        [runAction],
    );

    const handleCompleteContract = useCallback(
        (progressId: string) => {
            if (!progressId) return;
            void runAction(`complete:${progressId}`, () => completeContractAction(progressId), {
                fallbackError: "Não foi possível concluir este contrato. Tente novamente.",
                successMessage: "Contrato concluído com sucesso.",
                retry: () => handleCompleteContract(progressId),
            });
        },
        [runAction],
    );

    const handleUncompleteContract = useCallback(
        (progressId: string) => {
            if (!progressId) return;
            void runAction(
                `uncomplete:${progressId}`,
                () => uncompleteContractAction(progressId),
                {
                    fallbackError:
                        "Não foi possível desfazer a conclusão do contrato. Tente novamente.",
                    successMessage: "Conclusão do contrato desfeita.",
                    retry: () => handleUncompleteContract(progressId),
                },
            );
        },
        [runAction],
    );

    const confirmGenerateBoard = () => {
        if (!targetGameId) return;
        const gameId = targetGameId;
        setIsConfirmOpen(false);
        executeGenerateAi(gameId);
    };

    const confirmGenerateManualBoard = () => {
        if (!targetGameId) return;
        const gameId = targetGameId;
        setIsConfirmOpen(false);
        executeGenerateManual(gameId);
    };

    const handleClearBoard = (gameId: string) => {
        setTargetGameId(gameId);
        setIsClearConfirmOpen(true);
    };

    const confirmClearBoard = () => {
        if (!targetGameId) return;
        const gameId = targetGameId;
        setIsClearConfirmOpen(false);
        executeClearBoard(gameId);
    };

    return (
        <div className="relative min-h-screen w-full overflow-x-hidden">
            {/* Background effects */}
            <div className="absolute inset-0 z-0 bg-gradient-to-b from-transparent via-black/30 to-black/50" />
            <div className="pointer-events-none absolute inset-0 z-0 bg-[url('/noise.svg')] opacity-[0.03] mix-blend-overlay" />

            <div className="relative z-10 mx-auto flex w-full max-w-[1920px] flex-col gap-6 sm:gap-12 px-2 sm:px-6 pt-4 pb-24 sm:py-8 sm:pb-12 md:px-8 lg:px-12 lg:py-12">
                {/* Header Area */}
                <div className="flex flex-col justify-between gap-6 sm:gap-8 border-b border-white/5 pb-6 sm:pb-8 lg:flex-row lg:items-end">
                    <div className="space-y-1 sm:space-y-2 min-w-0">
                        <h1 className="text-shadow-glow mb-1.5 sm:mb-2 text-3xl font-black tracking-tight text-balance text-white uppercase sm:text-4xl lg:text-5xl">
                            BOARD
                        </h1>
                        <p className="text-xs sm:text-base md:text-lg font-medium tracking-wide text-zinc-300">
                            Backlog fatigue ends here. Take up your contracts, defeat the bosses,
                            and finish the story.
                        </p>
                    </div>
                </div>

                {/* Accessible Inline Feedback Banners */}
                {feedback?.type === "error" && (
                    <div
                        role="alert"
                        className="glass-card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl [[data-theme=theme-pixel]_&]:rounded-none border border-red-500/40 bg-red-950/90 p-4 text-red-100"
                    >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                            <AlertTriangle
                                aria-hidden="true"
                                className="mt-0.5 h-5 w-5 shrink-0 text-red-300"
                            />
                            <p className="text-sm font-medium leading-relaxed break-words">
                                {feedback.message}
                            </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {feedback.retry && (
                                <Button
                                    type="button"
                                    disabled={pendingActionKey !== null}
                                    onClick={feedback.retry}
                                    variant="outline"
                                    className="no-theme min-h-11 rounded-xl [[data-theme=theme-pixel]_&]:rounded-none border border-red-400/50 bg-red-900/50 px-4 text-xs font-black tracking-wider text-red-100 uppercase transition-colors motion-reduce:transition-none hover:bg-red-900 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                                >
                                    Tentar novamente
                                </Button>
                            )}
                            <Button
                                type="button"
                                variant="ghost"
                                aria-label="Fechar aviso de erro"
                                onClick={() => setFeedback(null)}
                                className="no-theme min-h-11 min-w-11 rounded-xl [[data-theme=theme-pixel]_&]:rounded-none p-2 text-red-200 transition-colors motion-reduce:transition-none hover:bg-red-900/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                            >
                                <X aria-hidden="true" className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                )}

                {feedback?.type === "success" && (
                    <div
                        role="status"
                        aria-live="polite"
                        className="glass-card flex items-center justify-between gap-3 rounded-2xl [[data-theme=theme-pixel]_&]:rounded-none border border-emerald-500/40 bg-emerald-950/85 p-4 text-emerald-100"
                    >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                            <CheckCircle2
                                aria-hidden="true"
                                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"
                            />
                            <p className="text-sm font-medium leading-relaxed break-words">
                                {feedback.message}
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="ghost"
                            aria-label="Fechar notificação"
                            onClick={() => setFeedback(null)}
                            className="no-theme min-h-11 min-w-11 shrink-0 rounded-xl [[data-theme=theme-pixel]_&]:rounded-none p-2 text-emerald-200 transition-colors motion-reduce:transition-none hover:bg-emerald-900/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                        >
                            <X aria-hidden="true" className="h-4 w-4" />
                        </Button>
                    </div>
                )}

                {/* Main Quest Lane */}
                <ContractLane
                    icon={<Swords className="h-8 w-8" aria-hidden="true" />}
                    game={mainGame}
                    contracts={mainContracts}
                    badgeText="Main Quest"
                    isMainQuest
                    isPlayer={isPlayer}
                    canClearContracts={canClearContracts}
                    pendingActionKey={pendingActionKey}
                    currentUserId={currentUserId}
                    onGenerateBoard={handleGenerateBoard}
                    onClearBoard={handleClearBoard}
                    onCompleteContract={handleCompleteContract}
                    onUncompleteContract={handleUncompleteContract}
                />

                {/* Side Quest Lane (omitted when ONLY_MAIN and no active Side Quest) */}
                {(showSideQuest || Boolean(sideGame)) && (
                    <ContractLane
                        icon={<Compass className="h-8 w-8" aria-hidden="true" />}
                        game={sideGame}
                        contracts={sideContracts}
                        badgeText="Side Quest"
                        isMainQuest={false}
                        isPlayer={isPlayer}
                        canClearContracts={canClearContracts}
                        pendingActionKey={pendingActionKey}
                        currentUserId={currentUserId}
                        onGenerateBoard={handleGenerateBoard}
                        onClearBoard={handleClearBoard}
                        onCompleteContract={handleCompleteContract}
                        onUncompleteContract={handleUncompleteContract}
                    />
                )}

                {/* Confirmation Modal - Dual-Option Card Layout */}
                <Dialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
                    <DialogContent className="rounded-2xl [[data-theme=theme-pixel]_&]:rounded-none [[data-theme=theme-pixel]_&]:[&_button]:rounded-none border border-theme [background:var(--theme-card-bg)] p-6 sm:p-8 sm:max-w-xl shadow-2xl backdrop-blur-2xl overscroll-contain">
                        <DialogHeader className="space-y-2 text-left">
                            <div className="flex items-center gap-2">
                                <span
                                    aria-hidden="true"
                                    className="h-2 w-2 rounded-full [[data-theme=theme-pixel]_&]:rounded-none bg-theme-primary"
                                />
                                <span className="text-xs font-black tracking-widest text-[var(--theme-title-accent)] uppercase">
                                    Notice Board Generator
                                </span>
                            </div>
                            <DialogTitle className="text-xl sm:text-2xl font-black tracking-tight text-balance text-white uppercase">
                                Como deseja gerar os contratos?
                            </DialogTitle>
                            <DialogDescription className="text-xs sm:text-sm text-zinc-300 font-medium">
                                Escolha o modo de criação da sua trilha de progresso para a
                                campanha.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {/* Option 1: IA Avançada */}
                            <button
                                type="button"
                                onClick={confirmGenerateBoard}
                                className="no-theme group relative flex flex-col justify-between rounded-2xl [[data-theme=theme-pixel]_&]:rounded-none border [border-color:rgba(var(--theme-primary-rgb),0.45)] [background-color:rgba(var(--theme-primary-rgb),0.1)] p-5 text-left transition-[transform,border-color,background-color,box-shadow] motion-reduce:transition-none hover:border-theme-primary hover:[background-color:rgba(var(--theme-primary-rgb),0.18)] hover:shadow-[0_6px_22px_var(--theme-glow)] active:scale-[0.98] min-h-[160px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                            >
                                <div className="space-y-3 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <div
                                            aria-hidden="true"
                                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl [[data-theme=theme-pixel]_&]:rounded-none [background-color:rgba(var(--theme-primary-rgb),0.2)] text-[var(--theme-title-accent)] border [border-color:rgba(var(--theme-primary-rgb),0.4)]"
                                        >
                                            <Sparkles className="h-5 w-5" aria-hidden="true" />
                                        </div>
                                        <span className="rounded-full [[data-theme=theme-pixel]_&]:rounded-none [background-color:rgba(var(--theme-primary-rgb),0.18)] border [border-color:rgba(var(--theme-primary-rgb),0.4)] px-2 py-0.5 text-xs font-black uppercase tracking-wider text-[var(--theme-title-accent)]">
                                            IA Gemini
                                        </span>
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-black text-balance text-white uppercase tracking-wider">
                                            Invocar com IA
                                        </h3>
                                        <p className="mt-1 text-xs text-zinc-300 leading-relaxed font-medium">
                                            Gera capítulos e chefes reais baseados na história
                                            autêntica do jogo.
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-4 flex items-center gap-1.5 text-xs font-black uppercase text-[var(--theme-title-accent)] tracking-wider">
                                    <span>Gerar Trilha</span>
                                    <span
                                        aria-hidden="true"
                                        className="transition-transform motion-reduce:transition-none group-hover:translate-x-1"
                                    >
                                        →
                                    </span>
                                </div>
                            </button>

                            {/* Option 2: Trilha Manual */}
                            <button
                                type="button"
                                onClick={confirmGenerateManualBoard}
                                className="no-theme group relative flex flex-col justify-between rounded-2xl [[data-theme=theme-pixel]_&]:rounded-none border border-white/15 bg-white/[0.04] p-5 text-left transition-[transform,border-color,background-color] motion-reduce:transition-none hover:border-[var(--theme-border)] hover:bg-white/[0.08] active:scale-[0.98] min-h-[160px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                            >
                                <div className="space-y-3 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <div
                                            aria-hidden="true"
                                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl [[data-theme=theme-pixel]_&]:rounded-none bg-white/10 text-[var(--theme-title-accent)] border border-white/15"
                                        >
                                            <Zap className="h-5 w-5" aria-hidden="true" />
                                        </div>
                                        <span
                                            title="0 Tokens — criação instantânea sem consumir sua cota mensal de IA"
                                            className="rounded-full [[data-theme=theme-pixel]_&]:rounded-none bg-white/5 border border-white/15 px-2 py-0.5 text-xs font-black uppercase tracking-wider text-zinc-200"
                                        >
                                            Gratuito (sem IA)
                                        </span>
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-black text-balance text-white uppercase tracking-wider">
                                            Trilha Clássica
                                        </h3>
                                        <p className="mt-1 text-xs text-zinc-300 leading-relaxed font-medium">
                                            4 marcos balanceados de 25% a 100% para progressão ágil,
                                            sem gastar tokens.
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-4 flex items-center gap-1.5 text-xs font-black uppercase text-[var(--theme-title-accent)] tracking-wider">
                                    <span>Criar Manual</span>
                                    <span
                                        aria-hidden="true"
                                        className="transition-transform motion-reduce:transition-none group-hover:translate-x-1"
                                    >
                                        →
                                    </span>
                                </div>
                            </button>
                        </div>

                        <div className="mt-6 flex justify-end">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setIsConfirmOpen(false)}
                                className="no-theme min-h-11 rounded-xl [[data-theme=theme-pixel]_&]:rounded-none border border-white/15 bg-white/5 px-5 text-xs font-black tracking-wider text-zinc-200 uppercase transition-colors motion-reduce:transition-none hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]"
                            >
                                Cancelar
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>

                {/* Clear Confirmation Modal */}
                <Dialog open={isClearConfirmOpen} onOpenChange={setIsClearConfirmOpen}>
                    <DialogContent className="rounded-2xl [[data-theme=theme-pixel]_&]:rounded-none [[data-theme=theme-pixel]_&]:[&_button]:rounded-none border border-theme [background:var(--theme-card-bg)] p-6 sm:max-w-md overscroll-contain">
                        <DialogHeader className="space-y-1">
                            <DialogTitle className="text-xl font-black tracking-tight text-balance text-white uppercase">
                                Limpar contratos desta campanha?
                            </DialogTitle>
                            <DialogDescription className="text-sm text-zinc-300">
                                Todos os contratos desta campanha serão removidos e o progresso nos
                                contratos voltará para 0%. O jogo continuará na sua biblioteca.
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter className="mt-6 flex flex-row justify-end gap-3">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setIsClearConfirmOpen(false)}
                                className="no-theme min-h-12 rounded-xl [[data-theme=theme-pixel]_&]:rounded-none border border-white/15 bg-white/5 px-6 py-3 text-sm font-black tracking-wider text-zinc-200 uppercase transition-colors motion-reduce:transition-none hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]"
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                onClick={confirmClearBoard}
                                className="no-theme min-h-12 rounded-xl [[data-theme=theme-pixel]_&]:rounded-none bg-red-600 px-6 py-3 text-sm font-black tracking-wider text-white uppercase shadow-[0_4px_15px_rgba(220,38,38,0.3)] transition-[transform,background-color] motion-reduce:transition-none hover:bg-red-500 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                            >
                                Limpar contratos
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}
