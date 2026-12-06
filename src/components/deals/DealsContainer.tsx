// src/components/deals/DealsContainer.tsx

"use client";

import React, { useState, useEffect, useCallback, useTransition } from "react";
import {
    DealComparisonResult,
    FeaturedDealItem,
    SearchGameItem,
    CurrencyRate,
    DealFilterType,
    StoreFilterType,
    RegionAdvantageFilterType,
    PriceCapFilterType,
    TrackedDealItem,
    OwnedDealItem,
} from "@/types/deals";
import { DealsSearch } from "./DealsSearch";
import { TopDealsCarousel } from "./TopDealsCarousel";
import { DealComparisonCard } from "./DealComparisonCard";
import { ComparisonSkeleton, FeaturedDealsSkeleton } from "./DealsSkeleton";
import { SteamSaleCountdownCard } from "./SteamSaleCountdownCard";
import { Sparkles, AlertCircle, Zap, RefreshCw, Check, Lock, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

const QUICK_SUGGESTIONS = [
    { title: "ELDEN RING", steamAppId: 1245620 },
    { title: "Baldur's Gate 3", steamAppId: 1086940 },
    { title: "Cyberpunk 2077", steamAppId: 1091500 },
    { title: "Hades II", steamAppId: 1145350 },
    { title: "Monster Hunter: World", steamAppId: 582010 },
];

const LOCAL_STORAGE_TRACKED_KEY = "ga_tracked_deals";
const LOCAL_STORAGE_OWNED_KEY = "ga_owned_deals";

export function DealsContainer() {
    const router = useRouter();
    const { data: session, status } = useSession();
    const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
    const [serverAuth, setServerAuth] = useState<boolean | null>(null);
    const isAuthenticated = status === "authenticated" || serverAuth === true;

    const [comparison, setComparison] = useState<DealComparisonResult | null>(null);
    const [featuredDeals, setFeaturedDeals] = useState<FeaturedDealItem[]>([]);
    const [trackedDeals, setTrackedDeals] = useState<TrackedDealItem[]>([]);
    const [ownedDeals, setOwnedDeals] = useState<OwnedDealItem[]>([]);
    const [currencyRate, setCurrencyRate] = useState<CurrencyRate | null>(null);
    const [activeFilter, setActiveFilter] = useState<DealFilterType>("historical_low");
    const [storeFilter, setStoreFilter] = useState<StoreFilterType>("all");
    const [regionFilter, setRegionFilter] = useState<RegionAdvantageFilterType>("all");
    const [priceCap, setPriceCap] = useState<PriceCapFilterType>("all");
    const [familySharingOnly, setFamilySharingOnly] = useState(false);

    const [isSearching, setIsSearching] = useState(false);
    const [isLoadingFeatured, setIsLoadingFeatured] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [cooldown, setCooldown] = useState(0);
    const [justUpdated, setJustUpdated] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [, startTransition] = useTransition();

    // 1. Fetch live price status for tracked games
    const syncTrackedDeals = useCallback(async (currentTracked: TrackedDealItem[]) => {
        if (!currentTracked || currentTracked.length === 0) return;
        try {
            const res = await fetch("/api/deals/tracked", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ items: currentTracked }),
            });
            if (res.ok) {
                const data = await res.json();
                if (data.items) {
                    setTrackedDeals(data.items);
                    localStorage.setItem(LOCAL_STORAGE_TRACKED_KEY, JSON.stringify(data.items));
                    if (data.currencyRate) {
                        setCurrencyRate(data.currencyRate);
                    }
                }
            }
        } catch (err) {
            console.error("Failed to sync tracked deals:", err);
        }
    }, []);

    // 2. Load tracked deals from DB favorites on initial mount (with resilient localStorage sync)
    useEffect(() => {
        let isMounted = true;

        // Read local storage FIRST before fetching or overwriting!
        let localItems: TrackedDealItem[] = [];
        try {
            const raw = localStorage.getItem(LOCAL_STORAGE_TRACKED_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    localItems = parsed;
                }
            }
        } catch (e) {
            console.error("Error reading tracked deals from storage:", e);
        }

        if (localItems.length > 0) {
            setTrackedDeals(localItems);
        }

        fetch("/api/deals/favorites")
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (!isMounted) return;
                if (data && data.isAuthenticated) {
                    setServerAuth(true);
                    const dbItems: TrackedDealItem[] = Array.isArray(data.items) ? data.items : [];
                    const dbIds = new Set(dbItems.map((i) => String(i.steamAppId || i.id)));

                    const missingInDb = localItems.filter(
                        (loc) => !dbIds.has(String(loc.steamAppId || loc.id)),
                    );

                    if (missingInDb.length > 0) {
                        const merged = [...dbItems, ...missingInDb];
                        setTrackedDeals(merged);
                        localStorage.setItem(LOCAL_STORAGE_TRACKED_KEY, JSON.stringify(merged));
                        fetch("/api/deals/favorites", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ syncItems: missingInDb }),
                        }).catch((e) => console.error(e));
                    } else {
                        setTrackedDeals(dbItems);
                        localStorage.setItem(LOCAL_STORAGE_TRACKED_KEY, JSON.stringify(dbItems));
                    }
                } else {
                    if (data) setServerAuth(false);
                    if (localItems.length > 0) {
                        setTrackedDeals(localItems);
                    }
                }
            })
            .catch((err) => {
                console.error("Failed to load tracked deals:", err);
                if (localItems.length > 0) {
                    setTrackedDeals(localItems);
                }
            });

        return () => {
            isMounted = false;
        };
    }, []);

    // 2.1 Load owned deals from DB on initial mount (with resilient localStorage sync)
    useEffect(() => {
        let isMounted = true;

        let localOwned: OwnedDealItem[] = [];
        try {
            const raw = localStorage.getItem(LOCAL_STORAGE_OWNED_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    localOwned = parsed;
                }
            }
        } catch (e) {
            console.error("Error reading owned deals from storage:", e);
        }

        if (localOwned.length > 0) {
            setOwnedDeals(localOwned);
        }

        fetch("/api/deals/owned")
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (!isMounted) return;
                if (data && data.isAuthenticated) {
                    setServerAuth(true);
                    const dbOwned: OwnedDealItem[] = Array.isArray(data.items) ? data.items : [];
                    const dbIds = new Set(dbOwned.map((o) => String(o.steamAppId || o.id)));

                    const missingInDb = localOwned.filter(
                        (loc) => !dbIds.has(String(loc.steamAppId || loc.id)),
                    );

                    if (missingInDb.length > 0) {
                        const merged = [...dbOwned, ...missingInDb];
                        setOwnedDeals(merged);
                        localStorage.setItem(LOCAL_STORAGE_OWNED_KEY, JSON.stringify(merged));
                        fetch("/api/deals/owned", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ syncItems: missingInDb }),
                        }).catch((e) => console.error(e));
                    } else {
                        setOwnedDeals(dbOwned);
                        localStorage.setItem(LOCAL_STORAGE_OWNED_KEY, JSON.stringify(dbOwned));
                    }
                } else {
                    if (data) setServerAuth(false);
                    if (localOwned.length > 0) {
                        setOwnedDeals(localOwned);
                    }
                }
            })
            .catch((err) => {
                console.error("Failed to load owned deals:", err);
                if (localOwned.length > 0) {
                    setOwnedDeals(localOwned);
                }
            });

        return () => {
            isMounted = false;
        };
    }, []);

    // Cooldown countdown timer (single interval per active cooldown cycle)
    const isCooldownActive = cooldown > 0;
    useEffect(() => {
        if (!isCooldownActive) return;
        const timer = setInterval(() => {
            setCooldown((prev) => Math.max(0, prev - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [isCooldownActive]);

    // Fetch featured deals with filter, store, region, priceCap & familySharing support
    const loadFeaturedDeals = useCallback(
        async (
            filter: DealFilterType = "historical_low",
            store: StoreFilterType = "all",
            region: RegionAdvantageFilterType = "all",
            priceLimit: PriceCapFilterType = "all",
            familyOnly = false,
            forceRefresh = false,
        ) => {
            if (filter === "monitored") {
                // For monitored tab, reload from DB favorites
                try {
                    const favRes = await fetch("/api/deals/favorites");
                    if (favRes.ok) {
                        const favData = await favRes.json();
                        if (favData.isAuthenticated && Array.isArray(favData.items)) {
                            setTrackedDeals(favData.items);
                            localStorage.setItem(LOCAL_STORAGE_TRACKED_KEY, JSON.stringify(favData.items));
                            setIsLoadingFeatured(false);
                            return;
                        }
                    }
                    const raw = localStorage.getItem(LOCAL_STORAGE_TRACKED_KEY);
                    const parsed: TrackedDealItem[] = raw ? JSON.parse(raw) : [];
                    await syncTrackedDeals(parsed);
                } catch (e) {
                    console.error(e);
                }
                setIsLoadingFeatured(false);
                return;
            }

            if (!forceRefresh) {
                setIsLoadingFeatured(true);
            }
            try {
                const res = await fetch(
                    `/api/deals/featured?filter=${filter}&store=${store}&region=${region}&priceCap=${priceLimit}&familySharing=${familyOnly}${forceRefresh ? "&refresh=true" : ""}`,
                    forceRefresh ? { cache: "no-store" } : undefined,
                );
                if (res.ok) {
                    const data = await res.json();
                    startTransition(() => {
                        setFeaturedDeals(data.deals || []);
                        if (data.currencyRate) {
                            setCurrencyRate(data.currencyRate);
                        }
                    });
                }
            } catch (err) {
                console.error("Error loading featured deals:", err);
            } finally {
                setIsLoadingFeatured(false);
            }
        },
        [syncTrackedDeals],
    );

    useEffect(() => {
        loadFeaturedDeals(activeFilter, storeFilter, regionFilter, priceCap, familySharingOnly);
    }, [loadFeaturedDeals, activeFilter, storeFilter, regionFilter, priceCap, familySharingOnly]);

    const handleFilterChange = (newFilter: DealFilterType) => {
        setActiveFilter(newFilter);
    };

    const handleStoreFilterChange = (newStore: StoreFilterType) => {
        setStoreFilter(newStore);
    };

    const handleRegionFilterChange = (newRegion: RegionAdvantageFilterType) => {
        setRegionFilter(newRegion);
    };

    // Toggle track / favorite game with PostgreSQL persistence
    const handleToggleTrack = async (game: {
        id: string;
        title: string;
        steamAppId?: number | null;
        slug?: string;
        coverImage?: string | null;
    }) => {
        if (!isAuthenticated) {
            setIsLoginModalOpen(true);
            return;
        }

        const dealId = String(game.steamAppId || game.id);
        const matchesGame = (p: TrackedDealItem) =>
            p.id === game.id ||
            p.id === dealId ||
            Boolean(game.steamAppId && p.steamAppId === game.steamAppId);

        const existingItem = trackedDeals.find(matchesGame) ?? null;
        const exists = existingItem !== null;
        const newItem: TrackedDealItem | null = exists
            ? null
            : {
                  id: dealId,
                  title: game.title,
                  slug: game.slug || game.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                  steamAppId: game.steamAppId || null,
                  coverImage: game.coverImage || null,
                  addedAt: new Date().toISOString(),
              };

        let nextSnapshot: TrackedDealItem[] = [];
        setTrackedDeals((prev) => {
            const next = exists
                ? prev.filter((p) => !matchesGame(p))
                : prev.some(matchesGame)
                  ? prev
                  : [newItem!, ...prev];
            nextSnapshot = next;
            try {
                localStorage.setItem(LOCAL_STORAGE_TRACKED_KEY, JSON.stringify(next));
            } catch (err) {
                console.error("Failed to save tracked deals to localStorage:", err);
            }
            return next;
        });

        const rollbackTrackedDeal = () => {
            setTrackedDeals((prev) => {
                const reverted = exists
                    ? existingItem && !prev.some(matchesGame)
                        ? [existingItem, ...prev]
                        : prev
                    : prev.filter((p) => !matchesGame(p));
                try {
                    localStorage.setItem(LOCAL_STORAGE_TRACKED_KEY, JSON.stringify(reverted));
                } catch {}
                return reverted;
            });
        };

        // Sync with PostgreSQL
        try {
            const res = await fetch("/api/deals/favorites", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    dealId,
                    title: game.title,
                    steamAppId: game.steamAppId,
                    slug: game.slug,
                    coverImage: game.coverImage,
                }),
            });

            if (res.ok) {
                const data = await res.json();
                // If it was added, refresh prices for the updated list
                if (data.isTracked && !exists) {
                    syncTrackedDeals(nextSnapshot);
                }
            } else {
                rollbackTrackedDeal();
                if (res.status === 401) {
                    setIsLoginModalOpen(true);
                } else {
                    setErrorMessage("Não foi possível salvar seu favorito na nuvem.");
                }
            }
        } catch (err) {
            console.error("Failed to sync favorite with database:", err);
            rollbackTrackedDeal();
            setErrorMessage("Erro de rede ao salvar favorito.");
        }
    };

    const isTracked = (idOrAppId: string | number) => {
        return trackedDeals.some(
            (p) => p.id === String(idOrAppId) || (p.steamAppId && p.steamAppId === Number(idOrAppId)),
        );
    };

    const isOwned = (idOrAppIdOrTitle: string | number) => {
        const strVal = String(idOrAppIdOrTitle).trim();
        const lowerVal = strVal.toLowerCase();
        const numAppId = typeof idOrAppIdOrTitle === "number" ? idOrAppIdOrTitle : Number(idOrAppIdOrTitle);
        return ownedDeals.some(
            (o) =>
                o.id === strVal ||
                (!isNaN(numAppId) && numAppId > 0 && o.steamAppId === numAppId) ||
                o.title.toLowerCase().trim() === lowerVal ||
                (Boolean(o.slug) && o.slug?.toLowerCase().trim() === lowerVal),
        );
    };

    const handleToggleOwned = async (game: {
        id: string;
        title: string;
        steamAppId?: number | null;
        slug?: string;
        coverImage?: string | null;
    }) => {
        if (!isAuthenticated) {
            setIsLoginModalOpen(true);
            return;
        }

        const dealId = String(game.steamAppId || game.id);
        const normTitle = game.title.toLowerCase().trim();
        const exists = isOwned(game.steamAppId || game.id) || isOwned(game.title);

        let updated: OwnedDealItem[];
        if (exists) {
            updated = ownedDeals.filter(
                (o) =>
                    o.id !== game.id &&
                    o.id !== dealId &&
                    (!game.steamAppId || o.steamAppId !== game.steamAppId) &&
                    o.title.toLowerCase().trim() !== normTitle,
            );
        } else {
            const newItem: OwnedDealItem = {
                id: dealId,
                title: game.title,
                slug: game.slug || game.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                steamAppId: game.steamAppId || null,
                coverImage: game.coverImage || null,
                addedAt: new Date().toISOString(),
            };
            updated = [newItem, ...ownedDeals];
        }

        setOwnedDeals(updated);
        try {
            localStorage.setItem(LOCAL_STORAGE_OWNED_KEY, JSON.stringify(updated));
        } catch (e) {
            console.error("Failed to save owned deals to localStorage:", e);
        }

        try {
            const res = await fetch("/api/deals/owned", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    dealId,
                    title: game.title,
                    steamAppId: game.steamAppId,
                    slug: game.slug,
                    coverImage: game.coverImage,
                }),
            });
            if (!res.ok) {
                setOwnedDeals(ownedDeals);
                try {
                    localStorage.setItem(LOCAL_STORAGE_OWNED_KEY, JSON.stringify(ownedDeals));
                } catch {}
                if (res.status === 401) {
                    setIsLoginModalOpen(true);
                } else {
                    setErrorMessage("Não foi possível salvar na sua biblioteca.");
                }
            }
        } catch (err) {
            console.error("Failed to sync owned status with database:", err);
            setOwnedDeals(ownedDeals);
            try {
                localStorage.setItem(LOCAL_STORAGE_OWNED_KEY, JSON.stringify(ownedDeals));
            } catch {}
            setErrorMessage("Erro de rede ao atualizar biblioteca.");
        }
    };

    // Manual Refresh button handler
    const handleManualRefresh = async () => {
        if (isRefreshing || cooldown > 0) return;
        setIsRefreshing(true);
        setJustUpdated(false);

        try {
            const refreshPromises: Promise<unknown>[] = [
                loadFeaturedDeals(activeFilter, storeFilter, regionFilter, priceCap, true),
            ];

            if (trackedDeals.length > 0) {
                refreshPromises.push(syncTrackedDeals(trackedDeals));
            }

            // If there's an active comparison, refresh it simultaneously
            if (comparison) {
                const searchParams = new URLSearchParams();
                searchParams.set("title", comparison.title);
                if (comparison.id) searchParams.set("gameId", comparison.id);
                if (comparison.steamAppId) {
                    searchParams.set("steamAppId", String(comparison.steamAppId));
                }
                searchParams.set("refresh", "true");

                refreshPromises.push(
                    fetch(`/api/deals/compare?${searchParams.toString()}`, {
                        cache: "no-store",
                    })
                        .then((res) => (res.ok ? res.json() : null))
                        .then((data: DealComparisonResult | null) => {
                            if (data) {
                                startTransition(() => {
                                    setComparison(data);
                                    if (data.currencyRate) {
                                        setCurrencyRate(data.currencyRate);
                                    }
                                });
                            }
                        })
                        .catch((err) =>
                            console.error("Error refreshing comparison data:", err),
                        ),
                );
            }

            await Promise.all(refreshPromises);
            setJustUpdated(true);
            setCooldown(8);
            setTimeout(() => setJustUpdated(false), 2500);
        } catch (err) {
            console.error("Manual refresh failed:", err);
        } finally {
            setIsRefreshing(false);
        }
    };

    // Handle game comparison selection
    const handleCompare = async (params: {
        title: string;
        gameId?: string;
        steamAppId?: number | null;
    }) => {
        setIsSearching(true);
        setErrorMessage(null);

        try {
            const searchParams = new URLSearchParams();
            searchParams.set("title", params.title);
            if (params.gameId) searchParams.set("gameId", params.gameId);
            if (params.steamAppId) {
                searchParams.set("steamAppId", String(params.steamAppId));
            }

            const res = await fetch(`/api/deals/compare?${searchParams.toString()}`);
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(
                    errData.error || "Não foi possível encontrar preços para este jogo.",
                );
            }

            const data: DealComparisonResult = await res.json();
            startTransition(() => {
                setComparison(data);
                if (data.currencyRate) {
                    setCurrencyRate(data.currencyRate);
                }
            });

            // Smooth scroll to comparison card
            const el = document.getElementById("comparison-result-view");
            if (el) {
                el.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        } catch (err) {
            setErrorMessage(
                err instanceof Error ? err.message : "Erro ao comparar jogo.",
            );
        } finally {
            setIsSearching(false);
        }
    };

    const handleSelectSearchGame = (game: SearchGameItem) => {
        handleCompare({
            title: game.title,
            gameId: game.id,
            steamAppId: game.steamAppId,
        });
    };

    const handleSelectFeatured = (deal: FeaturedDealItem | TrackedDealItem) => {
        handleCompare({
            title: deal.title,
            gameId: deal.id,
            steamAppId: deal.steamAppId,
        });
    };

    return (
        <div className="relative min-h-screen w-full overflow-x-hidden">
            {/* Background effects */}
            <div className="absolute inset-0 z-0 bg-gradient-to-b from-transparent via-black/30 to-black/50" />
            <div className="pointer-events-none absolute inset-0 z-0 bg-[url('/noise.svg')] opacity-[0.03] mix-blend-overlay" />

            <div className="relative z-10 mx-auto flex w-full max-w-[1920px] flex-col gap-6 sm:gap-8 px-2 sm:px-6 py-4 sm:py-8 md:px-8 lg:px-12">
                {/* Header Area (Padrão do Aplicativo) */}
                <div className="flex flex-col justify-between gap-5 sm:gap-6 border-b border-white/5 pb-6 sm:pb-8 md:flex-row md:items-end">
                    <div className="space-y-1.5 sm:space-y-3">
                        <h2 className="text-3xl font-black tracking-tight text-white uppercase drop-shadow-md sm:text-4xl md:text-5xl">
                            DEALS TRACKER
                        </h2>
                        <p className="max-w-2xl text-sm sm:text-lg font-medium text-zinc-400 hidden sm:block">
                            Comparador de preços Steam Family (US 🇺🇸 vs BR 🇧🇷).
                        </p>
                    </div>

                    {/* Live Exchange Rate Pill + Manual Refresh Button */}
                    {currencyRate && (
                        <div className="flex items-center gap-2.5">
                            <div className="flex items-center gap-3 rounded-2xl border border-white/5 bg-zinc-900/40 px-4 py-2.5 shadow-xl backdrop-blur-md">
                                <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                                <div className="text-xs">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                        Câmbio Comercial
                                    </span>
                                    <span className="text-sm font-extrabold text-emerald-400">
                                        1 USD = R$ {currencyRate.rate.toFixed(2)}
                                    </span>
                                </div>
                            </div>

                            {/* Refresh Button */}
                            <button
                                type="button"
                                onClick={handleManualRefresh}
                                disabled={isRefreshing || cooldown > 0}
                                title={
                                    cooldown > 0
                                        ? `Aguarde ${cooldown}s para atualizar novamente`
                                        : "Atualizar cotação e promoções agora"
                                }
                                aria-label="Atualizar cotação e ofertas"
                                className={cn(
                                    "group relative flex h-11 w-11 items-center justify-center rounded-2xl border transition-all duration-300 shadow-xl backdrop-blur-md",
                                    justUpdated
                                        ? "border-emerald-500/50 bg-emerald-950/40 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
                                        : cooldown > 0 || isRefreshing
                                          ? "border-white/5 bg-zinc-900/20 text-zinc-600 cursor-not-allowed"
                                          : "border-white/10 bg-zinc-900/50 text-zinc-300 hover:border-[#bd0df2]/60 hover:bg-[#bd0df2]/10 hover:text-white hover:shadow-[0_0_15px_rgba(189,13,242,0.25)] active:scale-95",
                                )}
                            >
                                {justUpdated ? (
                                    <Check className="h-4 w-4 text-emerald-400 animate-in zoom-in-50 duration-200" />
                                ) : (
                                    <RefreshCw
                                        className={cn(
                                            "h-4 w-4 transition-transform",
                                            isRefreshing && "animate-spin text-[#bd0df2]",
                                        )}
                                    />
                                )}

                                {cooldown > 0 && !justUpdated && (
                                    <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-800 border border-zinc-700 px-1 text-[9px] font-extrabold text-zinc-300">
                                        {cooldown}
                                    </span>
                                )}
                            </button>
                        </div>
                    )}
                </div>

                {/* Steam Major Sales Live Radar & Countdown Card */}
                <SteamSaleCountdownCard />

                {/* Search & Control Bar */}
                <div className="glass-card border border-theme bg-theme-card flex flex-col gap-4 rounded-2xl p-5 shadow-2xl backdrop-blur-md">
                    <DealsSearch onSelectGame={handleSelectSearchGame} isOwned={isOwned} className="w-full max-w-full" />

                    {/* Quick Suggestions */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-theme/20">
                        <span className="text-xs font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5 mr-1">
                            <Zap className="h-3.5 w-3.5 text-theme-primary" /> Sugestões Rápidas:
                        </span>
                        {QUICK_SUGGESTIONS.map((item) => (
                            <button
                                key={item.title}
                                type="button"
                                onClick={() =>
                                    handleCompare({
                                        title: item.title,
                                        steamAppId: item.steamAppId,
                                    })
                                }
                                className="rounded-xl border border-theme/30 bg-zinc-900/60 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-zinc-300 transition-all hover:border-theme-primary hover:bg-theme-primary/10 hover:text-white active:scale-95"
                            >
                                {item.title}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Error Message */}
                {errorMessage && (
                    <div className="flex items-center gap-3 rounded-2xl border border-red-500/40 bg-red-950/40 p-4 text-sm text-red-200">
                        <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-400" />
                        <p className="flex-1 font-medium">{errorMessage}</p>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setErrorMessage(null)}
                            className="text-xs text-red-300 hover:text-white"
                        >
                            Fechar
                        </Button>
                    </div>
                )}

                {/* Active Comparison View */}
                <div id="comparison-result-view">
                    {isSearching ? (
                        <ComparisonSkeleton />
                    ) : (
                        comparison && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
                                        <Sparkles className="h-4 w-4 text-theme-primary" />
                                        Resultado da Comparação
                                    </h3>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setComparison(null)}
                                        className="text-xs font-bold text-zinc-400 hover:text-white"
                                    >
                                        Limpar
                                    </Button>
                                </div>
                                <DealComparisonCard
                                    comparison={comparison}
                                    onRefresh={() =>
                                        handleCompare({
                                            title: comparison.title,
                                            gameId: comparison.id,
                                            steamAppId: comparison.steamAppId,
                                        })
                                    }
                                    isRefreshing={isSearching}
                                    onToggleTrack={handleToggleTrack}
                                    isTracked={isTracked(comparison.steamAppId || comparison.id)}
                                    onToggleOwned={handleToggleOwned}
                                    isOwned={isOwned(comparison.steamAppId || comparison.id)}
                                />
                            </div>
                        )
                    )}
                </div>

                {/* Top Deals Showcase */}
                <div>
                    {isLoadingFeatured ? (
                        <FeaturedDealsSkeleton />
                    ) : (
                        <TopDealsCarousel
                            deals={featuredDeals}
                            trackedDeals={trackedDeals}
                            currencyRate={currencyRate}
                            onSelectDeal={handleSelectFeatured}
                            selectedId={comparison?.id}
                            activeFilter={activeFilter}
                            onFilterChange={handleFilterChange}
                            storeFilter={storeFilter}
                            onStoreFilterChange={handleStoreFilterChange}
                            priceCap={priceCap}
                            onPriceCapChange={setPriceCap}
                            regionFilter={regionFilter}
                            onRegionFilterChange={handleRegionFilterChange}
                            onToggleTrack={handleToggleTrack}
                            isTracked={isTracked}
                            familySharingOnly={familySharingOnly}
                            onToggleFamilySharing={() => setFamilySharingOnly((prev) => !prev)}
                            isOwned={isOwned}
                            onToggleOwned={handleToggleOwned}
                            monitoredCount={trackedDeals.length}
                            isLoading={isLoadingFeatured}
                            isAuthenticated={isAuthenticated}
                            onRequireLogin={() => setIsLoginModalOpen(true)}
                        />
                    )}
                </div>
            </div>

            {/* Modal de Exigência de Login para Ações de Persistência */}
            <Dialog open={isLoginModalOpen} onOpenChange={setIsLoginModalOpen}>
                <DialogContent className="max-w-md border-theme bg-zinc-950/95 text-white shadow-2xl backdrop-blur-2xl">
                    <DialogHeader className="space-y-3">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#bd0df2]/15 border border-[#bd0df2]/40 shadow-[0_0_20px_rgba(189,13,242,0.3)]">
                            <Lock className="h-6 w-6 text-[#bd0df2]" />
                        </div>
                        <DialogTitle className="text-center text-base sm:text-lg font-black tracking-tight text-white">
                            Faça Login para Salvar Seus Jogos
                        </DialogTitle>
                        <DialogDescription className="text-center text-xs sm:text-sm text-zinc-300 leading-relaxed">
                            Para adicionar jogos aos seus favoritos, sincronizar sua biblioteca ou descartar recomendações do Oráculo, você precisa estar conectado à sua conta.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
                        <Button
                            onClick={() => router.push("/login")}
                            className="w-full bg-[#bd0df2] hover:bg-[#bd0df2]/90 text-white font-black text-xs sm:text-sm shadow-[0_0_15px_rgba(189,13,242,0.4)]"
                        >
                            <LogIn className="mr-1.5 h-4 w-4" />
                            Entrar na Minha Conta
                        </Button>
                        <Button
                            variant="ghost"
                            onClick={() => setIsLoginModalOpen(false)}
                            className="w-full border border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-white hover:bg-zinc-800 text-xs sm:text-sm font-semibold"
                        >
                            Apenas Visualizar
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
