"use client";

import { ExternalLink, Link2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
    GameLotteryCatalog,
    LotteryLockMap,
    RolledSlotEntry,
} from "@/types/builds-lottery";
import { LotterySlotCard } from "./LotterySlotCard";
import { hybridClass } from "@/data/builds-lottery/catalogs/titan-quest-2.v1_0";

interface LotteryConduitBoardProps {
    historical: boolean;
    snapshotSlots: RolledSlotEntry[];
    catalog: GameLotteryCatalog;
    slotsByKey: Record<string, RolledSlotEntry>;
    locks: LotteryLockMap;
    spinningSlots: Record<string, string | undefined>;
    isAnySpinning: boolean;
    canReroll: boolean;
    onToggleLock: (slotKey: string) => void;
    onRerollSlot: (slotKey: string) => void;
}

export function LotteryConduitBoard({
    historical,
    snapshotSlots,
    catalog,
    slotsByKey,
    locks,
    spinningSlots,
    isAnySpinning,
    canReroll,
    onToggleLock,
    onRerollSlot,
}: LotteryConduitBoardProps) {
    const slots = historical ? snapshotSlots : catalog.slots;
    const slotCount = slots.length;
    const hybrid = catalog.gameId === "titan-quest-2" && !historical && !isAnySpinning &&
        slotsByKey.mastery1 && slotsByKey.mastery2 &&
        hybridClass(slotsByKey.mastery1.nodeId, slotsByKey.mastery2.nodeId);
    const desktopGridClass =
        slotCount === 4
            ? "lg:grid-cols-4"
            : slotCount === 3
              ? "lg:grid-cols-3"
              : "lg:grid-cols-2";

    const hasSmartLink = Object.values(locks).some((l) => l?.reason === "auto-parent");

    return (
        <div className="space-y-3">
            {hybrid && <p className="text-sm sm:text-base font-bold text-white">Classe híbrida • {hybrid}</p>}
            {/* Conduit Link Status Bar */}
            {hasSmartLink && (
                <div className="flex items-center gap-2 rounded-xl border border-theme-primary/40 bg-theme-primary/10 px-3.5 py-2 text-xs font-bold text-zinc-200">
                    <Link2 className="h-4 w-4 shrink-0 text-theme-primary" />
                    <span>
                        Smart Lock ativo: travar um slot filho travou automaticamente o slot pai compatível.
                    </span>
                </div>
            )}

            {/* Slot Cards Grid (4x1 / 3x1 / 2x1 on Desktop, Stacked on Mobile) */}
            <fieldset disabled={historical} className={cn("min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-3.5", desktopGridClass)}>
                {slots.map((slotDef) => {
                    const rolled = slotsByKey[slotDef.slotKey];
                    if (!rolled) return null;
                    const spinningText = spinningSlots[slotDef.slotKey];

                    return (
                        <LotterySlotCard
                            key={slotDef.slotKey}
                            slot={rolled}
                            lockEntry={locks[slotDef.slotKey]}
                            isSpinning={Boolean(spinningText) || (isAnySpinning && !locks[slotDef.slotKey]?.locked)}
                            spinningDisplayText={spinningText}
                            onToggleLock={() => onToggleLock(slotDef.slotKey)}
                            onRerollSlot={() => onRerollSlot(slotDef.slotKey)}
                            canReroll={canReroll}
                        />
                    );
                })}
            </fieldset>

            {/* External Planners Quick Links */}
            {catalog.plannerLinks.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-zinc-900/50 px-3.5 py-2.5">
                    <span className="text-xs font-bold text-zinc-400">
                        Planejadores e guias da comunidade
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                        {catalog.plannerLinks.map((link) => (
                            <a
                                key={link.label}
                                href={link.urlTemplate}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-950/80 px-3 py-1.5 text-xs font-bold text-cyan-300 transition-colors hover:border-cyan-400/50 hover:text-cyan-200"
                            >
                                <span>{link.label}</span>
                                <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
