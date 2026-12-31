"use client";

import { useState } from "react";
import { Shield, Link2, Plus } from "lucide-react";
import { CreateGuildModal } from "@/components/guild/CreateGuildModal";
import { JoinGuildModal } from "@/components/guild/JoinGuildModal";

export function GuildOnboardingBanner() {
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isJoinOpen, setIsJoinOpen] = useState(false);

    return (
        <div className="relative flex h-full flex-col justify-center overflow-hidden rounded-[1.5rem] border border-theme bg-gradient-to-r from-[rgba(var(--theme-primary-rgb),0.15)] via-zinc-900/90 to-zinc-950/90 p-4 shadow-xl backdrop-blur-xl sm:p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5 sm:items-center">
                    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[rgba(var(--theme-primary-rgb),0.5)] bg-[rgba(var(--theme-primary-rgb),0.18)] text-[var(--theme-primary)]">
                        <Shield className="h-6 w-6" aria-hidden="true" />
                        <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--theme-primary)] text-xs font-black text-white">
                            !
                        </span>
                    </div>

                    <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-xs font-black tracking-wider text-amber-400 uppercase">
                                Primeiro Passo
                            </span>
                            <span className="text-xs font-medium text-zinc-400">
                                Nenhuma Guilda Ativa
                            </span>
                        </div>
                        <h3 className="text-base font-black tracking-tight text-white uppercase sm:text-lg">
                            Funde seu Esquadrão ou Junte-se a uma Guilda
                        </h3>
                        <p className="max-w-xl text-xs text-zinc-400 sm:text-sm">
                            Para participar dos sorteios do Randomizer, definir regras de quests e acompanhar o progresso em equipe, crie sua própria guilda ou use o código de um amigo.
                        </p>
                    </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => setIsCreateOpen(true)}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--theme-primary)] bg-[var(--theme-primary)] px-4 py-2 text-xs font-black tracking-wider text-white uppercase shadow-[0_0_15px_var(--theme-glow)] transition-[filter,transform] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 active:scale-95"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Criar Guilda
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsJoinOpen(true)}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-900 px-4 py-2 text-xs font-bold text-zinc-300 transition-[color,background-color,border-color,transform] hover:border-[rgba(var(--theme-primary-rgb),0.45)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 active:scale-95"
                    >
                        <Link2 className="h-4 w-4 text-[var(--theme-primary)]" aria-hidden="true" />
                        Entrar com Código
                    </button>
                </div>
            </div>

            <CreateGuildModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
            <JoinGuildModal isOpen={isJoinOpen} onClose={() => setIsJoinOpen(false)} />
        </div>
    );
}
