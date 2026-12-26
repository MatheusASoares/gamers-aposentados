"use client";

import { useEffect, useState } from "react";
import { Shield, Sparkles, Loader2, Dices, Layers } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { createGuild } from "@/app/lib/guild-actions";
import {
    DEFAULT_MAIN_QUEST_NOMINATIONS,
    DEFAULT_SIDE_QUEST_NOMINATIONS,
    GUILD_DESCRIPTION_MAX,
    GUILD_NAME_MAX,
    GUILD_NAME_MIN,
    GUILD_NOMINATIONS_MAX,
    GUILD_NOMINATIONS_MIN,
} from "@/lib/guild-validation";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface CreateGuildModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function CreateGuildModal({ isOpen, onClose }: CreateGuildModalProps) {
    const router = useRouter();
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [questMode, setQuestMode] = useState<"ONLY_MAIN" | "MAIN_AND_SIDE">("ONLY_MAIN");
    const [mainNominations, setMainNominations] = useState<number>(4);
    const [sideNominations, setSideNominations] = useState<number>(DEFAULT_SIDE_QUEST_NOMINATIONS);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const resetForm = () => {
        setName("");
        setDescription("");
        setQuestMode("ONLY_MAIN");
        setMainNominations(4);
        setSideNominations(DEFAULT_SIDE_QUEST_NOMINATIONS);
        setError(null);
    };

    const handleClose = () => {
        resetForm();
        onClose();
    };

    useEffect(() => {
        if (isOpen) {
            resetForm();
        }
    }, [isOpen]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const trimmedName = name.trim();
        if (trimmedName.length < GUILD_NAME_MIN || trimmedName.length > GUILD_NAME_MAX) {
            setError(`O nome da guilda deve ter entre ${GUILD_NAME_MIN} e ${GUILD_NAME_MAX} caracteres.`);
            return;
        }

        setIsLoading(true);
        try {
            const res = await createGuild({
                name: trimmedName,
                description: description.trim() || undefined,
                questMode,
                mainQuestNominations: mainNominations,
                ...(questMode === "MAIN_AND_SIDE"
                    ? { sideQuestNominations: sideNominations }
                    : {}),
            });

            if (res.success) {
                handleClose();
                router.refresh();
            } else {
                setError(res.error || "Erro ao criar guilda.");
            }
        } catch {
            setError("Ocorreu um erro inesperado. Tente novamente.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
            <DialogContent className="max-w-lg border border-theme bg-theme-card p-6 overscroll-contain backdrop-blur-xl shadow-[0_0_40px_var(--theme-glow)] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-lg font-black uppercase tracking-wider text-white">
                        <Shield aria-hidden="true" className="h-5 w-5 text-theme-primary" />
                        Criar Nova Guilda
                    </DialogTitle>
                    <DialogDescription className="text-xs text-zinc-400">
                        Defina o nome do seu esquadrão e personalize as regras de sorteio e quests.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 mt-2">
                    {error && (
                        <div
                            role="alert"
                            className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs font-bold text-red-400"
                        >
                            {error}
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label
                            htmlFor="create-guild-name"
                            className="text-xs font-black uppercase tracking-wider text-zinc-300"
                        >
                            Nome da Guilda *
                        </label>
                        <input
                            id="create-guild-name"
                            name="guildName"
                            type="text"
                            autoComplete="off"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Ex: Duo dos Aposentados, Squad Cyberpunk…"
                            maxLength={GUILD_NAME_MAX}
                            disabled={isLoading}
                            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 px-3.5 py-2.5 text-sm font-bold text-white placeholder-zinc-500 focus:border-theme-primary focus:outline-none focus:ring-1 focus:ring-theme-primary transition-colors"
                            required
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label
                            htmlFor="create-guild-description"
                            className="text-xs font-black uppercase tracking-wider text-zinc-300"
                        >
                            Lema / Descrição (Opcional)
                        </label>
                        <textarea
                            id="create-guild-description"
                            name="description"
                            autoComplete="off"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Ex: Jogamos um jogo por vez, 4 indicações cada um."
                            rows={2}
                            maxLength={GUILD_DESCRIPTION_MAX}
                            disabled={isLoading}
                            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 px-3.5 py-2 text-xs text-zinc-200 placeholder-zinc-500 focus:border-theme-primary focus:outline-none focus:ring-1 focus:ring-theme-primary transition-colors resize-none"
                        />
                    </div>

                    {/* Seção de Regras Customizáveis da Guilda */}
                    <div className="rounded-2xl border border-theme/40 bg-zinc-900/60 p-4 space-y-3.5">
                        <div className="flex items-center gap-2 pb-1 border-b border-white/5">
                            <Dices aria-hidden="true" className="h-4 w-4 text-theme-primary" />
                            <span className="text-xs font-black uppercase tracking-wider text-white">
                                Regras de Quests & Sorteio
                            </span>
                        </div>

                        {/* Modo de Quests */}
                        <div className="space-y-1.5">
                            <span
                                id="create-guild-quest-mode-label"
                                className="block text-xs font-bold uppercase tracking-wider text-zinc-400"
                            >
                                Modo de Jogo da Guilda
                            </span>
                            <div
                                role="group"
                                aria-labelledby="create-guild-quest-mode-label"
                                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                            >
                                <button
                                    type="button"
                                    aria-pressed={questMode === "ONLY_MAIN"}
                                    onClick={() => {
                                        setQuestMode("ONLY_MAIN");
                                        setMainNominations(4);
                                    }}
                                    className={cn(
                                        "no-theme flex min-h-11 flex-col items-start p-2.5 rounded-xl border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-[border-color,background-color,color]",
                                        questMode === "ONLY_MAIN"
                                            ? "border-primary bg-primary/15 shadow-[0_0_15px_var(--theme-glow)] text-white"
                                            : "border-zinc-800 bg-zinc-900/80 text-zinc-400 hover:text-zinc-200"
                                    )}
                                >
                                    <div className="flex items-center gap-1.5 font-bold text-xs">
                                        <Layers aria-hidden="true" className="h-3.5 w-3.5 text-amber-400" />
                                        1 Quest por Vez
                                    </div>
                                    <span className="text-xs text-zinc-400 mt-1 leading-snug">
                                        Foco total em 1 jogo compartilhado (Apenas Main Quest)
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    aria-pressed={questMode === "MAIN_AND_SIDE"}
                                    onClick={() => {
                                        setQuestMode("MAIN_AND_SIDE");
                                        setMainNominations(DEFAULT_MAIN_QUEST_NOMINATIONS);
                                        setSideNominations(DEFAULT_SIDE_QUEST_NOMINATIONS);
                                    }}
                                    className={cn(
                                        "no-theme flex min-h-11 flex-col items-start p-2.5 rounded-xl border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-[border-color,background-color,color]",
                                        questMode === "MAIN_AND_SIDE"
                                            ? "border-primary bg-primary/15 shadow-[0_0_15px_var(--theme-glow)] text-white"
                                            : "border-zinc-800 bg-zinc-900/80 text-zinc-400 hover:text-zinc-200"
                                    )}
                                >
                                    <div className="flex items-center gap-1.5 font-bold text-xs">
                                        <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-theme-primary" />
                                        Main + Side Quest
                                    </div>
                                    <span className="text-xs text-zinc-400 mt-1 leading-snug">
                                        2 jogos em paralelo (Clássico do app)
                                    </span>
                                </button>
                            </div>
                        </div>

                        {/* Cotas de Indicações */}
                        <div className="space-y-2 pt-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label
                                    htmlFor="create-guild-main-nominations"
                                    className="text-xs font-bold uppercase tracking-wider text-zinc-300"
                                >
                                    Indicações por Membro (Main Quest)
                                </label>
                                <span className="text-xs font-black text-amber-400 px-2 py-0.5 rounded-md bg-amber-400/10 border border-amber-400/20 tabular-nums">
                                    {mainNominations} jogos / membro
                                </span>
                            </div>
                            <input
                                id="create-guild-main-nominations"
                                aria-label="Indicações por Membro (Main Quest)"
                                type="range"
                                min={GUILD_NOMINATIONS_MIN}
                                max={GUILD_NOMINATIONS_MAX}
                                step={1}
                                value={mainNominations}
                                onChange={(e) => setMainNominations(Number(e.target.value))}
                                className="w-full accent-amber-400 cursor-pointer"
                            />
                            <div className="flex justify-between text-xs text-zinc-400 font-bold px-0.5 tabular-nums">
                                <span>1<span className="hidden sm:inline"> jogo</span></span>
                                <span>2<span className="hidden sm:inline"> jogos</span></span>
                                <span>3<span className="hidden sm:inline"> jogos</span></span>
                                <span>4<span className="hidden sm:inline"> jogos</span></span>
                                <span>5<span className="hidden sm:inline"> jogos</span></span>
                                <span>6<span className="hidden sm:inline"> jogos</span></span>
                            </div>
                        </div>

                        {questMode === "MAIN_AND_SIDE" && (
                            <div className="space-y-2 pt-2 border-t border-white/5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label
                                        htmlFor="create-guild-side-nominations"
                                        className="text-xs font-bold uppercase tracking-wider text-zinc-300"
                                    >
                                        Indicações por Membro (Side Quest)
                                    </label>
                                    <span className="text-xs font-black text-primary px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 tabular-nums">
                                        {sideNominations} jogos / membro
                                    </span>
                                </div>
                                <input
                                    id="create-guild-side-nominations"
                                    aria-label="Indicações por Membro (Side Quest)"
                                    type="range"
                                    min={GUILD_NOMINATIONS_MIN}
                                    max={GUILD_NOMINATIONS_MAX}
                                    step={1}
                                    value={sideNominations}
                                    onChange={(e) => setSideNominations(Number(e.target.value))}
                                    className="w-full accent-[var(--theme-primary)] cursor-pointer"
                                />
                                <div className="flex justify-between text-xs text-zinc-400 font-bold px-0.5 tabular-nums">
                                    <span>1<span className="hidden sm:inline"> jogo</span></span>
                                    <span>2<span className="hidden sm:inline"> jogos</span></span>
                                    <span>3<span className="hidden sm:inline"> jogos</span></span>
                                    <span>4<span className="hidden sm:inline"> jogos</span></span>
                                    <span>5<span className="hidden sm:inline"> jogos</span></span>
                                    <span>6<span className="hidden sm:inline"> jogos</span></span>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="sticky bottom-0 z-10 -mx-6 -mb-2 flex items-center justify-end gap-2.5 border-t border-white/10 bg-theme-card/95 px-6 py-3 backdrop-blur-md sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:pt-2 sm:backdrop-blur-none">
                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={isLoading}
                            className="min-h-11 sm:min-h-10 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-bold text-zinc-400 hover:text-white transition-colors"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="no-theme flex min-h-11 sm:min-h-10 items-center gap-1.5 rounded-xl border border-primary bg-primary px-5 py-2 text-xs font-black uppercase tracking-wider text-primary-foreground shadow-[0_0_15px_var(--theme-glow)] hover:brightness-110 active:scale-95 transition-[filter,transform] disabled:opacity-50"
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                                    Criando…
                                </>
                            ) : (
                                <>
                                    <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                                    Fundar Guilda
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
