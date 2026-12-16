"use client";

import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { GameLotteryCatalog, LotteryFilterState } from "@/types/builds-lottery";

interface LotteryFiltersPanelProps {
    lockedIds: Set<string>;
    catalog: GameLotteryCatalog;
    filters: LotteryFilterState;
    isOpen: boolean;
    onToggleOpen: () => void;
    onChangeFilters: (next: LotteryFilterState) => void;
    onResetFilters: () => void;
}

export function LotteryFiltersPanel({
    lockedIds,
    catalog,
    filters,
    isOpen,
    onToggleOpen,
    onChangeFilters,
    onResetFilters,
}: LotteryFiltersPanelProps) {
    const excludedSet = new Set(filters.excludedNodeIds);
    const exclusionCount = filters.excludedNodeIds.length;

    const toggleNodeExclusion = (nodeId: string) => {
        const next = excludedSet.has(nodeId)
            ? filters.excludedNodeIds.filter((id) => id !== nodeId)
            : [...filters.excludedNodeIds, nodeId];
        onChangeFilters({ ...filters, excludedNodeIds: next });
    };

    const filterableSlots = catalog.slots.filter((s) => s.filterableInExclusions);

    return (
        <div className="rounded-2xl border border-white/15 bg-zinc-950/75 overflow-hidden">
            <button
                type="button"
                aria-expanded={isOpen}
                onClick={onToggleOpen}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-zinc-900/60 min-h-[44px]"
            >
                <div className="flex flex-wrap items-center gap-2.5">
                    <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
                    <span className="text-sm font-bold text-white">
                        Filtros & Exclusões
                    </span>
                    <span className="rounded-md border border-white/15 bg-zinc-900 px-2.5 py-0.5 text-xs font-bold text-zinc-300">
                        {filters.offensiveOnly ? "Apenas Ofensivas" : "Todas as Skills"}
                    </span>
                    {catalog.gameId === "poe-2" && (
                        <span className="rounded-md border border-white/15 bg-zinc-900 px-2.5 py-0.5 text-xs font-bold text-zinc-300">
                            {filters.respectClassAffinity ? "Afinidade Temática" : "Anti-Meta Livre"}
                        </span>
                    )}
                    {exclusionCount > 0 && (
                        <span className="rounded-md border border-amber-500/40 bg-amber-950/40 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                            {exclusionCount} excluído(s)
                        </span>
                    )}
                </div>

                {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-zinc-400" />
                ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" />
                )}
            </button>

            {isOpen && (
                <div className="border-t border-white/10 p-4 space-y-4">
                    {/* Toggles Row */}
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                role="switch"
                                aria-checked={filters.offensiveOnly}
                                onClick={() =>
                                    onChangeFilters({
                                        ...filters,
                                        offensiveOnly: !filters.offensiveOnly,
                                    })
                                }
                                className={cn(
                                    "flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all min-h-[44px]",
                                    filters.offensiveOnly
                                        ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-200"
                                        : "border-white/15 bg-zinc-900 text-zinc-300",
                                )}
                            >
                                <span
                                    className={cn(
                                        "inline-block h-3 w-3 rounded-full",
                                        filters.offensiveOnly ? "bg-cyan-400" : "bg-zinc-600",
                                    )}
                                />
                                <span>Apenas Skills Ofensivas / Build-Defining</span>
                            </button>

                            {catalog.gameId === "poe-2" && (
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={filters.respectClassAffinity}
                                    onClick={() =>
                                        onChangeFilters({
                                            ...filters,
                                            respectClassAffinity: !filters.respectClassAffinity,
                                        })
                                    }
                                    className={cn(
                                        "flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all min-h-[44px]",
                                        filters.respectClassAffinity
                                            ? "border-theme-primary/70 bg-theme-primary/20 text-white"
                                            : "border-white/15 bg-zinc-900 text-zinc-300",
                                    )}
                                >
                                    <span
                                        className={cn(
                                            "inline-block h-3 w-3 rounded-full",
                                            filters.respectClassAffinity
                                                ? "bg-theme-primary"
                                                : "bg-zinc-600",
                                        )}
                                    />
                                    <span>Respeitar afinidade temática da classe</span>
                                </button>
                            )}
                        </div>

                        <Button
                            type="button"
                            variant="ghost"
                            onClick={onResetFilters}
                            className="min-h-[44px] gap-2 border border-white/10 px-3.5 py-2 text-xs font-bold text-zinc-300 hover:text-white"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Restaurar Padrão</span>
                        </Button>
                    </div>

                    {/* Exclusion Chips by Slot */}
                    <div className="space-y-3">
                        {filterableSlots.map((slotDef) => {
                            const nodes = catalog.nodesBySlot[slotDef.slotKey] ?? [];
                            return (
                                <div key={slotDef.slotKey} className="space-y-1.5">
                                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                                        {slotDef.label} (clique para excluir/incluir)
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {nodes.map((node) => {
                                            const isExcluded = excludedSet.has(node.id);
                                            return (
                                                <button
                                                    key={node.id}
                                                    type="button"
                                                    onClick={() => toggleNodeExclusion(node.id)}
                                                    disabled={lockedIds.has(node.id)}
                                                    aria-pressed={isExcluded}
                                                    className={cn(
                                                        "min-h-[44px] rounded-lg border px-3 py-1.5 text-xs font-bold transition-all disabled:opacity-70",
                                                        isExcluded
                                                            ? "border-red-500/40 bg-red-950/40 text-red-300 line-through opacity-75"
                                                            : "border-white/15 bg-zinc-900/85 text-zinc-200 hover:border-cyan-400/50",
                                                    )}
                                                >
                                                    {node.name}{lockedIds.has(node.id) && " (travado)"}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
