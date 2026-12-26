"use client";

import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface GuildStatusBannerProps {
    message: string;
    onDismiss?: () => void;
    dismissLabel?: string;
    className?: string;
}

export function GuildStatusBanner({
    message,
    onDismiss,
    dismissLabel = "Fechar aviso",
    className,
}: GuildStatusBannerProps) {
    return (
        <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className={cn(
                "flex items-center justify-between gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300 shadow-sm",
                className,
            )}
        >
            <span className="flex min-w-0 items-center gap-2">
                <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-400" />
                <span className="break-words">{message}</span>
            </span>
            {onDismiss && (
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label={dismissLabel}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-emerald-300 transition-colors hover:bg-emerald-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:h-8 sm:w-8"
                >
                    <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
            )}
        </div>
    );
}
