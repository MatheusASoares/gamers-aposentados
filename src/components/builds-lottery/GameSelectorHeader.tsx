"use client";

import { AlertTriangle, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CatalogOverrideDTO } from "@/app/lib/builds-lottery-actions";
import { cn } from "@/lib/utils";
import type { GameLotteryCatalog, SupportedGameId } from "@/types/builds-lottery";

interface GameSelectorHeaderProps {
    override?: CatalogOverrideDTO;
    canForceRefresh: boolean;
    syncing: boolean;
    notice?: string;
    onVerify: (force: boolean) => void;
    catalogs: GameLotteryCatalog[];
    activeCatalog: GameLotteryCatalog;
    onSelectGame: (gameId: SupportedGameId) => void;
    disabled?: boolean;
}

export function GameSelectorHeader({
    override,
    canForceRefresh,
    syncing,
    notice,
    onVerify,
    catalogs,
    activeCatalog,
    onSelectGame,
    disabled = false,
}: GameSelectorHeaderProps) {
    const { patchMeta } = activeCatalog;

    return (
        <div className="space-y-4">
            {/* Game Selector: Horizontal scrollable on mobile, 5-column row on desktop */}
            <div
                role="group"
                aria-label="Selecionar Action RPG"
                className="flex gap-2.5 overflow-x-auto pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible lg:pb-0 snap-x snap-mandatory"
            >
                {catalogs.map((game) => {
                    const isActive = game.gameId === activeCatalog.gameId;
                    return (
                        <button
                            key={game.gameId}
                            type="button"
                            aria-pressed={isActive}
                            disabled={disabled}
                            onClick={() => onSelectGame(game.gameId)}
                            className={cn(
                                "snap-start shrink-0 min-w-[185px] lg:min-w-0 flex flex-col items-start justify-between gap-1.5 rounded-xl border px-3.5 py-3 text-left transition-all duration-200 min-h-[44px]",
                                isActive
                                    ? "border-theme-primary bg-theme-primary/15 text-white shadow-[0_0_24px_var(--theme-glow)]"
                                    : "border-white/10 bg-zinc-900/70 text-zinc-300 hover:border-white/25 hover:bg-zinc-800/70",
                            )}
                        >
                            <div className="flex w-full items-center justify-between gap-2">
                                <span className="text-sm sm:text-base font-bold tracking-tight truncate">
                                    {game.shortTitle}
                                </span>
                                {isActive && (
                                    <Sparkles className="h-4 w-4 shrink-0 text-theme-primary" />
                                )}
                            </div>
                            <span className="text-xs font-bold text-zinc-400 truncate w-full">
                                {game.patchMeta.patchVersion}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Active Game Patch & Transition Banner */}
            <div className="glass-card rounded-2xl p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h2 className="font-heading text-lg sm:text-xl font-black text-white">
                                {activeCatalog.title}
                            </h2>
                            <Badge className="border border-theme-primary/50 bg-theme-primary/20 px-2.5 py-1 text-xs font-bold text-white">
                                {patchMeta.seasonLabel}
                            </Badge>
                            <Badge
                                variant="outline"
                                className="border-cyan-500/40 bg-cyan-950/30 px-2.5 py-1 text-xs font-bold text-cyan-300"
                            >
                                {patchMeta.updatedAtLabel}
                            </Badge>
                        </div>
                        <p className="text-sm text-zinc-300">
                            Confira as classes e habilidades disponíveis neste catálogo.
                        </p>
                    </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={disabled}
                        onClick={() => onVerify(false)}
                        className="h-auto min-h-[44px] whitespace-normal border-theme-primary/50 text-sm font-bold"
                    >
                        {syncing ? "Verificando…" : "Verificar Estado Atual do Jogo"}
                    </Button>
                    {canForceRefresh && override && (
                        <Button type="button" variant="ghost" disabled={disabled} onClick={() => onVerify(true)} className="min-h-[44px] text-sm">
                            Forçar atualização
                        </Button>
                    )}
                </div>
                <div role="status" className="mt-2 space-y-1 text-sm text-zinc-300 [overflow-wrap:anywhere]">
                    {notice && <p className="font-bold text-white">{notice}</p>}
                    {override && (
                        <>
                            <p>Verificado em {new Date(override.verifiedAt).toLocaleString("pt-BR", { timeZone: "UTC" })} UTC • Patch {patchMeta.patchVersion}</p>
                            <p>{override.summary}</p>
                            {override.sources.filter((src) => src.startsWith("https://")).map((src, index) => (
                                <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="mr-3 inline-flex min-h-[44px] items-center text-cyan-300 underline">
                                    Fonte {index + 1}
                                </a>
                            ))}
                        </>
                    )}
                </div>

                {patchMeta.transitionNotice && (
                    <div className="mt-3 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-950/30 px-3.5 py-2.5 text-amber-200">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                        <div className="space-y-0.5">
                            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                                {patchMeta.transitionNotice.badgeText}
                            </div>
                            <p className="text-xs font-medium text-amber-100/90">
                                {patchMeta.transitionNotice.description}
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
