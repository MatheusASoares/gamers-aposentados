"use client";

import { Dices, Link2, Lock, Unlock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { RolledSlotEntry, SlotLockEntry } from "@/types/builds-lottery";

interface LotterySlotCardProps {
    slot: RolledSlotEntry;
    lockEntry?: SlotLockEntry;
    isSpinning: boolean;
    spinningDisplayText?: string;
    onToggleLock: () => void;
    onRerollSlot: () => void;
    canReroll: boolean;
}

export function LotterySlotCard({
    slot,
    lockEntry,
    isSpinning,
    spinningDisplayText,
    onToggleLock,
    onRerollSlot,
    canReroll,
}: LotterySlotCardProps) {
    const isLocked = Boolean(lockEntry?.locked);
    const isAutoParent = lockEntry?.reason === "auto-parent";

    return (
        <div
            className={cn(
                "relative @container flex min-w-0 flex-col justify-between rounded-2xl border p-3 sm:p-4 lg:p-3 2xl:p-4 [overflow-wrap:anywhere] transition-all duration-300",
                "bg-zinc-950/85 backdrop-blur-md",
                isLocked
                    ? "border-theme-primary shadow-[0_0_25px_var(--theme-glow)]"
                    : "border-white/15 hover:border-cyan-400/50",
                isSpinning && !isLocked && "scale-[0.99] border-cyan-400/80",
            )}
        >
            {/* Top Row: Slot Label + Lock Badge */}
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 grow basis-28 space-y-1">
                    <span className="block text-xs font-bold uppercase tracking-wider text-cyan-400">
                        {slot.slotLabel}
                    </span>
                    {isAutoParent && (
                        <span className="inline-flex max-w-full items-center gap-1 rounded-md border border-theme-primary/40 bg-theme-primary/15 px-1 py-0.5 text-xs font-bold text-theme-primary">
                            <Link2 className="h-3.5 w-3.5" />
                            Auto-travado
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onToggleLock}
                        aria-label={isLocked ? `Destravar ${slot.slotLabel}` : `Travar ${slot.slotLabel}`}
                        title={
                            isLocked
                                ? "Destravar slot (permite novo sorteio)"
                                : "Travar slot (Smart Lock)"
                        }
                        className={cn(
                            "min-h-[44px] min-w-[44px] rounded-xl border px-3 py-1.5 transition-all",
                            isLocked
                                ? "border-theme-primary bg-theme-primary/20 text-white"
                                : "border-white/10 bg-zinc-900/80 text-zinc-300 hover:border-white/30 hover:text-white",
                        )}
                    >
                        {isLocked ? (
                            <Lock className="h-4 w-4 text-theme-primary" />
                        ) : (
                            <Unlock className="h-4 w-4" />
                        )}
                    </Button>

                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isLocked || !canReroll || isSpinning}
                        onClick={onRerollSlot}
                        aria-label={`Re-sortear ${slot.slotLabel}`}
                        title={
                            isLocked
                                ? "Destrave para re-sortear este slot"
                                : "Sortear apenas este slot"
                        }
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-white/10 bg-zinc-900/80 px-3 py-1.5 text-zinc-200 hover:border-cyan-400/50 hover:text-cyan-300 disabled:opacity-40"
                    >
                        <Dices className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            {/* Center: Rolled Value */}
            <div className="my-4 space-y-1.5">
                <div
                    className={cn(
                        "font-heading text-sm @[150px]:text-base @[230px]:text-lg font-black leading-snug text-white transition-opacity duration-150",
                        isSpinning && !isLocked && "opacity-80 text-cyan-300",
                    )}
                >
                    {isSpinning && !isLocked && spinningDisplayText
                        ? spinningDisplayText
                        : slot.nodeName}
                </div>
                {slot.description && (
                    <p className="text-xs font-medium text-zinc-400 line-clamp-2">
                        {slot.description}
                    </p>
                )}
            </div>

            {/* Bottom: Tags */}
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
                {slot.tags.slice(0, 3).map((tag) => (
                    <Badge
                        key={tag}
                        variant="outline"
                        className="max-w-full whitespace-normal border-white/15 bg-zinc-900/90 px-2 py-0.5 text-xs font-bold text-zinc-300"
                    >
                        #{tag}
                    </Badge>
                ))}
            </div>
        </div>
    );
}
