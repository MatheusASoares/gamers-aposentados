"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { useTheme } from "@/components/providers";
import { RandomizerRollOverlay } from "./randomizer/RandomizerRollOverlay";
import {
    Sparkles,
    Dices,
    Plus,
    Trash2,
    CheckCircle2,
    ArrowRight,
    ShieldAlert,
    Compass,
    Swords,
    Lock,
    XCircle,
    Scroll,
    Loader2,
} from "lucide-react";
import { GameAutocomplete, GameSearchResult } from "@/components/ui/game-autocomplete";
import {
    setPersonalActiveQuest,
    rollPersonalQuest,
    getUserPersonalActiveQuests,
} from "@/app/lib/personal-quest-actions";
import type { ActiveQuestDTO } from "@/lib/personal-quests-core";
import { completeQuest, dropQuest } from "@/app/lib/quest-actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";

type QuestType = "MAIN" | "SIDE";

interface PersonalQuestHubProps {
    currentUserId: string;
    currentUserName: string;
}

export function PersonalQuestHub({ currentUserId, currentUserName }: PersonalQuestHubProps) {
    const router = useRouter();
    const { data: session } = useSession();
    const { theme: providerTheme } = useTheme();
    const [domTheme, setDomTheme] = useState<string | null>(null);

    useEffect(() => {
        if (typeof document === "undefined") return;
        const readTheme = () => {
            const attr =
                document.documentElement.getAttribute("data-theme") ||
                document.querySelector("[data-theme]")?.getAttribute("data-theme");
            if (attr) setDomTheme(attr);
        };
        readTheme();
        const observer = new MutationObserver(readTheme);
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });
        const scopedRoot = document.querySelector("[data-theme]");
        if (scopedRoot && scopedRoot !== document.documentElement) {
            observer.observe(scopedRoot, {
                attributes: true,
                attributeFilter: ["data-theme"],
            });
        }
        return () => observer.disconnect();
    }, []);

    const equippedTheme = domTheme || providerTheme || session?.user?.equipped_theme || "cyberpunk";

    const [questType, setQuestType] = useState<QuestType>("MAIN");
    const [mode, setMode] = useState<"DIRECT" | "ROULETTE">("DIRECT");

    // Quests Ativas do Usuário
    const [activeQuests, setActiveQuests] = useState<{
        activeMain: ActiveQuestDTO | null;
        activeSide: ActiveQuestDTO | null;
    }>({ activeMain: null, activeSide: null });

    // Seleção direta
    const [directGame, setDirectGame] = useState<GameSearchResult | null>(null);
    const [isActivatingDirect, setIsActivatingDirect] = useState(false);

    // Roleta Solo
    const [soloCandidates, setSoloCandidates] = useState<GameSearchResult[]>([]);
    const [isRolling, setIsRolling] = useState(false);
    const [cycleText, setCycleText] = useState("");
    const rollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const isMountedRef = useRef(true);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            if (rollIntervalRef.current) {
                clearInterval(rollIntervalRef.current);
                rollIntervalRef.current = null;
            }
        };
    }, []);

    // Modal de Drop / Abandono & Modal de Conclusão
    const [isDropModalOpen, setIsDropModalOpen] = useState(false);
    const [isDropping, setIsDropping] = useState(false);
    const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
    const [isCompleting, setIsCompleting] = useState(false);

    // Feedback
    const [feedback, setFeedback] = useState<{ success?: boolean; message?: string } | null>(null);

    // Carregar quests ativas
    const reloadActiveQuests = useCallback(async () => {
        try {
            const data = await getUserPersonalActiveQuests();
            setActiveQuests(data);
        } catch (err) {
            console.error("Erro ao carregar quests ativas:", err);
            setFeedback({
                success: false,
                message: "Não foi possível carregar suas quests ativas. Tente recarregar a página.",
            });
        }
    }, []);

    useEffect(() => {
        reloadActiveQuests();
    }, [reloadActiveQuests]);

    const activeQuest = questType === "MAIN" ? activeQuests.activeMain : activeQuests.activeSide;

    const handleSelectDirectGame = (game: GameSearchResult) => {
        setDirectGame(game);
        setFeedback(null);
    };

    const handleAddSoloCandidate = (game: GameSearchResult) => {
        if (soloCandidates.length >= 4) {
            setFeedback({ success: false, message: "Máximo de 4 jogos no sorteio solo." });
            return;
        }
        if (soloCandidates.some((c) => c.nome.toLowerCase() === game.nome.toLowerCase())) {
            setFeedback({ success: false, message: "Este jogo já está na sua lista de sorteio." });
            return;
        }
        setSoloCandidates((prev) => [...prev, game]);
        setFeedback(null);
    };

    const handleRemoveSoloCandidate = (index: number) => {
        setSoloCandidates((prev) => prev.filter((_, i) => i !== index));
    };

    const handleActivateDirect = async () => {
        if (!directGame) return;
        setIsActivatingDirect(true);
        setFeedback(null);

        try {
            const res = await setPersonalActiveQuest({
                title: directGame.nome,
                igdb_id: directGame.id ? String(directGame.id) : undefined,
                cover_url: directGame.imageUrl,
                quest_type: questType === "MAIN" ? "MAIN_QUEST" : "SIDE_QUEST",
            });

            if (res.success) {
                setFeedback({
                    success: true,
                    message: `"${directGame.nome}" agora é sua ${questType === "MAIN" ? "Main Quest" : "Side Quest"} ativa!`,
                });
                setDirectGame(null);
                await reloadActiveQuests();
                router.refresh();
            } else {
                const errMsg = "error" in res && typeof res.error === "string" ? res.error : "Falha ao ativar quest.";
                setFeedback({ success: false, message: errMsg });
            }
        } catch {
            setFeedback({ success: false, message: "Erro inesperado ao ativar quest." });
        } finally {
            setIsActivatingDirect(false);
        }
    };

    const handleRollSolo = async () => {
        if (soloCandidates.length < 2) {
            setFeedback({ success: false, message: "Adicione pelo menos 2 jogos para sortear." });
            return;
        }

        setIsRolling(true);
        setFeedback(null);
        setCycleText(soloCandidates[0]?.nome ?? "");

        if (rollIntervalRef.current) {
            clearInterval(rollIntervalRef.current);
            rollIntervalRef.current = null;
        }

        // Animação de roleta usando RandomizerRollOverlay temático (UX03-2 A)
        let counter = 0;
        const totalSpins = 20;
        rollIntervalRef.current = setInterval(() => {
            if (!isMountedRef.current) {
                if (rollIntervalRef.current) {
                    clearInterval(rollIntervalRef.current);
                    rollIntervalRef.current = null;
                }
                return;
            }

            counter++;
            setCycleText(soloCandidates[counter % soloCandidates.length]?.nome ?? "");

            if (counter >= totalSpins) {
                if (rollIntervalRef.current) {
                    clearInterval(rollIntervalRef.current);
                    rollIntervalRef.current = null;
                }
                void finalizeRoll();
            }
        }, 120);

        const finalizeRoll = async () => {
            if (!isMountedRef.current) return;

            const candidatesPayload = soloCandidates.map((c) => ({
                title: c.nome,
                igdb_id: c.id ? String(c.id) : undefined,
                cover_url: c.imageUrl,
                quest_type: questType === "MAIN" ? ("MAIN_QUEST" as const) : ("SIDE_QUEST" as const),
            }));

            try {
                const res = await rollPersonalQuest(
                    candidatesPayload,
                    questType === "MAIN" ? "MAIN_QUEST" : "SIDE_QUEST"
                );
                if (!isMountedRef.current) return;

                if (res.success && "game" in res && res.game) {
                    const winGame = res.game;
                    setFeedback({
                        success: true,
                        message: `🎲 Sorteado! "${winGame.title}" foi definido como sua quest ativa!`,
                    });
                    setSoloCandidates([]);
                    await reloadActiveQuests();
                    if (!isMountedRef.current) return;
                    router.refresh();
                } else {
                    const errMsg = "error" in res && typeof res.error === "string" ? res.error : "Falha no sorteio.";
                    setFeedback({ success: false, message: errMsg });
                }
            } catch {
                if (isMountedRef.current) {
                    setFeedback({ success: false, message: "Erro inesperado ao sortear." });
                }
            } finally {
                if (isMountedRef.current) {
                    setIsRolling(false);
                    setCycleText("");
                }
            }
        };
    };

    const handleCompleteCurrentQuest = async () => {
        if (!activeQuest || isCompleting) return;
        setIsCompleting(true);
        try {
            const res = await completeQuest(activeQuest.gameId);
            if (res.success) {
                setFeedback({
                    success: true,
                    message: `Parabéns! "${activeQuest.title}" foi marcado como concluído.`,
                });
                setIsCompleteModalOpen(false);
                await reloadActiveQuests();
                router.refresh();
            } else {
                setFeedback({ success: false, message: res.error || "Erro ao concluir quest." });
            }
        } catch {
            setFeedback({ success: false, message: "Erro inesperado ao concluir quest." });
        } finally {
            setIsCompleting(false);
        }
    };

    const handleConfirmDrop = async () => {
        if (!activeQuest) return;
        setIsDropping(true);
        try {
            const res = await dropQuest(activeQuest.gameId);
            if (res.success) {
                setFeedback({
                    success: true,
                    message: `"${activeQuest.title}" foi abandonado. O slot está livre para uma nova quest.`,
                });
                setIsDropModalOpen(false);
                await reloadActiveQuests();
                router.refresh();
            } else {
                setFeedback({ success: false, message: res.error || "Erro ao dropar quest." });
            }
        } catch {
            setFeedback({ success: false, message: "Erro inesperado ao dropar quest." });
        } finally {
            setIsDropping(false);
        }
    };

    return (
        <div className="flex flex-col gap-6 sm:gap-8 w-full max-w-[1920px] mx-auto">
            {/* Header com Estética Cyberpunk */}
            <div className="relative overflow-hidden rounded-3xl border border-theme bg-theme-card/90 p-6 sm:p-8 backdrop-blur-xl shadow-[0_0_40px_var(--theme-glow)]">
                <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-theme-primary/15 blur-3xl pointer-events-none" />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-2">
                        <div className="flex items-center gap-2.5">
                            <span className="rounded-md border border-primary/50 bg-primary/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                                Hub de Quests Pessoais
                            </span>
                            <span className="text-xs font-bold text-zinc-400 uppercase tracking-widest">
                                • Jogador: {currentUserName}
                            </span>
                        </div>
                        <h1 className="text-balance text-2xl sm:text-4xl font-black uppercase tracking-tight text-white drop-shadow-md">
                            {activeQuest ? "Quest Ativa em Andamento" : "Escolha sua Próxima Aventura"}
                        </h1>
                        <p className="text-xs sm:text-base text-zinc-400 max-w-2xl font-medium">
                            {activeQuest
                                ? `Você possui uma ${questType === "MAIN" ? "Main Quest" : "Side Quest"} ativa. Conclua ou drope a quest atual para liberar este slot.`
                                : "Selecione o jogo que você está jogando ou monte um sorteio solo para vencer a paralisia do backlog. Ganhe XP, avance nos contratos e conquiste troféus!"}
                        </p>
                    </div>

                    {/* Switcher Main Quest vs Side Quest (Dual-Paradigm 2x1) */}
                    <div className="grid grid-cols-2 w-full md:w-auto md:inline-flex rounded-xl border border-zinc-800 bg-zinc-900/90 p-1.5 shadow-inner shrink-0 gap-1">
                        <button
                            type="button"
                            onClick={() => {
                                setQuestType("MAIN");
                                setFeedback(null);
                            }}
                            className={cn(
                                "no-theme flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 sm:px-4 py-2.5 text-center text-xs sm:text-sm font-bold uppercase tracking-wider transition-[background-color,border-color,color,box-shadow]",
                                questType === "MAIN"
                                    ? "border border-amber-500/50 bg-amber-500/20 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.25)]"
                                    : "border border-transparent text-zinc-400 hover:text-zinc-200"
                            )}
                        >
                            <Swords className="h-4 w-4 shrink-0" />
                            <span>Main Quest</span>
                            {activeQuests.activeMain && <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse motion-reduce:animate-none" />}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setQuestType("SIDE");
                                setFeedback(null);
                            }}
                            className={cn(
                                "no-theme flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 sm:px-4 py-2.5 text-center text-xs sm:text-sm font-bold uppercase tracking-wider transition-[background-color,border-color,color,box-shadow]",
                                questType === "SIDE"
                                    ? "border border-emerald-500/50 bg-emerald-500/20 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.25)]"
                                    : "border border-transparent text-zinc-400 hover:text-zinc-200"
                            )}
                        >
                            <Compass className="h-4 w-4 shrink-0" />
                            <span>Side Quest</span>
                            {activeQuests.activeSide && <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse motion-reduce:animate-none" />}
                        </button>
                    </div>
                </div>

                {/* Sub-abas apenas quando o slot NÃO estiver ocupado */}
                {!activeQuest && (
                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 sm:inline-grid gap-3 w-full sm:w-auto border-t border-zinc-800/80 pt-6">
                        <button
                            type="button"
                            onClick={() => setMode("DIRECT")}
                            className={cn(
                                "no-theme flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wider transition-[background-color,border-color,color,box-shadow]",
                                mode === "DIRECT"
                                    ? "border border-primary bg-primary/20 text-primary shadow-[0_0_15px_var(--theme-glow)]"
                                    : "border border-transparent text-zinc-400 hover:text-zinc-200"
                            )}
                        >
                            <Sparkles className="h-4 w-4 shrink-0" />
                            Seleção Direta (1 Clique)
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode("ROULETTE")}
                            className={cn(
                                "no-theme flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wider transition-[background-color,border-color,color,box-shadow]",
                                mode === "ROULETTE"
                                    ? "border border-secondary bg-secondary/20 text-secondary shadow-[0_0_15px_var(--theme-glow)]"
                                    : "border border-transparent text-zinc-400 hover:text-zinc-200"
                            )}
                        >
                            <Dices className="h-4 w-4 shrink-0" />
                            Roleta de Sorteio Solo
                        </button>
                    </div>
                )}
            </div>

            {/* Feedback Alert */}
            {feedback && (
                <div
                    role={feedback.success ? "status" : "alert"}
                    aria-live="polite"
                    className={cn(
                        "flex items-center justify-between gap-3 rounded-xl border p-4 backdrop-blur-md animate-fade-in motion-reduce:animate-none",
                        feedback.success
                            ? "border-emerald-500/60 bg-emerald-950/30 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.2)]"
                            : "border-red-500/60 bg-red-950/30 text-red-300 shadow-[0_0_20px_rgba(239,68,68,0.2)]"
                    )}
                >
                    <div className="flex min-w-0 items-center gap-3">
                        {feedback.success ? (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                        ) : (
                            <ShieldAlert className="h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
                        )}
                        <span className="text-xs sm:text-sm font-bold">{feedback.message}</span>
                    </div>

                    {feedback.success && (
                        <Link
                            href="/"
                            className="flex min-h-11 sm:min-h-9 shrink-0 items-center gap-2 rounded-lg bg-emerald-600/30 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-emerald-200 hover:bg-emerald-600/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
                        >
                            Ir para o Hub
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                    )}
                </div>
            )}

            {/* CASO 1: Slot Bloqueado por Quest Ativa */}
            {activeQuest ? (
                <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/90 p-6 sm:p-8 backdrop-blur-xl">
                    <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                        <div className="flex items-center gap-4 sm:gap-5 min-w-0 w-full">
                            <div className="relative h-32 w-24 shrink-0 overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl">
                                <Image
                                    src={activeQuest.coverUrl || "/placeholder-game.jpg"}
                                    alt={activeQuest.title}
                                    fill
                                    className="object-cover"
                                    sizes="96px"
                                />
                                <div className="absolute top-1.5 left-1.5 rounded bg-black/80 px-1.5 py-0.5 text-xs font-black uppercase text-amber-400 border border-amber-400/40">
                                    Ativo
                                </div>
                            </div>

                            <div className="flex flex-col gap-2 min-w-0">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                    <span className="flex items-center gap-1 text-xs font-black uppercase tracking-wider text-amber-400">
                                        <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                        Slot Ocupado ({questType === "MAIN" ? "Main Quest" : "Side Quest"})
                                    </span>
                                    {activeQuest.hltbTime && (
                                        <span className="text-xs font-bold text-zinc-500 font-mono tabular-nums">
                                            • {activeQuest.hltbTime}h HLTB
                                        </span>
                                    )}
                                </div>

                                <h2 className="text-xl sm:text-2xl font-black text-white truncate">
                                    {activeQuest.title}
                                </h2>

                                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                                    <div
                                        role="progressbar"
                                        aria-valuenow={activeQuest.progressPercentage}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        aria-label={`Progresso de ${activeQuest.title}`}
                                        className="w-full max-w-40 bg-zinc-800 rounded-full h-2 overflow-hidden"
                                    >
                                        <div
                                            className="h-full bg-gradient-to-r from-amber-400 to-yellow-500 rounded-full"
                                            style={{ width: `${activeQuest.progressPercentage}%` }}
                                        />
                                    </div>
                                    <span className="text-xs font-mono font-bold text-zinc-300 tabular-nums whitespace-nowrap">
                                        {activeQuest.progressPercentage}% concluído
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Ações de Quests Ativa */}
                        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                            <Link
                                href="/board"
                                className="flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-3 text-xs font-black uppercase tracking-wider text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-[border-color,background-color,color] min-h-[48px]"
                            >
                                <Scroll className="h-4 w-4 text-primary" aria-hidden="true" />
                                Mural de Contratos
                            </Link>

                            <Button
                                type="button"
                                onClick={() => setIsCompleteModalOpen(true)}
                                disabled={isCompleting}
                                className="no-theme flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-xs font-black uppercase tracking-wider text-white shadow-[0_0_15px_rgba(16,185,129,0.4)] hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 transition-[background-color,box-shadow,transform] min-h-[48px]"
                            >
                                {isCompleting ? (
                                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                ) : (
                                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                )}
                                {isCompleting ? "Concluindo…" : "Concluir Quest (100%)"}
                            </Button>

                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsDropModalOpen(true)}
                                className="no-theme flex items-center gap-2 rounded-xl border-red-500/40 bg-red-950/30 px-4 py-3 text-xs font-black uppercase tracking-wider text-red-300 hover:bg-red-950/60 hover:border-red-500/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 transition-[border-color,background-color,color] min-h-[48px]"
                            >
                                <XCircle className="h-4 w-4 text-red-400" aria-hidden="true" />
                                Dropar Quest
                            </Button>
                        </div>
                    </div>
                </div>
            ) : (
                <>
                    {/* CASO 2: Modo Seleção Direta */}
                    {mode === "DIRECT" && (
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                            <div className="lg:col-span-7 flex flex-col gap-4 rounded-2xl border border-theme/40 bg-theme-card/85 p-6 backdrop-blur-xl">
                                <div className="space-y-1">
                                    <h2 className="text-base sm:text-lg font-bold uppercase tracking-wide text-zinc-200">
                                        Buscar Jogo na IGDB
                                    </h2>
                                    <p className="text-xs text-zinc-400">
                                        Digite o nome do jogo que você vai jogar para vinculá-lo imediatamente como sua {questType === "MAIN" ? "Main Quest" : "Side Quest"}.
                                    </p>
                                </div>

                                <div className="relative z-30 pt-2">
                                    <GameAutocomplete
                                        onSelect={handleSelectDirectGame}
                                    />
                                </div>
                            </div>

                            <div className="lg:col-span-5 flex flex-col gap-4 rounded-2xl border border-theme/40 bg-theme-card/85 p-6 backdrop-blur-xl">
                                <h2 className="text-base sm:text-lg font-bold uppercase tracking-wide text-zinc-200">
                                    Jogo Selecionado
                                </h2>

                                {directGame ? (
                                    <div className="flex flex-col gap-4">
                                        <div className="flex gap-4 items-center bg-zinc-900/60 p-4 rounded-xl border border-zinc-800">
                                            <div className="relative h-24 w-18 shrink-0 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-800">
                                                <Image
                                                    src={directGame.imageUrl || "/placeholder-game.jpg"}
                                                    alt={directGame.nome}
                                                    fill
                                                    className="object-cover"
                                                    sizes="80px"
                                                />
                                            </div>
                                            <div className="flex flex-col gap-1 min-w-0">
                                                <h3 className="text-base font-black text-white truncate">
                                                    {directGame.nome}
                                                </h3>
                                                <span className="text-xs font-bold text-primary uppercase">
                                                    {questType === "MAIN" ? "Campanha Principal" : "Campanha Secundária"}
                                                </span>
                                            </div>
                                        </div>

                                        <Button
                                            type="button"
                                            onClick={handleActivateDirect}
                                            disabled={isActivatingDirect}
                                            className="no-theme w-full h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-black uppercase tracking-wider text-xs sm:text-sm shadow-[0_0_20px_var(--theme-glow)] transition-[background-color,transform] active:scale-98"
                                        >
                                            {isActivatingDirect ? "Ativando Quest…" : `Ativar como Minha ${questType === "MAIN" ? "Main Quest" : "Side Quest"}`}
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center py-10 text-center gap-2 border border-dashed border-zinc-800 rounded-xl">
                                        <Sparkles className="h-8 w-8 text-zinc-600" />
                                        <p className="text-xs text-zinc-500 font-bold uppercase tracking-wider">
                                            Nenhum jogo selecionado ainda
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* CASO 3: Modo Roleta Solo */}
                    {mode === "ROULETTE" && (
                        <div className="flex flex-col gap-6">
                            <div className="rounded-2xl border border-theme/40 bg-theme-card/85 p-6 backdrop-blur-xl space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div>
                                        <h2 className="text-base sm:text-lg font-bold uppercase tracking-wide text-zinc-200 tabular-nums">
                                            Adicionar Jogos ao Pote Solo ({soloCandidates.length}/4)
                                        </h2>
                                        <p className="text-xs text-zinc-400">
                                            Adicione de 2 a 4 opções de backlog e deixe o destino escolher seu próximo jogo.
                                        </p>
                                    </div>

                                    <Button
                                        type="button"
                                        onClick={handleRollSolo}
                                        disabled={soloCandidates.length < 2 || isRolling}
                                        className="no-theme h-12 px-6 bg-secondary hover:bg-secondary/90 text-secondary-foreground font-black uppercase tracking-wider text-xs sm:text-sm shadow-[0_0_20px_var(--theme-glow)] transition-[background-color,transform,opacity] active:scale-98 disabled:opacity-50"
                                    >
                                        <Dices className="h-4 w-4 mr-2" aria-hidden="true" />
                                        {isRolling ? "Sorteando…" : "Girar Roleta Solo"}
                                    </Button>
                                </div>

                                {soloCandidates.length < 4 && (
                                    <div className="relative z-30 pt-2">
                                        <GameAutocomplete
                                            onSelect={handleAddSoloCandidate}
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Grid de Candidatos (Dual-Paradigm 4x1 no Desktop, 2x2 no Mobile) */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                {soloCandidates.map((candidate, index) => (
                                    <div
                                        key={candidate.id || index}
                                        className="group relative flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 hover:border-zinc-700 transition-colors"
                                    >
                                        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-zinc-800 border border-zinc-800">
                                            <Image
                                                src={candidate.imageUrl || "/placeholder-game.jpg"}
                                                alt={candidate.nome}
                                                fill
                                                className="object-cover group-hover:scale-105 transition-transform duration-300"
                                                sizes="(max-width: 768px) 50vw, 25vw"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveSoloCandidate(index)}
                                                className="no-theme absolute right-2 top-2 flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-black/80 text-zinc-300 hover:text-red-400 hover:bg-black transition-colors"
                                                title="Remover"
                                                aria-label={`Remover ${candidate.nome}`}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                        <span className="mt-2 text-sm font-bold text-zinc-200 truncate">
                                            {candidate.nome}
                                        </span>
                                    </div>
                                ))}

                                {/* Slots Vazios até 4 */}
                                {Array.from({ length: Math.max(0, 4 - soloCandidates.length) }).map((_, i) => (
                                    <div
                                        key={`empty-${i}`}
                                        className="flex flex-col items-center justify-center aspect-[3/4] rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 text-center p-4"
                                    >
                                        <Plus className="h-6 w-6 text-zinc-700 mb-2" />
                                        <span className="text-xs font-bold text-zinc-600 uppercase tracking-wider">
                                            Slot Vazio
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* Modal de Confirmação para Concluir Quest (UX03) */}
            <Dialog open={isCompleteModalOpen} onOpenChange={setIsCompleteModalOpen}>
                <DialogContent className="overscroll-contain rounded-2xl border border-emerald-500/40 bg-zinc-950 p-6 sm:max-w-md">
                    <DialogHeader className="space-y-2">
                        <DialogTitle className="text-lg font-black text-white uppercase">
                            Concluir Quest (100%)?
                        </DialogTitle>
                        <DialogDescription className="text-xs sm:text-sm text-zinc-400">
                            {activeQuest
                                ? `Tem certeza que deseja marcar "${activeQuest.title}" como concluído? O slot será liberado para uma nova aventura.`
                                : "Tem certeza que deseja concluir esta quest?"}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-6 flex flex-row justify-end gap-2.5">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setIsCompleteModalOpen(false)}
                            disabled={isCompleting}
                            className="no-theme min-h-11 sm:min-h-10 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-bold text-zinc-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            onClick={handleCompleteCurrentQuest}
                            disabled={isCompleting}
                            className="no-theme min-h-11 sm:min-h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-black uppercase tracking-wider text-white shadow-[0_0_15px_rgba(16,185,129,0.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                        >
                            {isCompleting ? (
                                <>
                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                    Concluindo…
                                </>
                            ) : (
                                "Confirmar Conclusão"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal de Confirmação para Dropar Quest */}
            <Dialog open={isDropModalOpen} onOpenChange={setIsDropModalOpen}>
                <DialogContent className="overscroll-contain rounded-2xl border border-zinc-800 bg-zinc-950 p-6 sm:max-w-md">
                    <DialogHeader className="space-y-2">
                        <DialogTitle className="text-lg font-black text-white uppercase">
                            Tem certeza que deseja dropar esta quest?
                        </DialogTitle>
                        <DialogDescription className="text-xs sm:text-sm text-zinc-400">
                            {activeQuest && activeQuest.progressPercentage < 20 ? (
                                <span className="text-amber-300 font-bold block">
                                    ⚠️ Seu progresso atual é de apenas {activeQuest.progressPercentage}%. Abandonar quests precocemente aplicará uma penalidade de 7 dias de cooldown para novas gerações via IA.
                                </span>
                            ) : (
                                "O jogo será movido para seu histórico como Dropado e o slot será liberado imediatamente para você escolher outra aventura."
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-6 flex flex-row justify-end gap-2.5">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setIsDropModalOpen(false)}
                            className="no-theme min-h-11 sm:min-h-10 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-bold text-zinc-300 hover:text-white"
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={handleConfirmDrop}
                            disabled={isDropping}
                            className="no-theme min-h-11 sm:min-h-10 rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-black uppercase tracking-wider text-white shadow-[0_0_15px_rgba(220,38,38,0.4)]"
                        >
                            {isDropping ? (
                                <>
                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                    Dropando…
                                </>
                            ) : (
                                "Confirmar Drop"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Overlay Temático da Roleta Solo (UX03-2 A) */}
            <RandomizerRollOverlay
                isRolling={isRolling}
                equippedTheme={equippedTheme}
                cycleText={cycleText}
            />
        </div>
    );
}
