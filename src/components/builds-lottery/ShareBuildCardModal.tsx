"use client";

import { useState } from "react";
import {
    Check,
    Copy,
    Download,
    Loader2,
    Send,
    Share2,
    Swords,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { createBuildChallenge } from "@/app/lib/builds-lottery-actions";
import { encodeBuildSeed } from "@/lib/builds-lottery/share-seed";
import {
    formatShareMarkdown,
    renderBuildCardToBlob,
} from "@/lib/builds-lottery/share-card";
import type {
    BuildChallengeDTO,
    ChallengeMemberOption,
    RollSnapshot,
} from "@/types/builds-lottery";

interface ShareBuildCardModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    snapshot: RollSnapshot;
    shareCode?: string | null;
    guildId?: string | null;
    guildName?: string | null;
    isAuthenticated: boolean;
    members: ChallengeMemberOption[];
    onRequestLogin: () => void;
    onChallengeCreated: (challenge: BuildChallengeDTO) => void;
}

export function ShareBuildCardModal({
    open,
    onOpenChange,
    snapshot,
    shareCode,
    guildId,
    guildName,
    isAuthenticated,
    members,
    onRequestLogin,
    onChallengeCreated,
}: ShareBuildCardModalProps) {
    const [copiedText, setCopiedText] = useState(false);
    const [copiedLink, setCopiedLink] = useState(false);
    const [downloadingPng, setDownloadingPng] = useState(false);
    const [selectedMemberId, setSelectedMemberId] = useState("");
    const selectedMember = members.find((member) => member.userId === selectedMemberId);
    const [copyError, setCopyError] = useState("");
    const [challengerNote, setChallengerNote] = useState("");
    const [sendingChallenge, setSendingChallenge] = useState(false);
    const [challengeFeedback, setChallengeFeedback] = useState<{
        type: "success" | "error";
        message: string;
    } | null>(null);

    const buildShareUrl = (code?: string | null) => {
        if (typeof window === "undefined") return "";
        const url = new URL("/builds-lottery", window.location.origin);
        url.searchParams.set("game", snapshot.gameId);
        if (code) url.searchParams.set("share", code);
        else url.hash = "seed=" + encodeBuildSeed(snapshot);
        return url.toString();
    };

    const handleCopyText = async () => {
        setCopyError("");
        try {
            const markdown = formatShareMarkdown(snapshot, buildShareUrl(shareCode), guildName);
            await navigator.clipboard.writeText(markdown);
        } catch {
            setCopyError("Não foi possível copiar. Confira a permissão de cópia do navegador.");
            return;
        }
        setCopiedText(true);
        setTimeout(() => setCopiedText(false), 2000);
    };

    const handleCopyLink = async () => {
        setCopyError("");
        try {
            await navigator.clipboard.writeText(buildShareUrl(shareCode));
        } catch {
            setCopyError("Não foi possível copiar o link. Tente compartilhar o texto ou o cartão.");
            return;
        }
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
    };

    const handleDownloadCardPng = async () => {
        setDownloadingPng(true);
        const blob = await renderBuildCardToBlob(snapshot, guildName);
        setDownloadingPng(false);
        if (!blob) return;

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `builds-lottery-${snapshot.gameId}.png`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleSendChallenge = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isAuthenticated) {
            onOpenChange(false);
            onRequestLogin();
            return;
        }
        if (!selectedMember || sendingChallenge) return;

        setChallengeFeedback(null);
        setSendingChallenge(true);

        const res = await createBuildChallenge({
            recipientId: selectedMemberId,
            guildId: selectedMember.source === "guild" ? guildId ?? null : null,
            snapshot,
            characterName: snapshot.characterName,
            challengerNote: challengerNote.trim() || null,
        }).catch(() => null).finally(() => setSendingChallenge(false));
        if (!res) {
            setChallengeFeedback({ type: "error", message: "Falha de conexão. Confira os contratos enviados antes de repetir." });
            return;
        }
        if (!res.success || !res.challenge) {
            setChallengeFeedback({
                type: "error",
                message: res.error || "Erro ao enviar desafio.",
            });
            return;
        }

        onChallengeCreated(res.challenge);
        setSelectedMemberId("");
        setChallengerNote("");
        setChallengeFeedback({
            type: "success",
            message: `Contrato enviado! Código compartilhável: ${res.challenge.shareCode}`,
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 font-heading text-lg font-black text-white">
                        <Share2 className="h-5 w-5 text-cyan-400" />
                        Compartilhar &amp; Desafiar Amigo
                    </DialogTitle>
                    <DialogDescription className="text-xs font-medium text-zinc-300">
                        Exporte para WhatsApp/Discord ou envie esta semente como um Contrato da Roleta para um colega.
                    </DialogDescription>
                </DialogHeader>

                {/* Styled Card Preview */}
                <div className="rounded-2xl border border-theme-primary/50 bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                            {snapshot.gameTitle} • {snapshot.patchVersion}
                        </span>
                        {snapshot.chaosModifier && (
                            <span className="rounded-md border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-xs font-bold text-rose-200">
                                Caos: {snapshot.chaosModifier.title}
                            </span>
                        )}
                    </div>
                    <p className="font-heading text-base font-black text-white">
                        {snapshot.characterName}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                        {snapshot.slots.map((s) => (
                            <div
                                key={s.slotKey}
                                className="rounded-xl border border-white/10 bg-black/50 p-2.5"
                            >
                                <span className="block text-xs font-bold text-zinc-400">
                                    {s.slotLabel}
                                </span>
                                <span className="block text-xs font-bold text-white">
                                    {s.nodeName}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Quick Share Actions */}
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleCopyText}
                        className="h-auto whitespace-normal min-h-[44px] flex-1 gap-2 border-white/15 px-3.5 py-2 text-xs font-bold"
                    >
                        {copiedText ? (
                            <Check className="h-4 w-4 text-emerald-400" />
                        ) : (
                            <Copy className="h-4 w-4" />
                        )}
                        <span>{copiedText ? "Texto Copiado!" : "Copiar p/ Discord / WhatsApp"}</span>
                    </Button>

                    <Button
                        type="button"
                        variant="outline"
                        disabled={downloadingPng}
                        onClick={handleDownloadCardPng}
                        className="h-auto whitespace-normal min-h-[44px] flex-1 gap-2 border-cyan-500/40 px-3.5 py-2 text-xs font-bold text-cyan-300"
                    >
                        {downloadingPng ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Download className="h-4 w-4" />
                        )}
                        <span>Baixar Card PNG</span>
                    </Button>

                    {copyError && <p role="alert" className="w-full text-sm text-red-300">{copyError}</p>}
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleCopyLink}
                            className="min-h-[44px] w-full gap-2 border-theme-primary/40 px-3.5 py-2 text-xs font-bold text-white"
                        >
                            {copiedLink ? (
                                <Check className="h-4 w-4 text-emerald-400" />
                            ) : (
                                <Share2 className="h-4 w-4 text-theme-primary" />
                            )}
                            <span>
                                {copiedLink
                                    ? "Link Copiado!"
                                    : "Copiar link direto"}
                            </span>
                        </Button>
                </div>

                {/* Challenge Member Form */}
                <form
                    onSubmit={handleSendChallenge}
                    className="space-y-3 border-t border-white/10 pt-4"
                >
                    <div className="flex items-center gap-2">
                        <Swords className="h-4.5 w-4.5 text-theme-primary" />
                        <h4 className="text-sm font-bold text-white">
                            Enviar como Roleta de Contrato
                        </h4>
                    </div>

                    {!isAuthenticated ? (
                        <Button
                            type="button"
                            onClick={() => {
                                onOpenChange(false);
                                onRequestLogin();
                            }}
                            className="min-h-[44px] w-full bg-theme-primary px-4 py-2 text-xs font-bold text-white"
                        >
                            Entrar para Desafiar Membros da Guilda
                        </Button>
                    ) : members.length === 0 ? (
                        <p className="text-xs font-medium text-zinc-400">
                            Nenhum outro membro disponível para desafio no momento.
                        </p>
                    ) : (
                        <>
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="challenge-recipient"
                                    className="text-xs font-bold text-zinc-200"
                                >
                                    Escolher Membro Desafiado
                                </Label>
                                <select
                                    id="challenge-recipient"
                                    required
                                    disabled={sendingChallenge}
                                    value={selectedMember?.userId ?? ""}
                                    onChange={(e) => {
                                        setSelectedMemberId(e.target.value);
                                        setChallengeFeedback(null);
                                    }}
                                    className="min-h-[44px] w-full rounded-md border border-input bg-zinc-900 px-3 text-sm font-medium text-white"
                                >
                                    <option value="" disabled>Selecione um membro</option>
                                    {members.map((m) => (
                                        <option key={m.userId} value={m.userId}>
                                            {m.name} {m.username ? `(@${m.username})` : ""} •{" "}
                                            {m.source === "guild" ? "Mesma Guilda" : "Plataforma"}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="challenge-note"
                                    className="text-xs font-bold text-zinc-200"
                                >
                                    Provocação / Nota do Contrato (opcional)
                                </Label>
                                <textarea
                                    id="challenge-note"
                                    rows={2}
                                    maxLength={500}
                                    value={challengerNote}
                                    onChange={(e) => setChallengerNote(e.target.value)}
                                    placeholder="Duvido você fechar o Ato 4 com essa aberração!"
                                    className="w-full rounded-md border border-input bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                                />
                            </div>

                            {challengeFeedback && (
                                <p
                                    className={
                                        challengeFeedback.type === "success"
                                            ? "rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs font-bold text-emerald-300"
                                            : "rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs font-bold text-red-300"
                                    }
                                >
                                    {challengeFeedback.message}
                                </p>
                            )}

                            <Button
                                type="submit"
                                disabled={sendingChallenge || !selectedMember}
                                className="min-h-[44px] w-full gap-2 bg-theme-primary px-4 py-2 text-xs font-bold text-white hover:opacity-90"
                            >
                                {sendingChallenge ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Send className="h-4 w-4" />
                                )}
                                <span>Enviar Contrato de Desafio</span>
                            </Button>
                        </>
                    )}
                </form>
            </DialogContent>
        </Dialog>
    );
}
