"use client";

import { useState } from "react";
import { BookMarked, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveBuildToGrimoire } from "@/app/lib/builds-lottery-actions";
import type {
    RollSnapshot,
    SavedBuildDTO,
    SavedBuildStatusValue,
} from "@/types/builds-lottery";

interface SaveToGrimoireModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    snapshot: RollSnapshot;
    onSaved: (build: SavedBuildDTO) => void;
}

const STATUS_OPTIONS: Array<{ value: SavedBuildStatusValue; label: string }> = [
    { value: "THEORYCRAFTING", label: "Theorycrafting" },
    { value: "PLAYING", label: "Jogando Agora" },
    { value: "COMPLETED", label: "Concluída" },
    { value: "DROPPED", label: "Dropada" },
];

export function SaveToGrimoireModal({
    open,
    onOpenChange,
    snapshot,
    onSaved,
}: SaveToGrimoireModalProps) {
    const defaultTitle = snapshot.slots.map((s) => s.nodeName).join(" / ").slice(0, 90);
    const [customTitle, setCustomTitle] = useState(defaultTitle);
    const [characterName, setCharacterName] = useState(snapshot.characterName);
    const [status, setStatus] = useState<SavedBuildStatusValue>("THEORYCRAFTING");
    const [externalUrl, setExternalUrl] = useState("");
    const [notes, setNotes] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSubmitting(true);

        const res = await saveBuildToGrimoire({
            snapshot,
            customTitle,
            characterName,
            status,
            externalUrl: externalUrl.trim() || null,
            notes: notes.trim() || null,
        }).catch(() => null).finally(() => setSubmitting(false));
        if (!res) {
            setError("Não foi possível confirmar o salvamento. Confira o Grimório antes de tentar novamente.");
            return;
        }
        if (!res.success || !res.build) {
            setError(res.error || "Erro ao salvar build.");
            return;
        }

        onSaved(res.build);
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 font-heading text-lg font-black text-white">
                        <BookMarked className="h-5 w-5 text-theme-primary" />
                        Salvar no Meu Grimório
                    </DialogTitle>
                    <DialogDescription className="text-xs font-medium text-zinc-300">
                        Armazena um snapshot imutável desta semente ({snapshot.seasonLabel} • {snapshot.patchVersion}).
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="grimoire-title" className="text-xs font-bold text-zinc-200">
                            Título da Build
                        </Label>
                        <Input className="min-h-[44px]"
                            id="grimoire-title"
                            value={customTitle}
                            onChange={(e) => setCustomTitle(e.target.value)}
                            required
                            maxLength={90}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="grimoire-char" className="text-xs font-bold text-zinc-200">
                                Nome do Personagem
                            </Label>
                            <Input className="min-h-[44px]"
                                id="grimoire-char"
                                value={characterName}
                                onChange={(e) => setCharacterName(e.target.value)}
                                required
                                maxLength={80}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="grimoire-status" className="text-xs font-bold text-zinc-200">
                                Status Inicial
                            </Label>
                            <select
                                id="grimoire-status"
                                value={status}
                                onChange={(e) => setStatus(e.target.value as SavedBuildStatusValue)}
                                className="min-h-[44px] w-full rounded-md border border-input bg-zinc-900 px-3 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-ring"
                            >
                                {STATUS_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="grimoire-url" className="text-xs font-bold text-zinc-200">
                            Link Externo de Planner (opcional)
                        </Label>
                        <Input className="min-h-[44px]"
                            id="grimoire-url"
                            type="url"
                            placeholder="https://maxroll.gg/... ou https://www.lastepochtools.com/..."
                            value={externalUrl}
                            onChange={(e) => setExternalUrl(e.target.value)}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="grimoire-notes" className="text-xs font-bold text-zinc-200">
                            Notas pessoais (não aparecem no link público)
                        </Label>
                        <textarea
                            id="grimoire-notes"
                            rows={3}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            maxLength={3000}
                            placeholder="Ideias de itens únicos, conversão de dano, sinergias..."
                            className="w-full rounded-md border border-input bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                    </div>

                    {error && (
                        <p className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs font-bold text-red-300">
                            {error}
                        </p>
                    )}

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="min-h-[44px] px-4 py-2 text-xs font-bold"
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            disabled={submitting}
                            className="min-h-[44px] bg-theme-primary px-4 py-2 text-xs font-bold text-white hover:opacity-90"
                        >
                            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Salvar no Grimório
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
