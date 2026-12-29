"use client";

import { useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { SpecialProposalDTO, voteSpecialGameProposal } from "@/app/lib/special-game-actions";
import { SpecialReleaseBadge } from "./SpecialReleaseBadge";
import { Check, X, Loader2, Swords, Compass } from "lucide-react";

interface ActivePauseVotingToastProps {
    proposals: SpecialProposalDTO[];
    currentUserId?: string;
}

export function ActivePauseVotingToast({
    proposals,
    currentUserId,
}: ActivePauseVotingToastProps) {
    const router = useRouter();
    const pathname = usePathname();
    const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
    const [dismissedMap, setDismissedMap] = useState<Record<string, boolean>>({});
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // Suprime o toast em /randomizer onde o ActivePauseVotingBanner já está visível
    if (pathname?.startsWith("/randomizer")) {
        return null;
    }

    // Encontrar apenas propostas onde o usuário atual NÃO é o proponente e AINDA NÃO votou
    const pendingActionableProposals = proposals.filter((p) => {
        if (dismissedMap[p.id]) return false;
        const isProposer = p.proposer_id === currentUserId;
        const hasVoted = p.votes.some((v) => v.user_id === currentUserId);
        return !isProposer && !hasVoted;
    });

    if (pendingActionableProposals.length === 0) {
        return null;
    }

    const proposal = pendingActionableProposals[0];
    const isMain = proposal.quest_type === "MAIN_QUEST";
    const questLabel = isMain ? "Main Quest" : "Side Quest";
    const isLoading = actionLoadingId === proposal.id;

    const handleVote = async (approved: boolean) => {
        setActionLoadingId(proposal.id);
        setErrorMessage(null);
        try {
            const res = await voteSpecialGameProposal(proposal.id, approved);
            if (res.success) {
                setDismissedMap((prev) => ({ ...prev, [proposal.id]: true }));
                router.refresh();
            } else {
                setErrorMessage(res.error || "Erro ao registrar voto. Tente novamente.");
            }
        } catch (err) {
            console.error("Erro ao votar via toast:", err);
            setErrorMessage("Erro de conexão ao registrar voto. Tente novamente.");
        } finally {
            setActionLoadingId(null);
        }
    };

    return (
        <aside
            aria-label="Notificação de Votação de Pausa Ativa"
            className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-[calc(100%-2rem)] max-w-sm sm:max-w-md animate-in slide-in-from-bottom-4 duration-500 motion-reduce:animate-none"
        >
            <div className="relative overflow-hidden rounded-2xl border border-theme bg-theme-card p-4 sm:p-5 shadow-[0_0_30px_var(--theme-glow)] backdrop-blur-xl">
                {/* Accent ambient bar on top */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-primary/80 to-secondary" aria-hidden="true" />

                {/* Dismiss button */}
                <button
                    type="button"
                    onClick={() => {
                        setErrorMessage(null);
                        setDismissedMap((prev) => ({ ...prev, [proposal.id]: true }));
                    }}
                    className="no-theme absolute top-2 right-2 flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    title="Dispensar notificação"
                    aria-label="Dispensar notificação"
                >
                    <X className="h-4 w-4" aria-hidden="true" />
                </button>

                {/* Header */}
                <div className="mb-3 flex items-center gap-2 pr-12">
                    <SpecialReleaseBadge variant="compact" label="Pausa Ativa" />
                    <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-black uppercase ${
                            isMain ? "text-amber-400 bg-amber-400/10" : "text-secondary bg-secondary/15"
                        }`}
                    >
                        {isMain ? (
                            <Swords className="h-3 w-3" aria-hidden="true" />
                        ) : (
                            <Compass className="h-3 w-3" aria-hidden="true" />
                        )}
                        {questLabel}
                    </span>
                </div>

                {/* Content info */}
                <div className="flex items-center gap-3">
                    {proposal.game_cover_url && (
                        <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-white/10 shadow-sm">
                            <Image
                                src={proposal.game_cover_url}
                                alt={proposal.game_title}
                                fill
                                sizes="64px"
                                unoptimized
                                className="object-cover"
                            />
                        </div>
                    )}
                    <div className="min-w-0 flex-1">
                        <h4 className="text-sm sm:text-base font-black text-white line-clamp-1">
                            {proposal.game_title}
                        </h4>
                        <p className="text-xs text-zinc-300 line-clamp-2">
                            <strong className="text-primary">
                                {proposal.proposer.name || proposal.proposer.username || "Um membro da guilda"}
                            </strong>{" "}
                            propôs iniciar este jogo agora. Aceita o consenso da guilda?
                        </p>
                    </div>
                </div>

                {/* Inline Error Feedback */}
                {errorMessage && (
                    <div
                        role="alert"
                        aria-live="polite"
                        className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-300"
                    >
                        {errorMessage}
                    </div>
                )}

                {/* Actions (Thumb-friendly on mobile, dual button row) */}
                <div className="mt-4 flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => handleVote(true)}
                        disabled={isLoading}
                        className="no-theme flex min-h-11 sm:min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-primary/60 bg-primary px-3.5 py-2.5 text-xs font-black uppercase text-primary-foreground shadow-[0_0_15px_var(--theme-glow)] transition-[filter,transform,opacity] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        ) : (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Aceitar e Iniciar
                    </button>
                    <button
                        type="button"
                        onClick={() => handleVote(false)}
                        disabled={isLoading}
                        className="no-theme flex min-h-11 sm:min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900 px-3.5 py-2.5 text-xs font-bold uppercase text-zinc-400 transition-[background-color,color,transform] hover:bg-red-500/10 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Recusar
                    </button>
                </div>
            </div>
        </aside>
    );
}
