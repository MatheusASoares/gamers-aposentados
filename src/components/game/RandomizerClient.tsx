"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { Loader2, Dices, AlertTriangle, RefreshCw, Users } from "lucide-react";
import { useTheme } from "@/components/providers";
import { GameSearchResult } from "@/components/ui/game-autocomplete";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import { getRandomizerStatus } from "@/app/lib/quest-actions";
import {
    getOpenPool,
    saveSelections,
    executeRoll,
    GameSelection,
    PoolEntryData,
    getPastIncompleteGames,
} from "@/app/lib/pool-actions";
import {
    proposeSpecialGame,
    getPendingSpecialGameProposals,
    SpecialProposalDTO,
} from "@/app/lib/special-game-actions";
import { HltbAiResponse, HltbAiResult } from "@/types/api";

import {
    QuestType,
    LocalCandidate,
    ActiveGuildContext,
    WinnerState,
    LockStatus,
} from "./randomizer/types";
import { RandomizerHeader } from "./randomizer/RandomizerHeader";
import { RandomizerNominations } from "./randomizer/RandomizerNominations";
import { RandomizerSpecialGameCard } from "./randomizer/RandomizerSpecialGameCard";
import { RandomizerDisplayBox } from "./randomizer/RandomizerDisplayBox";
import { RandomizerRollOverlay } from "./randomizer/RandomizerRollOverlay";

export type { ActiveGuildContext, QuestType, LocalCandidate };

