import { Clock, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface HltbBadgeProps {
    hours: number | null | undefined;
    isLoading?: boolean;
    onRefresh?: () => void;
    className?: string;
}

export function HltbBadge({ hours, isLoading, onRefresh, className }: HltbBadgeProps) {
    if (isLoading) {
        return (
            <div
                role="status"
                aria-live="polite"
                className={cn(
                    "flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/15 px-2.5 py-1",
                    className,
                )}
            >
                <div
                    aria-hidden="true"
                    className="h-3 w-3 animate-spin motion-reduce:animate-none rounded-full border-2 border-primary/40 border-t-primary"
                />
                <span className="text-xs font-bold text-primary/80 uppercase tracking-widest animate-pulse motion-reduce:animate-none">
                    Buscando HLTB…
                </span>
            </div>
        );
    }

    if (hours === null || hours === undefined || hours === 0) {
        if (!onRefresh) return null;

        return (
            <button
                type="button"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onRefresh?.();
                }}
                aria-label="Buscar tempo médio (HLTB)"
                className={cn(
                    "no-theme group flex min-h-11 sm:min-h-8 items-center gap-1.5 rounded-full border border-zinc-500/30 bg-zinc-500/10 px-3 py-1.5 transition-[border-color,background-color,color] hover:border-primary/50 hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    className,
                )}
                title="Buscar tempo médio (HLTB)"
            >
                <RefreshCw
                    className="h-3 w-3 text-zinc-400 transition-colors group-hover:text-primary"
                    aria-hidden="true"
                />
                <span className="hidden sm:inline text-xs font-bold text-zinc-400 group-hover:text-primary">
                    Tempo médio (HLTB)
                </span>
                <span className="sm:hidden text-xs font-bold text-zinc-400 group-hover:text-primary">
                    HLTB
                </span>
            </button>
        );
    }

    return (
        <div
            title="Tempo médio (HLTB)"
            aria-label={`Tempo médio (HLTB): ${hours} horas`}
            className={cn(
                "flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/20 px-2.5 py-1 shadow-[0_0_10px_var(--theme-glow)]",
                className,
            )}
        >
            <Clock className="h-3 w-3 text-primary" aria-hidden="true" />
            <span className="text-xs font-black text-primary tracking-wider tabular-nums">
                {hours}H
            </span>
        </div>
    );
}
