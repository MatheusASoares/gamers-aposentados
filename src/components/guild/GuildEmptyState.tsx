"use client";

import { useState } from "react";
import { Shield, Sparkles, Link2, Plus, ArrowLeft } from "lucide-react";
import { CreateGuildModal } from "./CreateGuildModal";
import { JoinGuildModal } from "./JoinGuildModal";
import Link from "next/link";

interface GuildEmptyStateProps {
    title?: string;
    description?: string;
    showBackToDashboard?: boolean;
}

export function GuildEmptyState({
    title = "Nenhuma Guilda Selecionada",
    description = "Você ainda não faz parte de nenhuma guilda ou nenhuma está ativa no momento. Crie um novo esquadrão com suas próprias regras ou entre com o código de convite dos seus amigos.",
    showBackToDashboard = true,
}: GuildEmptyStateProps) {
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isJoinOpen, setIsJoinOpen] = useState(false);

    return (
        <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
            <div className="relative mb-6 flex h-24 w-24 animate-pulse motion-reduce:animate-none items-center justify-center rounded-3xl border border-primary/50 bg-primary/15 text-primary shadow-[0_0_40px_var(--theme-glow)]">
                <Shield aria-hidden="true" className="h-12 w-12" />
                <div className="absolute -top-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
                    <Sparkles aria-hidden="true" className="h-4 w-4" />
                </div>
            </div>

            <h1 className="mb-3 text-2xl font-black tracking-wider text-white uppercase sm:text-3xl">
                {title}
            </h1>
            <p className="mb-8 max-w-lg text-sm leading-relaxed text-zinc-400">{description}</p>

            <div className="flex w-full max-w-md flex-col items-center justify-center gap-3 sm:flex-row">
                <button
                    type="button"
                    onClick={() => setIsCreateOpen(true)}
                    className="no-theme flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary bg-primary px-6 py-3 text-xs font-black tracking-wider text-primary-foreground uppercase shadow-[0_0_20px_var(--theme-glow)] transition-[filter,transform] hover:brightness-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 sm:w-auto"
                >
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    Criar Nova Guilda
                </button>

                <button
                    type="button"
                    onClick={() => setIsJoinOpen(true)}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-900/90 px-6 py-3 text-xs font-bold text-zinc-200 transition-[background-color,color,transform] hover:bg-zinc-800 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 sm:w-auto"
                >
                    <Link2 aria-hidden="true" className="h-4 w-4 text-primary" />
                    Entrar com Código
                </button>
            </div>

            {showBackToDashboard && (
                <div className="mt-8">
                    <Link
                        href="/"
                        className="inline-flex min-h-11 items-center gap-1.5 px-3 text-xs font-bold text-zinc-400 transition-colors hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
                    >
                        <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                        Voltar ao Dashboard
                    </Link>
                </div>
            )}

            {/* Modais de Ação */}
            <CreateGuildModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
            <JoinGuildModal isOpen={isJoinOpen} onClose={() => setIsJoinOpen(false)} />
        </div>
    );
}