export function RandomizerClient({
    currentUserId,
    currentUserName,
    currentUserEmail,
    canAddGames,
    isLeader = false,
    otherPlayerName: defaultOtherName,
    activeGuild,
}: {
    currentUserId: string;
    currentUserName: string;
    currentUserEmail: string;
    canAddGames: boolean;
    isLeader?: boolean;
    otherPlayerName?: string;
    activeGuild?: ActiveGuildContext | null;
}) {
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

    const isOnlyMain = activeGuild?.questMode === "ONLY_MAIN";
    const [questType, setQuestType] = useState<QuestType>(isOnlyMain ? "MAIN" : "SIDE");

    // Pool state
    const [poolId, setPoolId] = useState<string | null>(null);
    const [mySelections, setMySelections] = useState<LocalCandidate[]>([]);
    const [otherSelections, setOtherSelections] = useState<PoolEntryData[]>([]);
    const [isEditing, setIsEditing] = useState(false);
    const [addingGame, setAddingGame] = useState(false);
    const [savedSnapshot, setSavedSnapshot] = useState<LocalCandidate[]>([]);

    const [lockStatus, setLockStatus] = useState<LockStatus>({ locked: false });

    // Special break state
    const [pastIncompleteGames, setPastIncompleteGames] = useState<
        { id: string; title: string; cover_url: string | null; igdb_id: string | null }[]
    >([]);
    const [isInsertingSpecial, setIsInsertingSpecial] = useState(false);
    const [pendingProposals, setPendingProposals] = useState<SpecialProposalDTO[]>([]);

    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isRolling, setIsRolling] = useState(false);
    const [isTestRolling, setIsTestRolling] = useState(false);
    const [isEmergencyDialogOpen, setIsEmergencyDialogOpen] = useState(false);
    const [winner, setWinner] = useState<WinnerState>(null);
    const [saveStatus, setSaveStatus] = useState<{ success?: boolean; message?: string } | null>(
        null,
    );
    const [hltbTimes, setHltbTimes] = useState<Record<string, number | null>>({});
    const [isFetchingHltb, setIsFetchingHltb] = useState(false);
    const [refreshingTitles, setRefreshingTitles] = useState<Set<string>>(new Set());

    const [cycleText, setCycleText] = useState<string>("");
    const cycleIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const testRollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const loadRequestIdRef = useRef(0);

    useEffect(() => {
        return () => {
            if (cycleIntervalRef.current) {
                clearInterval(cycleIntervalRef.current);
                cycleIntervalRef.current = null;
            }
            if (testRollTimeoutRef.current) {
                clearTimeout(testRollTimeoutRef.current);
                testRollTimeoutRef.current = null;
            }
        };
    }, []);

    const isTestUser =
        (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") &&
        currentUserEmail.endsWith("@test.com");
    const activeMemberCount = activeGuild?.activeMembers?.length || 2;
    const guildQuota = questType === "MAIN"
        ? (activeGuild?.mainQuestNominations ?? 2)
        : (activeGuild?.sideQuestNominations ?? 3);
    const requiredTotal = isTestUser
        ? (questType === "MAIN" ? 4 : 6)
        : guildQuota * activeMemberCount;
    const maxPerPerson = isTestUser ? requiredTotal : guildQuota;

    // Determine the "other" user's name from pool entries or from the prop
    const otherUserName =
        otherSelections.length > 0 ? otherSelections[0].userName : defaultOtherName;

    const loadPool = useCallback(
        async (type: QuestType, silent: boolean = false) => {
            const requestId = ++loadRequestIdRef.current;
            if (!silent) {
                setIsLoading(true);
                setLoadError(null);
            }
            try {
                const [pool, status, proposals] = await Promise.all([
                    getOpenPool(type, activeGuild?.id),
                    getRandomizerStatus(
                        type === "MAIN" ? "MAIN_QUEST" : "SIDE_QUEST",
                        activeGuild?.id,
                    ),
                    getPendingSpecialGameProposals(type, activeGuild?.id),
                ]);

                if (requestId !== loadRequestIdRef.current) {
                    return;
                }

                if (pool) {
                    setPoolId(pool.poolId);

                    const mine = pool.entries
                        .filter((e) => e.userId === currentUserId)
                        .map((e) => ({
                            id: e.gameIgdbId,
                            nome: e.gameTitle,
                            imageUrl: e.gameImageUrl,
                            nominator: e.userName,
                            entryId: e.id,
                        }));

                    const others = pool.entries.filter((e) => e.userId !== currentUserId);

                    // Update HLTB times from pool data
                    setHltbTimes((prev) => {
                        const next = { ...prev };
                        pool.entries.forEach((e) => {
                            if (e.hltb_time !== undefined && e.hltb_time !== null) {
                                next[e.gameTitle] = e.hltb_time;
                            }
                        });
                        return next;
                    });

                    setMySelections(mine);
                    setSavedSnapshot(mine);
                    setOtherSelections(others);

                    // Check for winner
                    if (pool.winnerId && pool.winnerTitle) {
                        setWinner({
                            title: pool.winnerTitle,
                            imageUrl: pool.winnerImageUrl,
                        });
                    } else {
                        setWinner(null);
                    }
                } else {
                    setPoolId(null);
                    setMySelections([]);
                    setSavedSnapshot([]);
                    setOtherSelections([]);
                    setWinner(null);
                }

                setLockStatus(status);
                setPendingProposals(proposals);
            } catch (err) {
                console.error("Error loading pool:", err);
                if (!silent && requestId === loadRequestIdRef.current) {
                    setLoadError(
                        "Não foi possível carregar o pote de indicações. Verifique sua conexão e tente novamente.",
                    );
                }
            } finally {
                if (!silent && requestId === loadRequestIdRef.current) {
                    setIsLoading(false);
                }
            }
        },
        [currentUserId, activeGuild?.id],
    );

    const handleRefreshHltb = async (title: string) => {
        if (refreshingTitles.has(title)) return;

        setRefreshingTitles((prev) => {
            const next = new Set(prev);
            next.add(title);
            return next;
        });

        try {
            const aiRes = await fetch("/api/ai/hltb", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ titles: [title] }),
            });

            if (aiRes.ok) {
                const aiData: HltbAiResponse = await aiRes.json();
                setHltbTimes((prev) => {
                    const next = { ...prev };
                    aiData.results.forEach((r: HltbAiResult) => {
                        next[r.title] = r.mainStory || null;
                    });
                    return next;
                });
            }
        } catch (err) {
            console.error("Manual AI fetch failed", err);
        } finally {
            setRefreshingTitles((prev) => {
                const next = new Set(prev);
                next.delete(title);
                return next;
            });
        }
    };

    const fetchPastIncompleteGames = useCallback(async () => {
        const res = await getPastIncompleteGames(activeGuild?.id);
        if (res.success && res.games) {
            setPastIncompleteGames(res.games);
        }
    }, [activeGuild?.id]);

    // Load initial data on mount and on questType change
    useEffect(() => {
        setIsEditing(false);
        setSaveStatus(null);
        loadPool(questType);

        fetchPastIncompleteGames();
    }, [questType, loadPool, fetchPastIncompleteGames]);

    const handleInsertSpecialGame = async (gameToInsert: {
        id?: string;
        igdbId?: string | null;
        nome: string;
        imageUrl?: string | null;
    }): Promise<boolean> => {
        setIsInsertingSpecial(true);
        setSaveStatus(null);
        try {
            const res = await proposeSpecialGame(questType, gameToInsert, activeGuild?.id);
            if (res.success) {
                setSaveStatus({
                    success: true,
                    message:
                        res.message ||
                        `Proposta de Pausa Ativa enviada para "${gameToInsert.nome}". Aguardando confirmação do outro jogador.`,
                });
                const proposals = await getPendingSpecialGameProposals(questType, activeGuild?.id);
                setPendingProposals(proposals);
                return true;
            } else {
                setSaveStatus({
                    success: false,
                    message: res.error || "Erro ao propor jogo especial.",
                });
                return false;
            }
        } catch (err) {
            console.error("Error proposing special game:", err);
            setSaveStatus({ success: false, message: "Erro de conexão ao servidor." });
            return false;
        } finally {
            setIsInsertingSpecial(false);
        }
    };

    // --- Core Computed States ---
    const totalGames = mySelections.length + otherSelections.length;
    const poolIsComplete = totalGames >= requiredTotal;
    const mySelectionsAreSaved =
        !isEditing &&
        savedSnapshot.length === mySelections.length &&
        savedSnapshot.every((s, i) => s.nome === mySelections[i]?.nome);
    const hasUnsavedChanges =
        isEditing ||
        (mySelections.length > 0 &&
            (savedSnapshot.length !== mySelections.length ||
                !savedSnapshot.every((s, i) => s.nome === mySelections[i]?.nome)));

    // --- Background Polling (Real-time Illusion) ---
    useEffect(() => {
        if (poolIsComplete || isRolling || hasUnsavedChanges || addingGame || isSaving || winner) {
            return;
        }

        const intervalId = setInterval(() => {
            if (typeof document !== "undefined" && document.hidden) {
                return;
            }
            loadPool(questType, true);
        }, 15000);

        const handleVisibilityChange = () => {
            if (typeof document !== "undefined" && !document.hidden) {
                loadPool(questType, true);
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);

        return () => {
            clearInterval(intervalId);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, [
        questType,
        loadPool,
        poolIsComplete,
        isRolling,
        hasUnsavedChanges,
        addingGame,
        isSaving,
        winner,
    ]);

    // --- Handlers ---
    const handleAddGame = (game: GameSearchResult) => {
        if (mySelections.length >= maxPerPerson) return;
        if (mySelections.find((c) => c.nome === game.nome)) return;

        setMySelections((prev) => [...prev, { ...game, nominator: currentUserName }]);
        setAddingGame(false);
    };

    const handleRemoveGame = (index: number) => {
        setMySelections((prev) => prev.filter((_, i) => i !== index));
    };

    const handleSaveSelections = async () => {
        setIsSaving(true);
        setSaveStatus(null);

        try {
            const games: GameSelection[] = mySelections.map((c) => ({
                igdbId: c.id,
                nome: c.nome,
                imageUrl: c.imageUrl,
            }));

            const response = await saveSelections(questType, games, activeGuild?.id);

            if (response.success) {
                setIsEditing(false);
                await loadPool(questType);

                const titlesNeedingHltb = games
                    .map((g) => g.nome)
                    .filter((nome) => hltbTimes[nome] === undefined || hltbTimes[nome] === null);

                if (titlesNeedingHltb.length > 0) {
                    setSaveStatus({
                        success: true,
                        message: "Seleções salvas! Consultando HLTB…",
                    });
                    setIsFetchingHltb(true);
                    try {
                        const aiRes = await fetch("/api/ai/hltb", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ titles: titlesNeedingHltb }),
                        });

                        if (aiRes.ok) {
                            const aiData: HltbAiResponse = await aiRes.json();
                            setHltbTimes((prev) => {
                                const next = { ...prev };
                                aiData.results.forEach((r: HltbAiResult) => {
                                    next[r.title] = r.mainStory || null;
                                });
                                return next;
                            });
                            setSaveStatus({
                                success: true,
                                message: "Seleções salvas com sucesso!",
                            });
                        } else {
                            setSaveStatus({
                                success: true,
                                message: "Seleções salvas (Falha no HLTB)",
                            });
                        }
                    } catch (err) {
                        console.error("AI fetch failed", err);
                        setSaveStatus({
                            success: true,
                            message: "Seleções salvas (Erro no HLTB)",
                        });
                    } finally {
                        setIsFetchingHltb(false);
                    }
                } else {
                    setSaveStatus({
                        success: true,
                        message: "Seleções salvas com sucesso!",
                    });
                }
            } else {
                setSaveStatus({ success: false, message: response.error || "Erro ao salvar." });
            }
        } catch (err) {
            console.error(err);
            setSaveStatus({ success: false, message: "Erro ao conectar ao servidor." });
        } finally {
            setIsSaving(false);
        }
    };

    const handleStartEditing = () => {
        setSavedSnapshot([...mySelections]);
        setIsEditing(true);
    };

    const handleCancelEditing = () => {
        setMySelections(savedSnapshot);
        setIsEditing(false);
        setAddingGame(false);
    };

    const handleRoll = async (forceEmergency: boolean = false, confirmed: boolean = false) => {
        if (!poolId || isRolling || isSaving || lockStatus.locked || winner) return;

        const count = mySelections.length + otherSelections.length;
        if (!forceEmergency && count < requiredTotal) return;
        if (forceEmergency && count < 1) return;

        if (forceEmergency && !confirmed) {
            setIsEmergencyDialogOpen(true);
            return;
        }

        if (forceEmergency) {
            setIsEmergencyDialogOpen(false);
        }

        setIsRolling(true);
        setIsTestRolling(false);
        setWinner(null);
        setSaveStatus(null);

        try {
            const allCandidates = [
                ...mySelections.map((c) => c.nome),
                ...otherSelections.map((c) => c.gameTitle),
            ];

            if (allCandidates.length > 0) {
                let currentIndex = 0;
                cycleIntervalRef.current = setInterval(() => {
                    setCycleText(allCandidates[currentIndex]);
                    currentIndex = (currentIndex + 1) % allCandidates.length;
                }, 100);
            }

            await new Promise((resolve) => setTimeout(resolve, 3000));

            if (cycleIntervalRef.current) {
                clearInterval(cycleIntervalRef.current);
                cycleIntervalRef.current = null;
            }

            const response = await executeRoll(poolId, { forceEmergency });

            if (response.success) {
                const result = response as {
                    success: true;
                    winnerId: string;
                    winnerTitle: string;
                    winnerImageUrl: string | null;
                };
                const cinematicImg =
                    result.winnerImageUrl?.replace("t_cover_big", "t_1080p") || null;
                setWinner({
                    title: result.winnerTitle,
                    imageUrl: cinematicImg,
                });
                setSaveStatus({ success: true, message: "Resultado salvo no Cofre da Guilda!" });
            } else {
                setSaveStatus({ success: false, message: response.error || "Erro no sorteio." });
            }
        } catch (err) {
            console.error(err);
            setSaveStatus({ success: false, message: "Erro fatal ao conectar ao servidor." });
        } finally {
            setIsRolling(false);
            setCycleText("");
        }
    };

    const handleCancelTestRoll = useCallback(() => {
        if (cycleIntervalRef.current) {
            clearInterval(cycleIntervalRef.current);
            cycleIntervalRef.current = null;
        }
        if (testRollTimeoutRef.current) {
            clearTimeout(testRollTimeoutRef.current);
            testRollTimeoutRef.current = null;
        }
        setIsRolling(false);
        setIsTestRolling(false);
        setCycleText("");
    }, []);

    const handleTestRoll = () => {
        if (isRolling) return;
        setIsRolling(true);
        setIsTestRolling(true);
        const sampleGames = [
            "Dead Cells",
            "Elden Ring",
            "Hollow Knight",
            "Chrono Trigger",
            "The Witcher 3: Wild Hunt",
            "Starfield",
            "Final Fantasy VII",
        ];
        if (cycleIntervalRef.current) {
            clearInterval(cycleIntervalRef.current);
            cycleIntervalRef.current = null;
        }
        if (testRollTimeoutRef.current) {
            clearTimeout(testRollTimeoutRef.current);
            testRollTimeoutRef.current = null;
        }

        let idx = 0;
        cycleIntervalRef.current = setInterval(() => {
            setCycleText(sampleGames[idx]);
            idx = (idx + 1) % sampleGames.length;
        }, 120);

        testRollTimeoutRef.current = setTimeout(() => {
            handleCancelTestRoll();
        }, 4000);
    };

    const presentMemberIds = new Set<string>();
    if (mySelections.length > 0) presentMemberIds.add(currentUserId);
    otherSelections.forEach((e) => presentMemberIds.add(e.userId));
    const presentMembers = (activeGuild?.activeMembers ?? []).filter((m) =>
        presentMemberIds.has(m.userId),
    );
    const absentMembers = (activeGuild?.activeMembers ?? []).filter(
        (m) => !presentMemberIds.has(m.userId),
    );

    const handleClearBoard = async () => {
        setWinner(null);
        setSaveStatus(null);
        await loadPool(questType);
    };

    if (!canAddGames) {
        return null;
    }

    return (
        <div className="relative mx-auto min-h-screen w-full px-2 sm:px-6 py-4 pb-24 sm:py-8 lg:pb-8">
            {/* Background effects */}
            <div className="absolute inset-0 z-0 bg-gradient-to-b from-transparent via-black/30 to-black/50" />
            <div className="pointer-events-none absolute inset-0 z-0 bg-[url('/noise.svg')] opacity-[0.03] mix-blend-overlay" />

            <div className="relative z-10 flex w-full flex-col gap-6 sm:gap-8">
                {/* Header Area */}
                <RandomizerHeader
                    questType={questType}
                    onQuestTypeChange={(t) => setQuestType(t)}
                    saveStatus={saveStatus}
                    isOnlyMain={isOnlyMain}
                />

                {isLoading ? (
                    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-3 py-20">
                        <Loader2 className="text-primary h-10 w-10 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        <span className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                            Carregando pote de indicações…
                        </span>
                    </div>
                ) : loadError ? (
                    <div
                        role="alert"
                        className="glass-card border border-red-500/40 bg-red-950/20 flex flex-col items-center justify-center gap-4 rounded-2xl p-8 text-center backdrop-blur-md"
                    >
                        <AlertTriangle className="h-10 w-10 text-red-400" aria-hidden="true" />
                        <div className="space-y-1">
                            <h2 className="text-base sm:text-lg font-black uppercase text-white">
                                Falha ao carregar o sorteador
                            </h2>
                            <p className="max-w-md text-xs sm:text-sm text-zinc-300">{loadError}</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => void loadPool(questType)}
                            className="no-theme inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/60 bg-primary/20 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-primary transition-colors hover:bg-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <RefreshCw className="h-4 w-4" aria-hidden="true" />
                            <span>Tentar novamente</span>
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2 lg:gap-12 xl:gap-16">
                        {/* Left Column: Candidates Pool & Special Break */}
                        <div className="flex flex-col gap-6">
                            <RandomizerNominations
                                activeGuild={activeGuild}
                                currentUserId={currentUserId}
                                currentUserName={currentUserName}
                                otherUserName={otherUserName}
                                maxPerPerson={maxPerPerson}
                                totalGames={totalGames}
                                requiredTotal={requiredTotal}
                                mySelections={mySelections}
                                otherSelections={otherSelections}
                                canAddGames={canAddGames}
                                winner={winner}
                                isEditing={isEditing}
                                addingGame={addingGame}
                                isSaving={isSaving}
                                isFetchingHltb={isFetchingHltb}
                                refreshingTitles={refreshingTitles}
                                hltbTimes={hltbTimes}
                                mySelectionsAreSaved={mySelectionsAreSaved}
                                savedSnapshot={savedSnapshot}
                                onStartEditing={handleStartEditing}
                                onCancelEditing={handleCancelEditing}
                                onAddGame={handleAddGame}
                                onRemoveGame={handleRemoveGame}
                                onSaveSelections={handleSaveSelections}
                                onRefreshHltb={handleRefreshHltb}
                                setAddingGame={setAddingGame}
                                setIsEditing={setIsEditing}
                            />

                            <RandomizerSpecialGameCard
                                key={questType}
                                questType={questType}
                                pendingProposals={pendingProposals}
                                currentUserId={currentUserId}
                                currentUserEmail={currentUserEmail}
                                lockStatus={lockStatus}
                                pastIncompleteGames={pastIncompleteGames}
                                activeMemberCount={activeMemberCount}
                                onProposalUpdated={() => void loadPool(questType, true)}
                                onFetchPastGames={fetchPastIncompleteGames}
                                onInsertSpecialGame={handleInsertSpecialGame}
                                isInsertingSpecial={isInsertingSpecial}
                            />
                        </div>

                        {/* Right Column: Randomizer Tool Area */}
                        <RandomizerDisplayBox
                            winner={winner}
                            isRolling={isRolling}
                            cycleText={cycleText}
                            poolIsComplete={poolIsComplete}
                            hasUnsavedChanges={hasUnsavedChanges}
                            lockStatus={lockStatus}
                            isSaving={isSaving}
                            poolId={poolId}
                            isLeader={isLeader}
                            totalGames={totalGames}
                            requiredTotal={requiredTotal}
                            onClearBoard={handleClearBoard}
                            onRoll={handleRoll}
                            onTestRoll={handleTestRoll}
                        />
                    </div>
                )}
            </div>

            {/* Mobile/Tablet Quick-Roll Fixed Bar (UX01-1 A) */}
            {!isLoading && !isRolling && (
                <div className="fixed bottom-[68px] md:bottom-0 left-0 md:left-64 right-0 z-40 border-t border-theme bg-theme-card/95 px-4 py-2.5 backdrop-blur-xl shadow-[0_-8px_25px_rgba(0,0,0,0.65)] lg:hidden">
                    <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-xs font-black uppercase tracking-wider text-primary tabular-nums">
                                Pote: {totalGames}/{requiredTotal}
                            </p>
                            <p className="truncate text-xs font-medium text-zinc-300">
                                {lockStatus.locked
                                    ? "Sorteio bloqueado"
                                    : winner
                                      ? "Vencedor sorteado"
                                      : hasUnsavedChanges
                                        ? "Salve suas escolhas"
                                        : poolIsComplete
                                          ? "Pronto para sortear"
                                          : "Adicione mais jogos"}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                if (
                                    !lockStatus.locked &&
                                    !winner &&
                                    poolIsComplete &&
                                    !hasUnsavedChanges &&
                                    poolId
                                ) {
                                    void handleRoll(false);
                                } else {
                                    document
                                        .getElementById("randomizer-display-box")
                                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                                }
                            }}
                            className="no-theme flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-primary/60 bg-primary px-4 py-2.5 text-xs font-black uppercase tracking-wider text-primary-foreground shadow-[0_0_15px_var(--theme-glow)] transition-[filter,transform] hover:brightness-110 active:scale-95"
                        >
                            <Dices className="h-4 w-4" aria-hidden="true" />
                            <span>
                                {!lockStatus.locked &&
                                !winner &&
                                poolIsComplete &&
                                !hasUnsavedChanges &&
                                poolId
                                    ? "Girar Roleta"
                                    : "Ver Roleta"}
                            </span>
                        </button>
                    </div>
                </div>
            )}

            {/* Emergency Roll Confirmation Dialog (UX03) */}
            <Dialog open={isEmergencyDialogOpen} onOpenChange={setIsEmergencyDialogOpen}>
                <DialogContent className="overscroll-contain rounded-2xl border border-amber-500/40 bg-zinc-950 p-6 sm:max-w-md">
                    <DialogHeader className="space-y-2">
                        <DialogTitle className="flex items-center gap-2 text-lg font-black text-amber-300 uppercase">
                            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
                            Sorteio de Emergência
                        </DialogTitle>
                        <DialogDescription className="text-xs sm:text-sm text-zinc-300">
                            Você está prestes a sortear antecipadamente com{" "}
                            <strong className="text-white tabular-nums">
                                {totalGames}/{requiredTotal}
                            </strong>{" "}
                            indicações preenchidas.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="mt-2 space-y-3 rounded-xl border border-white/10 bg-zinc-900/70 p-4">
                        <div className="space-y-1.5">
                            <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-400 tabular-nums">
                                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                                Presentes ({presentMembers.length})
                            </p>
                            <p className="text-xs font-medium text-zinc-200">
                                {presentMembers.length > 0
                                    ? presentMembers.map((m) => m.name).join(", ")
                                    : "Nenhum membro com indicações salvas."}
                            </p>
                        </div>

                        <div className="border-t border-white/5 pt-3 space-y-1.5">
                            <p className="text-xs font-black uppercase tracking-wider text-amber-400 tabular-nums">
                                Ausentes ({absentMembers.length})
                            </p>
                            <p className="text-xs font-medium text-zinc-400">
                                {absentMembers.length > 0
                                    ? absentMembers.map((m) => m.name).join(", ")
                                    : "Todos os membros ativos indicaram jogos."}
                            </p>
                        </div>
                    </div>

                    <DialogFooter className="mt-5 flex flex-row justify-end gap-2.5">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setIsEmergencyDialogOpen(false)}
                            className="no-theme min-h-11 sm:min-h-10 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-bold text-zinc-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            onClick={() => void handleRoll(true, true)}
                            disabled={isRolling || isSaving}
                            className="no-theme min-h-11 sm:min-h-10 rounded-xl border border-amber-400/60 bg-amber-500 px-4 py-2 text-xs font-black uppercase tracking-wider text-black hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                        >
                            Confirmar Sorteio
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Themed Full-screen Roll Animation Overlay */}
            <RandomizerRollOverlay
                isRolling={isRolling}
                equippedTheme={equippedTheme}
                cycleText={cycleText}
                onCancel={isTestRolling ? handleCancelTestRoll : undefined}
            />
        </div>
    );
}
