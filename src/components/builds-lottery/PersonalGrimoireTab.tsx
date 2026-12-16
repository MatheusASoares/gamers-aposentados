"use client";

import { useState } from "react";
import {
    BookMarked,
    Check,
    ExternalLink,
    Flame,
    Pencil,
    Share2,
    Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
    deleteSavedBuild,
    updateSavedBuild,
} from "@/app/lib/builds-lottery-actions";
import type {
    RollSnapshot,
    SavedBuildDTO,
    SavedBuildStatusValue,
} from "@/types/builds-lottery";

interface PersonalGrimoireTabProps {
    builds: SavedBuildDTO[];
    isAuthenticated: boolean;
    dbReady: boolean;
    onRequestLogin: () => void;
    onUpdateBuild: (updated: SavedBuildDTO) => void;
    onRemoveBuild: (id: string) => void;
    onOpenShare: (snapshot: RollSnapshot, shareCode: string) => void;
}

const STATUS_META: Record<
    SavedBuildStatusValue,
    { label: string; className: string }
> = {
    THEORYCRAFTING: {
        label: "Theorycrafting",
        className: "border-cyan-500/40 bg-cyan-950/40 text-cyan-300",
    },
    PLAYING: {
        label: "Jogando",
        className: "border-theme-primary/60 bg-theme-primary/20 text-white",
    },
    COMPLETED: {
        label: "Concluída",
        className: "border-emerald-500/50 bg-emerald-950/40 text-emerald-300",
    },
    DROPPED: {
        label: "Dropada",
        className: "border-zinc-500/40 bg-zinc-800/70 text-zinc-300",
    },
};

