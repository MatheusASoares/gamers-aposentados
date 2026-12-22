"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { decodeBuildSeed } from "@/lib/builds-lottery/share-seed";
import {
    AlertCircle,
    BookMarked,
    Dices,
    Flame,
    LockOpen,
    Share2,
    Sparkles,
    Swords,
    WandSparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoginModal } from "@/components/auth/login-modal";
import { RegisterModal } from "@/components/auth/register-modal";
import { cn } from "@/lib/utils";
import { GAME_CATALOG_LIST, getGameCatalog } from "@/data/builds-lottery/registry";
import {
    checkPoolViability,
    createDefaultFilters,
    getEligibleNodesBySlot,
    rerollSingleSlot,
    rollFullBuild,
} from "@/lib/builds-lottery/engine";
import { clearAllLocks, toggleSlotLock } from "@/lib/builds-lottery/smart-locks";
import { generateThematicCharacterName } from "@/lib/builds-lottery/name-generator";
import {
    clearSessionHistory,
    loadSessionHistory,
    pushSessionHistory,
} from "@/lib/builds-lottery/session-history";
import {
    verifyAndSyncGameCatalogAction,
    type CatalogOverrideDTO,
    type SharedBuildPreview,
} from "@/app/lib/builds-lottery-actions";
import type {
    BuildChallengeDTO,
    ChallengeMemberOption,
    GameLotteryCatalog,
    LotteryFilterState,
    LotteryLockMap,
    RolledSlotEntry,
    RollSnapshot,
    SavedBuildDTO,
    SessionHistoryItem,
    SupportedGameId,
} from "@/types/builds-lottery";
import { GameSelectorHeader } from "./GameSelectorHeader";
import { LotteryConduitBoard } from "./LotteryConduitBoard";
import { ChaosModifierSlot } from "./ChaosModifierSlot";
import { CharacterNameplate } from "./CharacterNameplate";
import { LotteryFiltersPanel } from "./LotteryFiltersPanel";
import { SessionHistoryDrawer } from "./SessionHistoryDrawer";
import { SaveToGrimoireModal } from "./SaveToGrimoireModal";
import { PersonalGrimoireTab } from "./PersonalGrimoireTab";
import { MemberChallengesTab } from "./MemberChallengesTab";
import { ShareBuildCardModal } from "./ShareBuildCardModal";

interface BuildsLotteryClientProps {
    initialOverrides?: Partial<Record<SupportedGameId, CatalogOverrideDTO>>;
    canForceRefresh?: boolean;
    initialGameId: SupportedGameId;
    isAuthenticated: boolean;
    activeGuildId: string | null;
    activeGuildName: string | null;
    initialSavedBuilds: SavedBuildDTO[];
    initialReceivedChallenges: BuildChallengeDTO[];
    initialSentChallenges: BuildChallengeDTO[];
    dbReady: boolean;
    challengeableMembers: ChallengeMemberOption[];
    sharedPreview: SharedBuildPreview | null;
}

const EMPTY_HISTORY: SessionHistoryItem[] = [];
let historyListeners: Array<() => void> = [];
let cachedHistoryRaw: string | null | undefined;
let cachedHistorySnapshot: SessionHistoryItem[] = EMPTY_HISTORY;

function subscribeHistory(listener: () => void) {
    historyListeners = [...historyListeners, listener];
    return () => {
        historyListeners = historyListeners.filter((l) => l !== listener);
    };
}

function notifyHistoryListeners() {
    cachedHistoryRaw = undefined;
    for (const listener of historyListeners) {
        listener();
    }
}

function getHistorySnapshot(): SessionHistoryItem[] {
    if (typeof window === "undefined") return EMPTY_HISTORY;
    try {
        const raw = window.localStorage.getItem("gp_builds_lottery_history_v1");
        if (raw === cachedHistoryRaw) return cachedHistorySnapshot;
        cachedHistoryRaw = raw;
        cachedHistorySnapshot = loadSessionHistory();
        return cachedHistorySnapshot;
    } catch {
        return EMPTY_HISTORY;
    }
}

function snapshotToSlotsRecord(snapshot: RollSnapshot): Record<string, RolledSlotEntry> {
    return Object.fromEntries(snapshot.slots.map((slot) => [slot.slotKey, slot]));
}

