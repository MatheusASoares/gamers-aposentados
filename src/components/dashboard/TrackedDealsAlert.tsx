// src/components/dashboard/TrackedDealsAlert.tsx

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Trophy, ArrowRight, X, Sparkles } from "lucide-react";
import { TrackedDealItem, TrackedDealsResponse } from "@/types/deals";

const LOCAL_STORAGE_TRACKED_KEY = "ga_tracked_deals";
const MAX_TRACKED_ITEMS = 50;
const BRL_FORMATTER = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
});

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidTrackedDealInput(value: unknown): value is TrackedDealItem {
    if (!isRecord(value)) return false;
    if (typeof value.id !== "string" || value.id.trim().length === 0) return false;
    if (typeof value.title !== "string" || value.title.trim().length === 0) return false;
    if (value.slug !== undefined && typeof value.slug !== "string") return false;
    if (
        value.steamAppId !== undefined &&
        value.steamAppId !== null &&
        (typeof value.steamAppId !== "number" || !Number.isFinite(value.steamAppId))
    ) {
        return false;
    }
    if (value.coverImage !== undefined && value.coverImage !== null && typeof value.coverImage !== "string") {
        return false;
    }
    if (value.addedAt !== undefined && typeof value.addedAt !== "string") return false;
    return true;
}

function isValidTrackedDealsResponse(value: unknown): value is TrackedDealsResponse {
    return (
        isRecord(value) &&
        typeof value.hasAllTimeLow === "boolean" &&
        Array.isArray(value.items)
    );
}

function isValidAllTimeLowItem(value: unknown): value is TrackedDealItem {
    if (!isValidTrackedDealInput(value)) return false;
    const record = value as unknown as Record<string, unknown>;
    if (record.isAllTimeLow !== true) return false;
    if (
        record.currentPriceBR !== undefined &&
        (typeof record.currentPriceBR !== "number" || !Number.isFinite(record.currentPriceBR))
    ) {
        return false;
    }
    return true;
}

export function TrackedDealsAlert() {
    const [alertData, setAlertData] = useState<{
        topGame: TrackedDealItem;
        totalAtlCount: number;
    } | null>(null);
    const [dismissed, setDismissed] = useState(false);

    useEffect(() => {
        const controller = new AbortController();

        try {
            const raw = localStorage.getItem(LOCAL_STORAGE_TRACKED_KEY);
            if (!raw) return;

            const parsed: unknown = JSON.parse(raw);
            if (!Array.isArray(parsed)) return;

            const validItems = parsed.filter(isValidTrackedDealInput).slice(0, MAX_TRACKED_ITEMS);
            if (validItems.length === 0) return;

            // Check if dismissed in this session
            const isSessionDismissed = sessionStorage.getItem("ga_atl_alert_dismissed");
            if (isSessionDismissed) return;

            // Fetch live status for tracked items
            fetch("/api/deals/tracked", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ items: validItems }),
                signal: controller.signal,
            })
                .then((res) => (res.ok ? (res.json() as Promise<unknown>) : null))
                .then((data: unknown) => {
                    if (controller.signal.aborted || !isValidTrackedDealsResponse(data)) return;
                    if (data.hasAllTimeLow && data.items.length > 0) {
                        const atlItems = data.items.filter(isValidAllTimeLowItem);
                        if (atlItems.length > 0) {
                            setAlertData({
                                topGame: atlItems[0],
                                totalAtlCount: atlItems.length,
                            });
                        }
                    }
                })
                .catch((err: unknown) => {
                    if (
                        controller.signal.aborted ||
                        ((err instanceof DOMException || err instanceof Error) && err.name === "AbortError")
                    ) {
                        return;
                    }
                    console.error("Error checking tracked deals for alert:", err);
                });
        } catch (err) {
            console.error("Failed to load tracked deals for dashboard alert:", err);
        }

        return () => {
            controller.abort();
        };
    }, []);

    if (!alertData || dismissed) return null;

    const handleDismiss = () => {
        setDismissed(true);
        try {
            sessionStorage.setItem("ga_atl_alert_dismissed", "true");
        } catch (e) {
            console.error(e);
        }
    };

    const { topGame, totalAtlCount } = alertData;

    return (
        <div className="animate-in fade-in slide-in-from-top-3 motion-reduce:animate-none relative overflow-hidden rounded-2xl border border-amber-500/50 bg-gradient-to-r from-amber-950/40 via-zinc-950/90 to-[rgba(var(--theme-primary-rgb),0.15)] p-3 shadow-[0_0_25px_rgba(245,158,11,0.15)] backdrop-blur-xl duration-500 sm:p-4">
            {/* Ambient pulse */}
            <div className="motion-reduce:animate-none pointer-events-none absolute top-0 -left-10 h-24 w-24 animate-pulse rounded-full bg-amber-500/20 blur-2xl" />

            <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-black shadow-md">
                        <Trophy className="h-5 w-5" />
                    </div>

                    <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/20 px-2 py-0.5 text-xs font-black tracking-wider text-amber-400 uppercase">
                                <Sparkles className="h-3 w-3" aria-hidden="true" /> Recorde Histórico
                            </span>
                            {totalAtlCount > 1 && (
                                <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-xs font-bold text-zinc-300 tabular-nums">
                                    +{totalAtlCount - 1} outros jogos
                                </span>
                            )}
                        </div>

                        <p className="text-xs sm:text-sm font-extrabold text-white">
                            <strong className="text-amber-300">{topGame.title}</strong> atingiu o menor preço de todos os tempos!
                            {typeof topGame.currentPriceBR === "number" && topGame.currentPriceBR > 0 && (
                                <span className="ml-1 font-black text-emerald-400 tabular-nums">
                                    ({BRL_FORMATTER.format(topGame.currentPriceBR)})
                                </span>
                            )}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end pt-1 sm:pt-0">
                    <Link
                        href="/deals"
                        className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-black text-amber-300 transition-[color,background-color,box-shadow,transform] hover:bg-amber-500 hover:text-black hover:shadow-[0_0_15px_rgba(245,158,11,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 active:scale-95 sm:flex-initial"
                    >
                        <span>Ver no Deals Tracker</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>

                    <button
                        type="button"
                        onClick={handleDismiss}
                        className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-white/10 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                        title="Fechar aviso"
                        aria-label="Fechar aviso de recorde histórico"
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>
            </div>
        </div>
    );
}
