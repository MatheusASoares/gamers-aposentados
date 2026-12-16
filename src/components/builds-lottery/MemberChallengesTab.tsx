"use client";

import { useState } from "react";
import { CheckCircle2, Flame, ShieldAlert, Swords, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { respondToBuildChallenge } from "@/app/lib/builds-lottery-actions";
import type {
    BuildChallengeDTO,
    BuildChallengeStatusValue,
    SavedBuildDTO,
} from "@/types/builds-lottery";

interface MemberChallengesTabProps {
    received: BuildChallengeDTO[];
    sent: BuildChallengeDTO[];
    isAuthenticated: boolean;
    dbReady: boolean;
    onRequestLogin: () => void;
    onChallengeUpdated: (updated: BuildChallengeDTO, build: SavedBuildDTO | null) => void;
}

const CHALLENGE_STATUS_BADGE: Record<
    BuildChallengeStatusValue,
    { label: string; className: string }
> = {
    PENDING: {
        label: "Pendente",
        className: "border-amber-500/50 bg-amber-950/40 text-amber-300",
    },
    ACCEPTED: {
        label: "Aceito",
        className: "border-cyan-500/50 bg-cyan-950/40 text-cyan-300",
    },
    COMPLETED: {
        label: "Concluído",
        className: "border-emerald-500/50 bg-emerald-950/40 text-emerald-300",
    },
    DECLINED: {
        label: "Recusado",
        className: "border-zinc-500/40 bg-zinc-800/70 text-zinc-400",
    },
};

export function MemberChallengesTab({
    received,
    sent,
    isAuthenticated,
    dbReady,
    onRequestLogin,
    onChallengeUpdated,
}: MemberChallengesTabProps) {
    const [busyId, setBusyId] = useState<string | null>(null);
    const [notice, setNotice] = useState("");

    if (!isAuthenticated) {
        return (
            <div className="glass-card rounded-2xl p-8 text-center space-y-4">
                <Swords className="mx-auto h-10 w-10 text-theme-primary" />
                <div className="space-y-1">
                    <h3 className="font-heading text-lg font-black text-white">
                        Roleta de Contrato
                    </h3>
                    <p className="text-sm text-zinc-300 max-w-md mx-auto">
                        Entre na sua conta para receber, aceitar e concluir desafios de builds enviados pelos colegas da guilda.
                    </p>
                </div>
                <Button
                    type="button"
                    onClick={onRequestLogin}
                    className="min-h-[44px] bg-theme-primary px-5 py-2 text-sm font-bold text-white"
                >
                    Entrar para Ver Contratos
                </Button>
            </div>
        );
    }

    if (!dbReady) {
        return (
            <div className="glass-card rounded-2xl p-6 text-center space-y-2 border-amber-500/40">
                <h3 className="text-base font-bold text-amber-300">
                    Banco de dados aguardando migration
                </h3>
                <p className="text-sm text-zinc-300">
                    A tabela <code className="text-amber-200">build_challenges</code> ainda não foi aplicada neste ambiente.
                </p>
            </div>
        );
    }

    const handleRespond = async (
        challengeId: string,
        action: "ACCEPT" | "DECLINE" | "COMPLETE",
    ) => {
        setBusyId(challengeId);
        setNotice("");
        try {
            const res = await respondToBuildChallenge({ challengeId, action });
            if ("challenge" in res) onChallengeUpdated(res.challenge, res.build);
            if (!res.success) setNotice(res.error);
        } catch {
            setNotice("Não foi possível confirmar a resposta. Atualize a página para conferir o contrato.");
        } finally {
            setBusyId(null);
        }
    };

    const renderChallengeCard = (
        challenge: BuildChallengeDTO,
        direction: "received" | "sent",
    ) => {
        const badge = CHALLENGE_STATUS_BADGE[challenge.status];
        const peer =
            direction === "received" ? challenge.challenger : challenge.recipient;

        return (
            <div
                key={challenge.id}
                className="glass-card rounded-2xl p-4 sm:p-5 space-y-3"
            >
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                variant="outline"
                                className="border-cyan-500/40 bg-cyan-950/30 px-2.5 py-0.5 text-xs font-bold text-cyan-300"
                            >
                                {challenge.rollSnapshot.gameTitle} • {challenge.patchVersion}
                            </Badge>
                            <Badge className={cn("border px-2.5 py-0.5 text-xs font-bold", badge.className)}>
                                {badge.label}
                            </Badge>
                            {challenge.isChaosMode && (
                                <Badge className="border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-xs font-bold text-rose-200">
                                    <Flame className="mr-1 h-3 w-3" />
                                    Caos
                                </Badge>
                            )}
                        </div>
                        <h4 className="font-heading text-base font-black text-white">
                            {challenge.characterName}
                        </h4>
                        <p className="text-xs font-bold text-zinc-400">
                            {direction === "received" ? "Desafiado por: " : "Enviado para: "}
                            <span className="text-zinc-200">
                                {peer.name || peer.username || "Membro"}
                            </span>
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {challenge.rollSnapshot.slots.map((s) => (
                        <div
                            key={s.slotKey}
                            className="rounded-xl border border-white/10 bg-zinc-900/80 p-2.5"
                        >
                            <span className="block text-xs font-bold text-cyan-400 truncate">
                                {s.slotLabel}
                            </span>
                            <span className="block text-xs font-bold text-white truncate">
                                {s.nodeName}
                            </span>
                        </div>
                    ))}
                </div>

                {challenge.challengerNote && (
                    <p className="rounded-xl border border-white/10 bg-zinc-900/70 px-3 py-2 text-xs font-medium text-zinc-200 italic">
                        &quot;{challenge.challengerNote}&quot;
                    </p>
                )}

                {direction === "received" && challenge.status === "PENDING" && (
                    <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                            type="button"
                            disabled={busyId === challenge.id}
                            onClick={() => handleRespond(challenge.id, "ACCEPT")}
                            className="min-h-[44px] flex-1 gap-2 bg-theme-primary px-3.5 py-2 text-xs font-bold text-white"
                        >
                            <CheckCircle2 className="h-4 w-4" />
                            Aceitar Contrato
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={busyId === challenge.id}
                            onClick={() => handleRespond(challenge.id, "DECLINE")}
                            className="min-h-[44px] gap-2 border-red-500/30 px-3.5 py-2 text-xs font-bold text-red-300"
                        >
                            <XCircle className="h-4 w-4" />
                            Recusar
                        </Button>
                    </div>
                )}

                {direction === "received" && challenge.status === "ACCEPTED" && (
                    <Button
                        type="button"
                        disabled={busyId === challenge.id}
                        onClick={() => handleRespond(challenge.id, "COMPLETE")}
                        className="min-h-[44px] w-full gap-2 bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                        <CheckCircle2 className="h-4 w-4" />
                        Marcar Contrato como Concluído
                    </Button>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-6">
            {notice && <p role="status" className="text-sm text-amber-200">{notice}</p>}
            <section className="space-y-3">
                <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4.5 w-4.5 text-amber-400" />
                    <h3 className="text-base font-bold text-white">
                        Contratos Recebidos ({received.length})
                    </h3>
                </div>
                {received.length === 0 ? (
                    <p className="glass-card rounded-2xl p-6 text-center text-sm text-zinc-400">
                        Você ainda não recebeu nenhum desafio de build.
                    </p>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {received.map((c) => renderChallengeCard(c, "received"))}
                    </div>
                )}
            </section>

            <section className="space-y-3">
                <div className="flex items-center gap-2">
                    <Swords className="h-4.5 w-4.5 text-cyan-400" />
                    <h3 className="text-base font-bold text-white">
                        Contratos Enviados ({sent.length})
                    </h3>
                </div>
                {sent.length === 0 ? (
                    <p className="glass-card rounded-2xl p-6 text-center text-sm text-zinc-400">
                        Sorteie uma build e clique em &quot;Desafiar Amigo&quot; para enviar seu primeiro contrato.
                    </p>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {sent.map((c) => renderChallengeCard(c, "sent"))}
                    </div>
                )}
            </section>
        </div>
    );
}
