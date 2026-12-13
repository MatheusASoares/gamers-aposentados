"use client";

import { Flame } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ChaosModifier } from "@/types/builds-lottery";

interface ChaosModifierSlotProps {
    modifier: ChaosModifier;
}

export function ChaosModifierSlot({ modifier }: ChaosModifierSlotProps) {
    const difficultyStyle =
        modifier.difficulty === "INSANE"
            ? "border-rose-500/70 bg-rose-500/20 text-rose-200"
            : modifier.difficulty === "BRUTAL"
              ? "border-amber-500/70 bg-amber-500/20 text-amber-200"
              : "border-fuchsia-500/70 bg-fuchsia-500/20 text-fuchsia-200";

    return (
        <div className="rounded-2xl border border-rose-500/45 bg-gradient-to-r from-rose-950/50 via-zinc-950/90 to-zinc-950/90 p-4 shadow-[0_0_24px_rgba(225,29,72,0.18)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Flame className="h-4.5 w-4.5 text-rose-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-rose-300">
                        Modo Caos Ativo • Restrição de Gameplay
                    </span>
                </div>
                <Badge className={cn("border px-2.5 py-0.5 text-xs font-bold", difficultyStyle)}>
                    {modifier.difficulty}
                </Badge>
            </div>
            <div className="mt-2 space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-white">{modifier.title}</h3>
                <p className="text-sm text-rose-100/90">{modifier.restriction}</p>
            </div>
        </div>
    );
}