export function PersonalGrimoireTab({
    builds,
    isAuthenticated,
    dbReady,
    onRequestLogin,
    onUpdateBuild,
    onRemoveBuild,
    onOpenShare,
}: PersonalGrimoireTabProps) {
    const [statusFilter, setStatusFilter] = useState<"ALL" | SavedBuildStatusValue>("ALL");
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editTitle, setEditTitle] = useState("");
    const [editStatus, setEditStatus] = useState<SavedBuildStatusValue>("THEORYCRAFTING");
    const [editUrl, setEditUrl] = useState("");
    const [editNotes, setEditNotes] = useState("");
    const [busyId, setBusyId] = useState<string | null>(null);
    const [error, setError] = useState("");

    if (!isAuthenticated) {
        return (
            <div className="glass-card rounded-2xl p-8 text-center space-y-4">
                <BookMarked className="mx-auto h-10 w-10 text-theme-primary" />
                <div className="space-y-1">
                    <h3 className="font-heading text-lg font-black text-white">
                        Grimório Pessoal de Builds
                    </h3>
                    <p className="text-sm text-zinc-300 max-w-md mx-auto">
                        Entre na sua conta do Gamers Aposentados para salvar sementes com snapshot de patch, notas pessoais e links de planners.
                    </p>
                </div>
                <Button
                    type="button"
                    onClick={onRequestLogin}
                    className="min-h-[44px] bg-theme-primary px-5 py-2 text-sm font-bold text-white"
                >
                    Entrar para Acessar Grimório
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
                    A tabela <code className="text-amber-200">saved_builds</code> ainda não foi aplicada neste ambiente. Execute <code className="text-amber-200">npx prisma migrate deploy</code> para ativar a persistência.
                </p>
            </div>
        );
    }

    const filtered =
        statusFilter === "ALL"
            ? builds
            : builds.filter((b) => b.status === statusFilter);

    const startEditing = (b: SavedBuildDTO) => {
        setEditingId(b.id);
        setEditTitle(b.customTitle);
        setEditStatus(b.status);
        setEditUrl(b.externalUrl || "");
        setEditNotes(b.notes || "");
    };

    const saveEdit = async (id: string) => {
        setBusyId(id);
        setError("");
        try {
            const res = await updateSavedBuild({
                id,
                customTitle: editTitle,
                status: editStatus,
                externalUrl: editUrl.trim() || null,
                notes: editNotes.trim() || null,
            });
            if (!res.success) return setError(res.error);
            if (!res.build) return setError("Não foi possível ler a build atualizada.");
            onUpdateBuild(res.build);
            setEditingId(null);
        } catch {
            setError("Não foi possível confirmar a edição. Confira sua conexão.");
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm("Excluir esta build do Grimório? Essa ação é permanente.")) return;
        setBusyId(id);
        setError("");
        try {
            const res = await deleteSavedBuild(id);
            if (!res.success) return setError(res.error);
            onRemoveBuild(id);
        } catch {
            setError("Não foi possível confirmar a remoção. Confira sua conexão.");
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="space-y-4">
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            {/* Status Filter Bar */}
            <div className="flex flex-wrap items-center gap-2">
                {(["ALL", "THEORYCRAFTING", "PLAYING", "COMPLETED", "DROPPED"] as const).map(
                    (st) => (
                        <button
                            key={st}
                            type="button"
                            aria-pressed={statusFilter === st} onClick={() => setStatusFilter(st)}
                            className={cn(
                                "rounded-xl border px-3.5 py-2 text-xs font-bold transition-all min-h-[44px]",
                                statusFilter === st
                                    ? "border-theme-primary bg-theme-primary/20 text-white"
                                    : "border-white/10 bg-zinc-900/70 text-zinc-300 hover:border-white/25",
                            )}
                        >
                            {st === "ALL" ? `Todas (${builds.length})` : STATUS_META[st].label}
                        </button>
                    ),
                )}
            </div>

            {filtered.length === 0 ? (
                <div className="glass-card rounded-2xl p-8 text-center space-y-2">
                    <p className="text-sm font-bold text-zinc-300">
                        Nenhuma build salva nesta categoria ainda.
                    </p>
                    <p className="text-xs text-zinc-400">
                        Gire a roleta e clique em &quot;Salvar no Meu Grimório&quot; para registrar suas ideias.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {filtered.map((build) => {
                        const isEditing = editingId === build.id;
                        const statusInfo = STATUS_META[build.status];

                        return (
                            <div
                                key={build.id}
                                className="glass-card rounded-2xl p-4 sm:p-5 space-y-3"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="space-y-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge
                                                variant="outline"
                                                className="border-cyan-500/40 bg-cyan-950/30 px-2.5 py-0.5 text-xs font-bold text-cyan-300"
                                            >
                                                {build.rollSnapshot.gameTitle} • {build.patchVersion}
                                            </Badge>
                                            <Badge
                                                className={cn(
                                                    "border px-2.5 py-0.5 text-xs font-bold",
                                                    statusInfo.className,
                                                )}
                                            >
                                                {statusInfo.label}
                                            </Badge>
                                            {build.isChaosMode && (
                                                <Badge className="border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-xs font-bold text-rose-200">
                                                    <Flame className="mr-1 h-3 w-3" />
                                                    Caos
                                                </Badge>
                                            )}
                                        </div>
                                        <h4 className="font-heading text-base sm:text-lg font-black text-white">
                                            {build.customTitle}
                                        </h4>
                                        <p className="text-xs font-bold text-zinc-400">
                                            Personagem: {build.characterName}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                onOpenShare(build.rollSnapshot, build.shareCode)
                                            }
                                            className="min-h-[44px] px-3 py-1.5 text-xs font-bold border-white/15"
                                            title="Compartilhar Card"
                                        >
                                            <Share2 className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => startEditing(build)}
                                            className="min-h-[44px] px-3 py-1.5 text-xs font-bold border-white/15"
                                            title="Editar"
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={busyId === build.id}
                                            onClick={() => handleDelete(build.id)}
                                            className="min-h-[44px] px-3 py-1.5 text-xs font-bold border-red-500/30 text-red-400 hover:bg-red-500/15"
                                            title="Remover"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>

                                {/* Snapshot Slots */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {build.rollSnapshot.slots.map((s) => (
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

                                {isEditing ? (
                                    <div className="space-y-3 rounded-xl border border-theme-primary/40 bg-zinc-900/90 p-3">
                                        <Input aria-label="Título" className="min-h-[44px]"
                                            value={editTitle}
                                            onChange={(e) => setEditTitle(e.target.value)}
                                            placeholder="Título"
                                        />
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <select aria-label="Status da build"
                                                value={editStatus}
                                                onChange={(e) =>
                                                    setEditStatus(
                                                        e.target.value as SavedBuildStatusValue,
                                                    )
                                                }
                                                className="min-h-[44px] rounded-md border border-input bg-zinc-950 px-3 text-sm text-white"
                                            >
                                                {Object.entries(STATUS_META).map(([k, v]) => (
                                                    <option key={k} value={k}>
                                                        {v.label}
                                                    </option>
                                                ))}
                                            </select>
                                            <Input aria-label="URL do planner" className="min-h-[44px]"
                                                type="url"
                                                value={editUrl}
                                                onChange={(e) => setEditUrl(e.target.value)}
                                                placeholder="URL do planner"
                                            />
                                        </div>
                                        <textarea aria-label="Notas da build"
                                            rows={2}
                                            value={editNotes}
                                            onChange={(e) => setEditNotes(e.target.value)}
                                            placeholder="Notas..."
                                            className="w-full rounded-md border border-input bg-zinc-950 px-3 py-2 text-sm text-white"
                                        />
                                        <div className="flex justify-end gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => setEditingId(null)}
                                                className="min-h-[44px] px-3 py-1.5 text-xs font-bold"
                                            >
                                                Cancelar
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={busyId === build.id}
                                                onClick={() => saveEdit(build.id)}
                                                className="min-h-[44px] bg-theme-primary px-3.5 py-1.5 text-xs font-bold text-white"
                                            >
                                                <Check className="mr-1.5 h-3.5 w-3.5" />
                                                Salvar
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        {build.notes && (
                                            <p className="text-xs font-medium text-zinc-300 bg-zinc-900/60 rounded-xl p-3 border border-white/5">
                                                {build.notes}
                                            </p>
                                        )}
                                        {build.externalUrl && (
                                            <a
                                                href={build.externalUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300 hover:underline"
                                            >
                                                <ExternalLink className="h-3.5 w-3.5" />
                                                Abrir link externo do planner
                                            </a>
                                        )}
                                    </>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
