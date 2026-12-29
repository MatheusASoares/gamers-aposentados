import { Sparkles, Zap } from "lucide-react";

interface SpecialReleaseBadgeProps {
    variant?: "hero" | "compact" | "subtle";
    className?: string;
    label?: string;
}

export function SpecialReleaseBadge({
    variant = "hero",
    className = "",
    label = "Lançamento Especial",
}: SpecialReleaseBadgeProps) {
    if (variant === "compact") {
        return (
            <span
                className={`inline-flex items-center gap-1.5 rounded-full border border-primary/50 bg-primary/15 px-2.5 py-0.5 text-xs font-black tracking-wider text-primary uppercase shadow-[0_0_12px_var(--theme-glow)] backdrop-blur-md ${className}`}
            >
                <Sparkles className="h-3 w-3 text-primary" aria-hidden="true" />
                <span>{label}</span>
            </span>
        );
    }

    if (variant === "subtle") {
        return (
            <span
                className={`inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary ${className}`}
            >
                <Zap className="h-3 w-3 text-primary" aria-hidden="true" />
                <span>{label}</span>
            </span>
        );
    }

    // Default: hero variant (para ActiveQuestHero e SideQuestBar)
    return (
        <span
            className={`relative z-10 inline-flex cursor-default select-none items-center gap-1.5 sm:gap-2 rounded-full border border-primary/60 bg-primary/20 px-3 py-1 sm:px-4 sm:py-1.5 text-xs sm:text-sm font-black tracking-widest text-white uppercase shadow-[0_0_20px_var(--theme-glow)] ring-1 ring-primary/40 backdrop-blur-md ${className}`}
        >
            <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary" aria-hidden="true" />
            <span className="text-white">{label}</span>
        </span>
    );
}
