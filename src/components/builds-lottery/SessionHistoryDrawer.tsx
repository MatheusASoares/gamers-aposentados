"use client";

import { History, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { RollSnapshot, SessionHistoryItem } from "@/types/builds-lottery";

interface SessionHistoryDrawerProps {
    items: SessionHistoryItem[];
    activeFingerprint?: string;
    onRestore: (snapshot: RollSnapshot) => void;
    onClear: () => void;
}

export function SessionHistoryDrawer({
    items,
    activeFingerprint,
    onRestore,
    onClear,
}: SessionHistoryDrawerProps) {
    const [expanded, setExpanded] = useState(false);
    return (
        <aside className="glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                    <History className="h-4.5 w-4.5 text-cyan-400" />
                    <h3 className="text-sm sm:text-base font-bold text-white">
                        Histórico da Sessão ({items.length}/10)
                    </h3>
                </div>
                {items.length > 0 && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onClear}
                        className="min-h-[44px] px-3 py-1.5 text-xs font-bold text-zinc-400 hover:text-red-400"
                    >
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                        Limpar
                    </Button>
                )}
            </div>

            <Button
                type="button"
                className="min-h-[44px] w-full xl:hidden"
                variant="outline"
                aria-expanded={expanded}
                aria-controls="lottery-history"
                onClick={() => setExpanded(!expanded)}
            >
                {expanded ? "Recolher histórico" : "Mostrar histórico"}
            </Button>
            <div id="lottery-history" className={expanded ? "block" : "hidden xl:block"}>
            {items.length === 0 ? (
                <p className="text-xs font-medium text-zinc-400 py-4 text-center">
                    Seus últimos 10 sorteios nesta sessão aparecerão aqui para comparação e restauração rápida.
                </p>
            ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {items.map((item) => {
                        const isCurrent =
                            activeFingerprint === item.snapshot.fingerprint;
                        const summary = item.snapshot.slots
                            .map((s) => s.nodeName)
                            .join(" • ");

                        return (
                            <div
                                key={item.id}
                                className={cn(
                                    "rounded-xl border p-3 transition-all",
                                    isCurrent
                                        ? "border-theme-primary bg-theme-primary/15"
                                        : "border-white/10 bg-zinc-900/70 hover:border-white/25",
                                )}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <Badge
                                        variant="outline"
                                        className="border-cyan-500/40 bg-cyan-950/30 px-2 py-0.5 text-xs font-bold text-cyan-300"
                                    >
                                        {item.snapshot.gameTitle}
                                    </Badge>
                                    {item.snapshot.chaosModifier && (
                                        <Badge className="border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-xs font-bold text-rose-200">
                                            Caos
                                        </Badge>
                                    )}
                                </div>

                                <p className="mt-2 text-xs font-bold text-white line-clamp-2">
                                    {summary}
                                </p>

                                <div className="mt-2 flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-zinc-400 truncate">
                                        {item.snapshot.characterName}
                                    </span>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => onRestore(item.snapshot)}
                                        className="min-h-[44px] shrink-0 gap-1.5 border-white/15 bg-zinc-950 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-theme-primary hover:text-white"
                                    >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        Restaurar
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
            </div>
        </aside>
    );
}