function restoredFilters(snapshot: RollSnapshot, catalog: GameLotteryCatalog) {
    const filters = createDefaultFilters();
    filters.offensiveOnly = snapshot.slots.every((slot) =>
        slot.slotRole !== "mainSkill" || catalog.nodesBySlot[slot.slotKey]?.some?.(
            (node) => node.id === slot.nodeId && node.isOffensiveBuildDefining,
        ),
    );
    return filters;
}

function buildInitialRoll(
    catalog: GameLotteryCatalog,
    snapshot?: RollSnapshot,
): {
    snapshot: RollSnapshot;
    slotsByKey: Record<string, RolledSlotEntry>;
} {
    const gameId = catalog.gameId;
    if (snapshot && snapshot.gameId === gameId) {
        return {
            snapshot,
            slotsByKey: snapshotToSlotsRecord(snapshot),
        };
    }

    const deterministicRng = () => 0.17;
    const res = rollFullBuild(catalog, {}, {}, createDefaultFilters(), {
        chaosEnabled: false,
        rng: deterministicRng,
    });
    if (res.ok) {
        return { snapshot: res.snapshot, slotsByKey: res.slotsByKey };
    }
    throw new Error(`Invalid initial catalog for ${gameId}`);
}

function subscribeSeed(listener: () => void) {
    window.addEventListener("hashchange", listener);
    return () => window.removeEventListener("hashchange", listener);
}

export function BuildsLotteryClient(props: BuildsLotteryClientProps) {
    const hash = useSyncExternalStore(subscribeSeed, () => window.location.hash, () => "");
    const seed = !props.sharedPreview && hash.startsWith("#seed=") ? hash.slice(6) : "";
    const snapshot = useMemo(() => seed ? decodeBuildSeed(seed) : null, [seed]);
    return (
        <>
            {seed && !snapshot && <p role="alert" className="text-sm text-amber-300">Link de build inválido. Exibindo a mesa inicial.</p>}
            <LotterySession
                key={seed}
                {...props}
                initialGameId={snapshot?.gameId ?? props.initialGameId}
                seedSnapshot={snapshot}
            />
        </>
    );
}

