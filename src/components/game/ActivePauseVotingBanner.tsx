"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { SpecialProposalDTO, voteSpecialGameProposal, cancelSpecialGameProposal } from "@/app/lib/special-game-actions";
import { calculateSpecialProposalThresholds } from "@/lib/quest-validation";
import { SpecialReleaseBadge } from "./SpecialReleaseBadge";
import { Check, CheckCircle2, X, Ban, Loader2, Gamepad2, Swords, Compass, Users } from "lucide-react";

interface ActivePauseVotingBannerProps {
    proposals: SpecialProposalDTO[];
    currentUserId?: string;
    currentUserEmail?: string;
    activeMemberCount?: number;
    onVoted?: () => void;
}

export function ActivePauseVotingBanner({
    proposals,
    currentUserId,
    activeMemberCount,
    onVoted,
}: ActivePauseVotingBannerProps) {
    const router = useRouter();
    const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
    const [statusMessage, setStatusMessage] = useState<{ id: string; text: string; type: "success" | "error" } | null>(null);

    if (!proposals || proposals.length === 0) {
        return null;
    }

    const handleVote = async (proposalId: string, approved: boolean) => {
        setActionLoadingId(proposalId);
        setStatusMessage(null);
        try {
            const res = await voteSpecialGameProposal(proposalId, approved);
            if (res.success) {
                setStatusMessage({
                    id: proposalId,
                    text: res.message || (approved ? "Voto afirmativo registrado!" : "Proposta recusada."),
                    type: "success",
                });
                onVoted?.();
                router.refresh();
            } else {
                setStatusMessage({
                    id: proposalId,
                    text: res.error || "Erro ao registrar voto.",
                    type: "error",
                });
            }
        } catch (err) {
            console.error("Erro ao votar:", err);
            setStatusMessage({ id: proposalId, text: "Erro de conexão ao votar.", type: "error" });
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleCancel = async (proposalId: string) => {
        setActionLoadingId(proposalId);
        setStatusMessage(null);
        try {
            const res = await cancelSpecialGameProposal(proposalId);
            if (res.success) {
                setStatusMessage({
                    id: proposalId,
                    text: res.message || "Proposta cancelada.",
                    type: "success",
                });
                onVoted?.();
                router.refresh();
            } else {
                setStatusMessage({
                    id: proposalId,
                    text: res.error || "Erro ao cancelar proposta.",
                    type: "error",
                });
            }
        } catch (err) {
            console.error("Erro ao cancelar:", err);
            setStatusMessage({ id: proposalId, text: "Erro de conexão ao cancelar.", type: "error" });
        } finally {
            setActionLoadingId(null);
        }
    };

    return (
        <div className="w-full space-y-4">
            {proposals.map((proposal) => {
                const isProposer = currentUserId === proposal.proposer_id;
                const hasVoted = proposal.votes.some((v) => v.user_id === currentUserId);
                const isTargetPlayer = !isProposer;
                const questLabel = proposal.quest_type === "MAIN_QUEST" ? "Main Quest" : "Side Quest";
                const isMain = proposal.quest_type === "MAIN_QUEST";
                const isLoading = actionLoadingId === proposal.id;
                const msg = statusMessage?.id === proposal.id ? statusMessage : null;
                const approvedVotesCount = proposal.votes.filter((v) => v.approved).length;
                const effectiveMemberCount =
                    proposal.active_member_count ??
                    activeMemberCount ??
                    Math.max(2, proposal.votes.length);
                const quorumTarget =
                    proposal.approval_quorum ??
                    calculateSpecialProposalThresholds(effectiveMemberCount).approvalQuorum;
                const remainingVotes = Math.max(0, quorumTarget - approvedVotesCount);

                return (
                    <div
                        key={proposal.id}
                        className="@container group relative overflow-hidden rounded-2xl border border-primary/50 bg-theme-card p-4 sm:p-5 shadow-[0_0_25px_var(--theme-glow)] transition-[border-color,box-shadow] duration-300 hover:border-primary"
                    >
                        {/* Ambient glow decoration */}
                        <div className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
                        <div className="pointer-events-none absolute -left-20 -bottom-20 h-48 w-48 rounded-full bg-secondary/10 blur-3xl" />

                        {/* Layout: Single row when container is wide (Dashboard), stacked when inside half-width Randomizer column or mobile */}
                        <div className="relative z-10 flex flex-col gap-4 @3xl:flex-row @3xl:items-center @3xl:justify-between">
                            {/* Left: Box Art + Title + Badges */}
                            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                                {/* Crisp Box Art */}
                                <div className="relative h-20 w-16 sm:h-24 sm:w-18 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-zinc-900 shadow-md">
                                    {proposal.game_cover_url ? (
                                        <Image
                                            src={proposal.game_cover_url}
                                            alt={proposal.game_title}
                                            fill
                                            sizes="96px"
                                            unoptimized
                                            className="object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center text-zinc-600">
                                            <Gamepad2 className="h-6 w-6" aria-hidden="true" />
                                        </div>
                                    )}
                                </div>

                                {/* Texts & Badges */}
                                <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <SpecialReleaseBadge variant="compact" label="Pausa Ativa" />
                                        <span
                                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-black uppercase tracking-wider ${
                                                isMain
                                                    ? "bg-amber-400/15 text-amber-400 border border-amber-400/30"
                                                    : "bg-secondary/15 text-secondary border border-secondary/30"
                                            }`}
                                        >
                                            {isMain ? (
                                                <Swords className="h-3 w-3" aria-hidden="true" />
                                            ) : (
                                                <Compass className="h-3 w-3" aria-hidden="true" />
                                            )}
                                            {questLabel}
                                        </span>
                                        <span className="inline-flex items-center gap-1 text-xs font-bold text-zinc-400 tabular-nums">
                                            <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                                            Quórum: {approvedVotesCount}/{quorumTarget} ({effectiveMemberCount} ativos)
                                        </span>
                                    </div>

                                    <h3 className="text-balance text-base sm:text-lg font-black tracking-tight text-white line-clamp-2 @3xl:line-clamp-1 break-words">
                                        {proposal.game_title}
                                    </h3>

                                    <p className="text-xs sm:text-sm font-medium text-zinc-300">
                                        {isProposer ? (
                                            <span>
                                                Você propôs esta Pausa Ativa.{" "}
                                                {remainingVotes > 0 ? (
                                                    <>
                                                        Falta{remainingVotes > 1 ? "m" : ""}{" "}
                                                        <strong className="text-white tabular-nums">
                                                            {remainingVotes} {remainingVotes === 1 ? "voto" : "votos"}
                                                        </strong>{" "}
                                                        para atingir o quórum ({approvedVotesCount}/{quorumTarget}).
                                                    </>
                                                ) : (
                                                    "Aguardando confirmação da guilda."
                                                )}
                                            </span>
                                        ) : (
                                            <span>
                                                <strong className="text-primary">
                                                    {proposal.proposer.name || proposal.proposer.username || "Um membro da guilda"}
                                                </strong>{" "}
                                                propôs Pausa Ativa para iniciar este jogo. Você aceita?
                                            </span>
                                        )}
                                    </p>
                                </div>
                            </div>

                            {/* Right: Actions / Buttons */}
                            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0 pt-2 @3xl:pt-0">
                                {isTargetPlayer && !hasVoted && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => handleVote(proposal.id, true)}
                                            disabled={isLoading}
                                            className="no-theme flex min-h-11 flex-1 @3xl:flex-none items-center justify-center gap-2 rounded-xl border border-primary/60 bg-primary px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-black uppercase tracking-wider text-primary-foreground shadow-[0_0_20px_var(--theme-glow)] transition-[filter,transform,opacity] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {isLoading ? (
                                                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                            ) : (
                                                <Check className="h-4 w-4" aria-hidden="true" />
                                            )}
                                            Aceitar e Iniciar
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVote(proposal.id, false)}
                                            disabled={isLoading}
                                            className="no-theme flex min-h-11 flex-1 @3xl:flex-none items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-900/80 px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-zinc-300 transition-[border-color,background-color,color,transform] hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            <X className="h-4 w-4" aria-hidden="true" />
                                            Recusar
                                        </button>
                                    </>
                                )}

                                {isTargetPlayer && hasVoted && (
                                    <span
                                        role="status"
                                        aria-live="polite"
                                        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs sm:text-sm font-black uppercase tracking-wider text-emerald-300"
                                    >
                                        <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                                        Você já votou ✓
                                    </span>
                                )}

                                {isProposer && (
                                    <button
                                        type="button"
                                        onClick={() => handleCancel(proposal.id)}
                                        disabled={isLoading}
                                        className="no-theme flex min-h-11 flex-1 @3xl:flex-none items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-900/80 px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-zinc-400 transition-[border-color,background-color,color,transform] hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {isLoading ? (
                                            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                        ) : (
                                            <Ban className="h-4 w-4" aria-hidden="true" />
                                        )}
                                        Cancelar Proposta
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Status / Feedback Alert Message */}
                        {msg && (
                            <div
                                role={msg.type === "error" ? "alert" : "status"}
                                aria-live="polite"
                                className={`mt-3 rounded-lg border px-3 py-2 text-xs font-bold ${
                                    msg.type === "success"
                                        ? "border-green-500/40 bg-green-500/10 text-green-400"
                                        : "border-red-500/40 bg-red-500/10 text-red-400"
                                }`}
                            >
                                {msg.text}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
