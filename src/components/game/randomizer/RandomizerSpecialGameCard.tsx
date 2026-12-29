"use client";

import { useState, useRef, useEffect, type KeyboardEvent as ReactKeyboardEvent } from "react";
import Image from "next/image";
import { Loader2, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { GameSearchResult, GameAutocomplete } from "@/components/ui/game-autocomplete";
import { SpecialProposalDTO } from "@/app/lib/special-game-actions";
import { calculateSpecialProposalThresholds } from "@/lib/quest-validation";
import { ActivePauseVotingBanner } from "@/components/game/ActivePauseVotingBanner";
import { QuestType, LockStatus } from "./types";

interface PastGame {
    id: string;
    title: string;
    cover_url: string | null;
    igdb_id: string | null;
}

interface RandomizerSpecialGameCardProps {
    questType: QuestType;
    pendingProposals: SpecialProposalDTO[];
    currentUserId: string;
    currentUserEmail: string;
    lockStatus: LockStatus;
    pastIncompleteGames: PastGame[];
    activeMemberCount?: number;
    onProposalUpdated?: () => void;
    onFetchPastGames: () => Promise<void>;
    onInsertSpecialGame: (game: {
        id?: string;
        igdbId?: string | null;
        nome: string;
        imageUrl?: string | null;
    }) => Promise<boolean>;
    isInsertingSpecial: boolean;
}

export function RandomizerSpecialGameCard({
    questType,
    pendingProposals,
    currentUserId,
    currentUserEmail,
    lockStatus,
    pastIncompleteGames,
    activeMemberCount,
    onProposalUpdated,
    onFetchPastGames,
    onInsertSpecialGame,
    isInsertingSpecial,
}: RandomizerSpecialGameCardProps) {
    const [specialGameSearchOpen, setSpecialGameSearchOpen] = useState(false);
    const [selectedSearchedGame, setSelectedSearchedGame] = useState<GameSearchResult | null>(null);
    const [selectedPastGameId, setSelectedPastGameId] = useState<string>("");
    const [isPastDropdownOpen, setIsPastDropdownOpen] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState<number>(0);

    const triggerRef = useRef<HTMLButtonElement>(null);
    const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

    const effectiveMembers = activeMemberCount ?? 2;
    const { approvalQuorum } = calculateSpecialProposalThresholds(effectiveMembers);

    const options = [{ id: "", title: "-- Selecione um Jogo --" }, ...pastIncompleteGames];

    useEffect(() => {
        if (isPastDropdownOpen) {
            optionRefs.current[highlightedIndex]?.focus();
        }
    }, [isPastDropdownOpen, highlightedIndex]);

    const closeDropdown = (returnFocus = false) => {
        setIsPastDropdownOpen(false);
        if (returnFocus) {
            triggerRef.current?.focus();
        }
    };

    const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const currentIdx = Math.max(
                0,
                options.findIndex((o) => o.id === selectedPastGameId),
            );
            setHighlightedIndex(currentIdx);
            setIsPastDropdownOpen(true);
        } else if (event.key === "Escape" && isPastDropdownOpen) {
            event.preventDefault();
            closeDropdown(true);
        }
    };

    const handleListboxKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        if (event.key === "ArrowDown") {
            event.preventDefault();
            setHighlightedIndex((prev) => (prev + 1) % options.length);
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setHighlightedIndex((prev) => (prev - 1 + options.length) % options.length);
        } else if (event.key === "Home") {
            event.preventDefault();
            setHighlightedIndex(0);
        } else if (event.key === "End") {
            event.preventDefault();
            setHighlightedIndex(options.length - 1);
        } else if (event.key === "Escape") {
            event.preventDefault();
            closeDropdown(true);
        } else if (event.key === "Tab") {
            closeDropdown(false);
        }
    };

    const handleProposeSearchGame = async () => {
        if (!selectedSearchedGame) return;
        const success = await onInsertSpecialGame({
            igdbId: selectedSearchedGame.id,
            nome: selectedSearchedGame.nome,
            imageUrl: selectedSearchedGame.imageUrl,
        });
        if (success) {
            setSelectedSearchedGame(null);
            setSpecialGameSearchOpen(false);
        }
    };

    const handleProposePastGame = async () => {
        const game = pastIncompleteGames.find((g) => g.id === selectedPastGameId);
        if (!game) return;
        const success = await onInsertSpecialGame({
            id: game.id,
            igdbId: game.igdb_id,
            nome: game.title,
            imageUrl: game.cover_url,
        });
        if (success) {
            setSelectedPastGameId("");
            setIsPastDropdownOpen(false);
        }
    };

    return (
        <div className="glass-card border border-theme bg-theme-card flex flex-col gap-4 rounded-2xl p-6 shadow-2xl backdrop-blur-md">
            <div className="mb-2">
                <h3 className="text-balance text-sm font-black tracking-widest text-primary uppercase">
                    Pausa Ativa / Lançamento Especial ({questType === "MAIN" ? "Main Quest" : "Side Quest"})
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                    Proponha um jogo especial fora do sorteio tradicional. Requer aprovação da guilda para se tornar a Quest Ativa.
                </p>
            </div>

            {/* Active Voting Proposals */}
            {pendingProposals.length > 0 && (
                <div className="my-1">
                    <ActivePauseVotingBanner
                        proposals={pendingProposals}
                        currentUserId={currentUserId}
                        currentUserEmail={currentUserEmail}
                        activeMemberCount={effectiveMembers}
                        onVoted={onProposalUpdated}
                    />
                </div>
            )}

            {lockStatus.locked ? (
                <div
                    role="status"
                    aria-live="polite"
                    className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-center"
                >
                    <p className="text-xs font-black tracking-wider text-red-400 uppercase">
                        Pausa Bloqueada
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                        {lockStatus.message || "Já existe um jogo ativo para esta quest."}
                    </p>
                </div>
            ) : (
                <>
                    {/* Action Buttons */}
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                setSpecialGameSearchOpen(false);
                                if (pastIncompleteGames.length === 0) {
                                    onFetchPastGames();
                                }
                            }}
                            className={cn(
                                "no-theme min-h-11 rounded-xl border px-3 py-3 text-xs font-black tracking-widest uppercase transition-[border-color,background-color,color,box-shadow] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                                !specialGameSearchOpen
                                    ? "border-primary/60 bg-primary/20 text-white shadow-[0_0_15px_var(--theme-glow)]"
                                    : "border-white/10 bg-zinc-950/30 text-zinc-400 hover:text-white",
                            )}
                        >
                            Jogos Incompletos
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setSpecialGameSearchOpen(true);
                                setSelectedPastGameId("");
                            }}
                            className={cn(
                                "no-theme min-h-11 rounded-xl border px-3 py-3 text-xs font-black tracking-widest uppercase transition-[border-color,background-color,color,box-shadow] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                                specialGameSearchOpen
                                    ? "border-primary/60 bg-primary/20 text-white shadow-[0_0_15px_var(--theme-glow)]"
                                    : "border-white/10 bg-zinc-950/30 text-zinc-400 hover:text-white",
                            )}
                        >
                            Buscar Novo (IGDB)
                        </button>
                    </div>

                    {/* Dynamic content */}
                    {specialGameSearchOpen ? (
                        <div className="mt-2 flex flex-col gap-3">
                            {!selectedSearchedGame ? (
                                <GameAutocomplete
                                    onSelect={(game) => {
                                        setSelectedSearchedGame(game);
                                    }}
                                    onCancel={() => {
                                        setSpecialGameSearchOpen(false);
                                        setSelectedSearchedGame(null);
                                    }}
                                />
                            ) : (
                                <div className="flex flex-col gap-3">
                                    <div className="flex min-w-0 items-center rounded-xl border border-white/5 bg-zinc-950/50 p-3">
                                        <div className="relative mr-4 h-16 w-12 shrink-0 overflow-hidden rounded border border-white/5 bg-zinc-900">
                                            {selectedSearchedGame.imageUrl && (
                                                <Image
                                                    src={selectedSearchedGame.imageUrl}
                                                    alt={selectedSearchedGame.nome}
                                                    fill
                                                    sizes="48px"
                                                    unoptimized
                                                    className="object-cover"
                                                />
                                            )}
                                        </div>
                                        <h4 className="min-w-0 flex-1 truncate text-sm font-black tracking-wide text-white">
                                            {selectedSearchedGame.nome}
                                        </h4>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedSearchedGame(null)}
                                            aria-label="Limpar jogo selecionado"
                                            className="no-theme flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                        >
                                            <X className="h-5 w-5" aria-hidden="true" />
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleProposeSearchGame}
                                        disabled={isInsertingSpecial || lockStatus?.locked}
                                        className="no-theme flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/60 bg-primary py-3.5 text-xs sm:text-sm font-black tracking-widest text-primary-foreground uppercase shadow-[0_0_20px_var(--theme-glow)] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 transition-[filter,transform,opacity] active:scale-95 tabular-nums"
                                    >
                                        {isInsertingSpecial ? (
                                            <>
                                                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                                Enviando Proposta…
                                            </>
                                        ) : (
                                            `Propor Pausa Ativa (Quórum ${approvalQuorum}/${effectiveMembers})`
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="mt-2 flex flex-col gap-3">
                            {pastIncompleteGames.length === 0 ? (
                                <button
                                    type="button"
                                    onClick={onFetchPastGames}
                                    className="no-theme min-h-11 w-full rounded-xl border border-dashed border-white/15 px-3 py-3 text-xs font-bold text-zinc-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                    Carregar Jogos Passados Dropados/Incompletos
                                </button>
                            ) : (
                                <div className="relative flex flex-col gap-3">
                                    {/* Accessible ARIA listbox dropdown */}
                                    <button
                                        ref={triggerRef}
                                        type="button"
                                        aria-haspopup="listbox"
                                        aria-expanded={isPastDropdownOpen}
                                        aria-controls="past-games-listbox"
                                        aria-label="Selecionar jogo passado incompleto"
                                        onClick={() => {
                                            if (isPastDropdownOpen) {
                                                closeDropdown(false);
                                            } else {
                                                const currentIdx = Math.max(
                                                    0,
                                                    options.findIndex((o) => o.id === selectedPastGameId),
                                                );
                                                setHighlightedIndex(currentIdx);
                                                setIsPastDropdownOpen(true);
                                            }
                                        }}
                                        onKeyDown={handleTriggerKeyDown}
                                        className="no-theme flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-zinc-950 p-3 text-left text-sm font-bold text-white transition-colors hover:border-white/25 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                    >
                                        <span className="min-w-0 truncate">
                                            {selectedPastGameId
                                                ? pastIncompleteGames.find((g) => g.id === selectedPastGameId)?.title
                                                : "-- Selecione um Jogo --"}
                                        </span>
                                        <ChevronDown
                                            aria-hidden="true"
                                            className={cn(
                                                "h-4 w-4 shrink-0 text-zinc-400 transition-transform",
                                                isPastDropdownOpen && "rotate-180",
                                            )}
                                        />
                                    </button>

                                    {isPastDropdownOpen && (
                                        <>
                                            <div
                                                aria-hidden="true"
                                                className="fixed inset-0 z-40 bg-transparent"
                                                onClick={() => closeDropdown(false)}
                                            />
                                            <div
                                                id="past-games-listbox"
                                                role="listbox"
                                                aria-label="Jogos passados incompletos"
                                                onKeyDown={handleListboxKeyDown}
                                                className="custom-scrollbar absolute top-full left-0 z-50 mt-1 max-h-60 w-full overflow-y-auto overscroll-contain rounded-xl border border-white/10 bg-zinc-950 p-1 shadow-2xl"
                                            >
                                                {options.map((opt, idx) => {
                                                    const isSelected = selectedPastGameId === opt.id;
                                                    return (
                                                        <button
                                                            key={opt.id || "__empty__"}
                                                            ref={(el) => {
                                                                optionRefs.current[idx] = el;
                                                            }}
                                                            type="button"
                                                            role="option"
                                                            aria-selected={isSelected}
                                                            onClick={() => {
                                                                setSelectedPastGameId(opt.id);
                                                                closeDropdown(true);
                                                            }}
                                                            className={cn(
                                                                "no-theme flex min-h-11 w-full items-center rounded-lg px-3 py-2.5 text-left text-sm font-bold transition-colors hover:bg-zinc-900 focus-visible:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                                                                opt.id === ""
                                                                    ? "text-zinc-400 hover:text-white"
                                                                    : "text-white",
                                                                isSelected &&
                                                                    opt.id !== "" &&
                                                                    "bg-primary/20 text-primary",
                                                            )}
                                                        >
                                                            <span className="min-w-0 truncate">{opt.title}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </>
                                    )}

                                    {selectedPastGameId && (
                                        <button
                                            type="button"
                                            onClick={handleProposePastGame}
                                            disabled={isInsertingSpecial || lockStatus?.locked}
                                            className="no-theme flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/60 bg-primary py-3.5 text-xs sm:text-sm font-black tracking-widest text-primary-foreground uppercase shadow-[0_0_20px_var(--theme-glow)] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 transition-[filter,transform,opacity] active:scale-95 tabular-nums"
                                        >
                                            {isInsertingSpecial ? (
                                                <>
                                                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                                    Enviando Proposta…
                                                </>
                                            ) : (
                                                `Propor Jogo Passado (Quórum ${approvalQuorum}/${effectiveMembers})`
                                            )}
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