function LotterySession({
    seedSnapshot,
    initialOverrides = {},
    canForceRefresh = false,
    initialGameId,
    isAuthenticated,
    activeGuildId,
    activeGuildName,
    initialSavedBuilds,
    initialReceivedChallenges,
    initialSentChallenges,
    dbReady,
    challengeableMembers,
    sharedPreview,
}: BuildsLotteryClientProps & { seedSnapshot: RollSnapshot | null }) {
    const [overrides, setOverrides] = useState(initialOverrides);
    const [syncing, setSyncing] = useState(false);
    const [syncNotice, setSyncNotice] = useState<{ gameId: SupportedGameId; message: string } | null>(null);
    const [initialData] = useState(() => buildInitialRoll(
        initialOverrides[initialGameId]?.catalog ?? getGameCatalog(initialGameId),
        sharedPreview?.snapshot ?? seedSnapshot ?? undefined,
    ));

    const [activeGameId, setActiveGameId] = useState<SupportedGameId>(initialGameId);
    const [currentSnapshot, setCurrentSnapshot] = useState<RollSnapshot>(initialData.snapshot);
    const [slotsByKey, setSlotsByKey] = useState<Record<string, RolledSlotEntry>>(
        initialData.slotsByKey,
    );
    const [locks, setLocks] = useState<LotteryLockMap>({});
    const [filters, setFilters] = useState<LotteryFilterState>(() => restoredFilters(
        initialData.snapshot, initialOverrides[initialGameId]?.catalog ?? getGameCatalog(initialGameId),
    ));
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [chaosEnabled, setChaosEnabled] = useState(
        Boolean(initialData.snapshot.chaosModifier),
    );
    const [isSpinning, setIsSpinning] = useState(false);
    const [spinningSlots, setSpinningSlots] = useState<Record<string, string | undefined>>({});

    // Social & Persistence State
    const [savedBuilds, setSavedBuilds] = useState<SavedBuildDTO[]>(initialSavedBuilds);
    const [receivedChallenges, setReceivedChallenges] = useState<BuildChallengeDTO[]>(
        initialReceivedChallenges,
    );
    const [sentChallenges, setSentChallenges] = useState<BuildChallengeDTO[]>(
        initialSentChallenges,
    );

    // Modals State
    const [saveModalOpen, setSaveModalOpen] = useState(false);
    const [shareModalState, setShareModalState] = useState<{
        open: boolean;
        snapshot: RollSnapshot;
        shareCode: string | null;
    }>({
        open: false,
        snapshot: initialData.snapshot,
        shareCode: sharedPreview?.shareCode ?? null,
    });
    const [loginOpen, setLoginOpen] = useState(false);
    const [registerOpen, setRegisterOpen] = useState(false);
    const [loginNotice, setLoginNotice] = useState<string | null>(null);

    const spinTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    useEffect(() => () => {
        if (spinTimerRef.current !== null) clearInterval(spinTimerRef.current);
    }, []);

    const sessionHistory = useSyncExternalStore(
        subscribeHistory,
        getHistorySnapshot,
        () => EMPTY_HISTORY,
    );

    const activeCatalog = overrides[activeGameId]?.catalog ?? getGameCatalog(activeGameId);

    const verifyCatalog = async (force: boolean) => {
        if (!isAuthenticated) return setLoginOpen(true);
        if (syncing || isSpinning) return;
        setSyncing(true);
        setSyncNotice(null);
        try {
            const result = await verifyAndSyncGameCatalogAction(activeGameId, force);
            if (!result.success) {
                setSyncNotice({ gameId: activeGameId, message: result.error });
                return;
            }
            setOverrides((previous) => ({ ...previous, [activeGameId]: result.override }));
            setSyncNotice({
                gameId: activeGameId,
                message: result.cached ? "Verificado recentemente. Catálogo reutilizado." : "Verificação concluída.",
            });
            if (JSON.stringify(activeCatalog) !== JSON.stringify(result.override.catalog)) {
                setLocks(clearAllLocks());
                setFilters(createDefaultFilters());
            }
        } catch {
            setSyncNotice({ gameId: activeGameId, message: "Falha na verificação. O catálogo anterior continua disponível." });
        } finally {
            setSyncing(false);
        }
    };

    const viability = useMemo(
        () => checkPoolViability(activeCatalog, slotsByKey, locks, filters),
        [activeCatalog, slotsByKey, locks, filters],
    );

    const allLocks = useMemo<LotteryLockMap>(() => Object.fromEntries(
        currentSnapshot.slots.map((slot) => [slot.slotKey, { locked: true }]),
    ), [currentSnapshot]);
    const historical = useMemo(() =>
        currentSnapshot.systemModel !== activeCatalog.systemModel ||
        currentSnapshot.patchVersion !== activeCatalog.patchMeta.patchVersion ||
        currentSnapshot.slots.length !== activeCatalog.slots.length ||
        activeCatalog.slots.some((slot) => !Object.hasOwn(slotsByKey, slot.slotKey)) ||
        !checkPoolViability(activeCatalog, slotsByKey, allLocks, {
            ...createDefaultFilters(), offensiveOnly: false,
        }).isViable,
    [activeCatalog, currentSnapshot, slotsByKey, allLocks]);
    const violatesFilters = useMemo(() => !historical &&
        !checkPoolViability(activeCatalog, slotsByKey, allLocks, filters).isViable,
    [historical, activeCatalog, slotsByKey, allLocks, filters]);
    const lockedIds = new Set(currentSnapshot.slots
        .filter((slot) => locks[slot.slotKey]?.locked)
        .map((slot) => slot.nodeId));

    const pendingChallengesCount = receivedChallenges.filter(
        (c) => c.status === "PENDING",
    ).length;

    const handleSelectGame = (nextGameId: SupportedGameId) => {
        if (nextGameId === activeGameId || isSpinning) return;
        const nextCatalog = overrides[nextGameId]?.catalog ?? getGameCatalog(nextGameId);
        const nextFilters = createDefaultFilters();
        const res = rollFullBuild(nextCatalog, {}, {}, nextFilters, {
            chaosEnabled,
        });

        setActiveGameId(nextGameId);
        setLocks(clearAllLocks());
        setFilters(nextFilters);

        if (res.ok) {
            setCurrentSnapshot(res.snapshot);
            setSlotsByKey(res.slotsByKey);
        }
    };

    const commitRollResult = (snapshot: RollSnapshot, nextSlotsByKey: Record<string, RolledSlotEntry>) => {
        setCurrentSnapshot(snapshot);
        setSlotsByKey(nextSlotsByKey);
        pushSessionHistory(snapshot);
        notifyHistoryListeners();
    };

    const handleRollAll = () => {
        if (!viability.isViable || isSpinning) return;

        const res = rollFullBuild(activeCatalog, slotsByKey, locks, filters, {
            lastFingerprint: currentSnapshot.fingerprint,
            chaosEnabled,
        });

        if (!res.ok) return;

        const prefersReducedMotion =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        if (prefersReducedMotion) {
            commitRollResult(res.snapshot, res.slotsByKey);
            return;
        }

        if (spinTimerRef.current) {
            clearInterval(spinTimerRef.current);
        }

        setIsSpinning(true);
        const eligible = getEligibleNodesBySlot(activeCatalog, slotsByKey, locks, filters);
        const startTime = Date.now();
        const unlockedSlots = activeCatalog.slots.filter((s) => !locks[s.slotKey]?.locked);

        if (unlockedSlots.length === 0) {
            setIsSpinning(false);
            commitRollResult(res.snapshot, res.slotsByKey);
            return;
        }

        spinTimerRef.current = setInterval(() => {
            const elapsed = Date.now() - startTime;
            const nextDisplay: Record<string, string | undefined> = {};
            let allDone = true;

            unlockedSlots.forEach((slotDef, idx) => {
                const stopAt = 280 + idx * 140;
                if (elapsed < stopAt) {
                    allDone = false;
                    const pool = eligible[slotDef.slotKey] ?? [];
                    const randomNode = pool[Math.floor(Math.random() * pool.length)];
                    nextDisplay[slotDef.slotKey] = randomNode?.name;
                } else {
                    nextDisplay[slotDef.slotKey] = res.slotsByKey[slotDef.slotKey].nodeName;
                }
            });

            setSpinningSlots(nextDisplay);

            if (allDone) {
                if (spinTimerRef.current) clearInterval(spinTimerRef.current);
                spinTimerRef.current = null;
                setSpinningSlots({});
                setIsSpinning(false);
                commitRollResult(res.snapshot, res.slotsByKey);
            }
        }, 55);
    };

    const handleRerollSlot = (slotKey: string) => {
        if (isSpinning) return;
        const res = rerollSingleSlot(
            activeCatalog,
            slotKey,
            slotsByKey,
            locks,
            filters,
            {
                chaosModifier: chaosEnabled ? currentSnapshot.chaosModifier : null,
                characterName: currentSnapshot.characterName,
            },
        );
        if (res.ok) {
            commitRollResult(res.snapshot, res.slotsByKey);
        } else {
            window.alert(res.reason);
        }
    };

    const handleToggleLock = (slotKey: string) => {
        const next = toggleSlotLock(activeCatalog, slotKey, slotsByKey, locks);
        if (currentSnapshot.slots.some((slot) => next[slot.slotKey]?.locked && filters.excludedNodeIds.includes(slot.nodeId))) {
            window.alert("Inclua a opção nos filtros antes de travá-la.");
            return;
        }
        setLocks(next);
    };

    const handleRerollName = () => {
        const nextName = generateThematicCharacterName(
            activeCatalog,
            currentSnapshot.slots,
        );
        setCurrentSnapshot((prev) => ({
            ...prev,
            characterName: nextName,
        }));
    };

    const handleToggleChaos = () => {
        const nextEnabled = !chaosEnabled;
        setChaosEnabled(nextEnabled);
        if (!nextEnabled) {
            setCurrentSnapshot((prev) => ({ ...prev, chaosModifier: null }));
        } else {
            const pool = activeCatalog.chaosModifiers;
            const picked = pool[Math.floor(Math.random() * pool.length)] ?? null;
            setCurrentSnapshot((prev) => ({ ...prev, chaosModifier: picked }));
        }
    };

    const handleRestoreFromHistory = (snapshot: RollSnapshot) => {
        if (isSpinning || syncing) return;
        setFilters(restoredFilters(snapshot, overrides[snapshot.gameId]?.catalog ?? getGameCatalog(snapshot.gameId)));
        setActiveGameId(snapshot.gameId);
        setCurrentSnapshot(snapshot);
        setSlotsByKey(snapshotToSlotsRecord(snapshot));
        setLocks(clearAllLocks());
        setChaosEnabled(Boolean(snapshot.chaosModifier));
    };

    const handleOpenSaveModal = () => {
        if (!isAuthenticated) {
            setLoginOpen(true);
            return;
        }
        setSaveModalOpen(true);
    };

    const handleClearConflicts = () => {
        setLocks(clearAllLocks());
        setFilters(createDefaultFilters());
    };

    const lockedCount = Object.values(locks).filter((l) => l?.locked).length;

    return (
        <div className="space-y-6 pb-20 md:pb-8">
            {/* Page Hero Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                        <WandSparkles className="h-6 w-6 text-theme-primary" />
                        <h1 className="font-heading text-2xl sm:text-3xl font-black tracking-tight text-white">
                            Builds Lottery
                        </h1>
                        <Badge className="border border-theme-primary/50 bg-theme-primary/20 px-2.5 py-0.5 text-xs font-bold text-white">
                            Anti-Meta ARPG
                        </Badge>
                    </div>
                    <p className="text-sm text-zinc-300">
                        Sorteie sementes coerentes e jogáveis para inspirar sua próxima jornada nos Action RPGs.
                    </p>
                </div>
            </div>

            {/* Shared Preview Banner (?share=CODE) */}
            {sharedPreview && (
                <div className="rounded-2xl border border-cyan-500/45 bg-cyan-950/30 p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-0.5 [overflow-wrap:anywhere]">
                        <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                            Semente Compartilhada ({sharedPreview.shareCode}) • Por {sharedPreview.authorName}
                        </span>
                        <p className="text-sm font-bold text-white">{sharedPreview.title}</p>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleRestoreFromHistory(sharedPreview.snapshot)}
                        disabled={isSpinning || syncing}
                        className="min-h-[44px] shrink-0 border-cyan-400/50 px-3.5 py-2 text-xs font-bold text-cyan-200"
                    >
                        Carregar na Roleta
                    </Button>
                </div>
            )}

            {/* Main Ecosystem Tabs */}
            <Tabs defaultValue="lottery" className="space-y-6">
                <TabsList className="grid w-full grid-cols-3 h-auto rounded-2xl border border-white/10 bg-zinc-950/80 p-1.5">
                    <TabsTrigger
                        value="lottery"
                        className="h-auto min-h-[44px] min-w-0 whitespace-normal px-1 rounded-xl text-xs sm:text-sm font-bold data-[state=active]:bg-theme-primary data-[state=active]:text-white"
                    >
                        <Dices className="hidden sm:block sm:mr-2 h-4 w-4" />
                        <span>Roleta</span>
                    </TabsTrigger>
                    <TabsTrigger
                        value="grimoire"
                        className="h-auto min-h-[44px] min-w-0 whitespace-normal px-1 rounded-xl text-xs sm:text-sm font-bold data-[state=active]:bg-theme-primary data-[state=active]:text-white"
                    >
                        <BookMarked className="hidden sm:block sm:mr-2 h-4 w-4" />
                        <span>Grimório ({savedBuilds.length})</span>
                    </TabsTrigger>
                    <TabsTrigger
                        value="challenges"
                        className="h-auto min-h-[44px] min-w-0 whitespace-normal px-1 rounded-xl text-xs sm:text-sm font-bold data-[state=active]:bg-theme-primary data-[state=active]:text-white"
                    >
                        <Swords className="hidden sm:block sm:mr-2 h-4 w-4" />
                        <span>
                            Contratos
                            {pendingChallengesCount > 0 ? ` (${pendingChallengesCount})` : ""}
                        </span>
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="lottery" className="space-y-6 mt-0">
                    <GameSelectorHeader
                        catalogs={GAME_CATALOG_LIST.map((game) => overrides[game.gameId]?.catalog ?? game)}
                        override={overrides[activeGameId]}
                        canForceRefresh={canForceRefresh}
                        syncing={syncing}
                        notice={syncNotice?.gameId === activeGameId ? syncNotice.message : undefined}
                        onVerify={verifyCatalog}
                        activeCatalog={activeCatalog}
                        onSelectGame={handleSelectGame}
                        disabled={isSpinning || syncing}
                    />

                    {/* Main Desktop Split: Lottery Forge + Session History Sidebar */}
                    <fieldset disabled={syncing || isSpinning} className="min-w-0 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                        <div className="xl:col-span-8 space-y-4">
                            {/* Desktop/Mobile Primary Control Bar */}
                            <div className="glass-card rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={chaosEnabled}
                                        onClick={handleToggleChaos}
                                        disabled={historical}
                                        className={cn(
                                            "flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all min-h-[44px]",
                                            chaosEnabled
                                                ? "border-rose-500/70 bg-rose-500/20 text-rose-200 shadow-[0_0_16px_rgba(225,29,72,0.25)]"
                                                : "border-white/15 bg-zinc-900/80 text-zinc-300 hover:border-white/30",
                                        )}
                                    >
                                        <Flame
                                            className={cn(
                                                "h-4 w-4",
                                                chaosEnabled ? "text-rose-400" : "text-zinc-400",
                                            )}
                                        />
                                        <span>Modo Caos</span>
                                    </button>

                                    {lockedCount > 0 && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setLocks(clearAllLocks())}
                                            className="min-h-[44px] gap-2 border-white/15 bg-zinc-900/80 px-3.5 py-2 text-xs font-bold text-zinc-200"
                                        >
                                            <LockOpen className="h-4 w-4" />
                                            <span>Destravar ({lockedCount})</span>
                                        </Button>
                                    )}

                                    <span className="text-xs font-bold text-zinc-400 px-1">
                                        {viability.totalCombinations} combinações válidas
                                    </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-2.5">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={handleOpenSaveModal}
                                        disabled={!viability.isViable || violatesFilters}
                                        className="h-auto whitespace-normal min-h-[44px] flex-1 sm:flex-none gap-2 border-white/15 bg-zinc-900/90 px-3.5 py-2 text-xs font-bold text-white hover:border-theme-primary/60"
                                    >
                                        <BookMarked className="h-4 w-4 text-theme-primary" />
                                        <span>Salvar no Meu Grimório</span>
                                    </Button>

                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                            setShareModalState({
                                                open: true,
                                                snapshot: currentSnapshot,
                                                shareCode: null,
                                            })
                                        }
                                        className="h-auto whitespace-normal min-h-[44px] flex-1 sm:flex-none gap-2 border-cyan-500/40 bg-cyan-950/30 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:border-cyan-400"
                                    >
                                        <Share2 className="h-4 w-4" />
                                        <span>Desafiar / Card</span>
                                    </Button>

                                    <Button
                                        type="button"
                                        disabled={!viability.isViable || isSpinning}
                                        onClick={handleRollAll}
                                        className="min-h-[44px] w-full sm:w-auto gap-2 bg-theme-primary px-5 py-2 text-sm font-black uppercase tracking-wide text-white shadow-[0_0_25px_var(--theme-glow)] hover:opacity-90 disabled:opacity-40"
                                    >
                                        <Sparkles className="h-4.5 w-4.5" />
                                        <span>{isSpinning ? "Sorteando..." : "Sortear Build"}</span>
                                    </Button>
                                </div>
                            </div>

                            {/* Unviable Pool Alert */}
                            {!viability.isViable && (
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-red-500/50 bg-red-950/40 p-4 text-red-200">
                                    <div className="flex items-start gap-2.5">
                                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                                        <div className="space-y-0.5">
                                            <p className="text-sm font-bold text-white">
                                                Combinação impossível nos filtros/travas atuais
                                            </p>
                                            <p className="text-xs font-medium text-red-200">
                                                {viability.reason}
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        type="button"
                                        onClick={handleClearConflicts}
                                        className="min-h-[44px] shrink-0 bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500"
                                    >
                                        Limpar Conflitos
                                    </Button>
                                </div>
                            )}

                            {historical && (
                                <p role="status" className="text-sm text-amber-200">
                                    Build histórica • {currentSnapshot.patchVersion}. Sorteie outra build para usar o catálogo atual.
                                </p>
                            )}
                            {violatesFilters && viability.isViable && (
                                <p role="status" className="text-sm text-amber-200">
                                    A build exibida está fora dos filtros. Sorteie novamente ou restaure os filtros.
                                </p>
                            )}
                            <LotteryFiltersPanel
                                lockedIds={lockedIds}
                                catalog={activeCatalog}
                                filters={filters}
                                isOpen={filtersOpen}
                                onToggleOpen={() => setFiltersOpen((o) => !o)}
                                onChangeFilters={setFilters}
                                onResetFilters={() => setFilters(createDefaultFilters())}
                            />

                            <LotteryConduitBoard
                                snapshotSlots={currentSnapshot.slots}
                                historical={historical}
                                catalog={activeCatalog}
                                slotsByKey={slotsByKey}
                                locks={locks}
                                spinningSlots={spinningSlots}
                                isAnySpinning={isSpinning}
                                canReroll={viability.isViable && !violatesFilters && !historical}
                                onToggleLock={handleToggleLock}
                                onRerollSlot={handleRerollSlot}
                            />

                            {chaosEnabled && currentSnapshot.chaosModifier && (
                                <ChaosModifierSlot modifier={currentSnapshot.chaosModifier} />
                            )}

                            <fieldset disabled={historical} className="min-w-0">
                            <CharacterNameplate
                                characterName={currentSnapshot.characterName}
                                onRerollName={handleRerollName}
                            />
                            </fieldset>
                        </div>

                        <div className="xl:col-span-4">
                            <SessionHistoryDrawer
                                items={sessionHistory}
                                activeFingerprint={currentSnapshot.fingerprint}
                                onRestore={handleRestoreFromHistory}
                                onClear={() => {
                                    clearSessionHistory();
                                    notifyHistoryListeners();
                                }}
                            />
                        </div>
                    </fieldset>
                </TabsContent>

                <TabsContent value="grimoire" className="mt-0">
                    <PersonalGrimoireTab
                        builds={savedBuilds}
                        isAuthenticated={isAuthenticated}
                        dbReady={dbReady}
                        onRequestLogin={() => setLoginOpen(true)}
                        onUpdateBuild={(updated) =>
                            setSavedBuilds((prev) =>
                                prev.map((b) => (b.id === updated.id ? updated : b)),
                            )
                        }
                        onRemoveBuild={(id) =>
                            setSavedBuilds((prev) => prev.filter((b) => b.id !== id))
                        }
                        onOpenShare={(snapshot, shareCode) =>
                            setShareModalState({ open: true, snapshot, shareCode })
                        }
                    />
                </TabsContent>

                <TabsContent value="challenges" className="mt-0">
                    <MemberChallengesTab
                        received={receivedChallenges}
                        sent={sentChallenges}
                        isAuthenticated={isAuthenticated}
                        dbReady={dbReady}
                        onRequestLogin={() => setLoginOpen(true)}
                        onChallengeUpdated={(updated, build) => {
                            if (build) setSavedBuilds((prev) => [build, ...prev.filter((b) => b.id !== build.id)]);
                            setReceivedChallenges((prev) =>
                                prev.map((c) => (c.id === updated.id ? updated : c)),
                            );
                            setSentChallenges((prev) =>
                                prev.map((c) => (c.id === updated.id ? updated : c)),
                            );
                        }}
                    />
                </TabsContent>
            </Tabs>

            {/* Modals */}
            {saveModalOpen && (
                <SaveToGrimoireModal
                    key={currentSnapshot.fingerprint}
                    open={saveModalOpen}
                    onOpenChange={setSaveModalOpen}
                    snapshot={currentSnapshot}
                    onSaved={(created) => setSavedBuilds((prev) => [created, ...prev])}
                />
            )}

            {shareModalState.open && (
                <ShareBuildCardModal
                    key={shareModalState.snapshot.fingerprint}
                    open={shareModalState.open}
                    onOpenChange={(open) =>
                        setShareModalState((prev) => ({ ...prev, open }))
                    }
                    snapshot={shareModalState.snapshot}
                    shareCode={shareModalState.shareCode}
                    guildId={activeGuildId}
                    guildName={activeGuildName}
                    isAuthenticated={isAuthenticated}
                    members={challengeableMembers}
                    onRequestLogin={() => setLoginOpen(true)}
                    onChallengeCreated={(created) =>
                        setSentChallenges((prev) => [created, ...prev])
                    }
                />
            )}

            <LoginModal
                open={loginOpen}
                onOpenChange={(nextOpen) => {
                    setLoginOpen(nextOpen);
                    if (!nextOpen) {
                        setLoginNotice(null);
                    }
                }}
                onSwitchToRegister={() => {
                    setLoginOpen(false);
                    setLoginNotice(null);
                    setRegisterOpen(true);
                }}
                notice={loginNotice}
            />
            <RegisterModal
                open={registerOpen}
                onOpenChange={setRegisterOpen}
                onSwitchToLogin={() => {
                    setRegisterOpen(false);
                    setLoginNotice(null);
                    setLoginOpen(true);
                }}
                onRegistrationSuccess={(message) => {
                    setRegisterOpen(false);
                    setLoginNotice(message);
                    setLoginOpen(true);
                }}
            />
        </div>
    );
}
