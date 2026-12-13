"use client";

import { RefreshCw, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CharacterNameplateProps {
    characterName: string;
    onRerollName: () => void;
}

export function CharacterNameplate({
    characterName,
    onRerollName,
}: CharacterNameplateProps) {
    return (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-theme-primary/35 bg-zinc-950/80 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-theme-primary/40 bg-theme-primary/15 text-theme-primary">
                    <UserRound className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                    <span className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Identidade Sugerida do Personagem
                    </span>
                    <p className="font-heading text-sm sm:text-base font-bold text-white truncate">
                        {characterName}
                    </p>
                </div>
            </div>

            <Button
                type="button"
                variant="outline"
                onClick={onRerollName}
                className="min-h-[44px] shrink-0 gap-2 border-white/15 bg-zinc-900/90 px-3.5 py-2 text-xs font-bold text-zinc-200 hover:border-theme-primary/60 hover:text-white"
            >
                <RefreshCw className="h-4 w-4" />
                <span>Outro Nome</span>
            </Button>
        </div>
    );
}
