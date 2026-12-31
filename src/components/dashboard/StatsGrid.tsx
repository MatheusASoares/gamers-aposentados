"use client";

import { useEffect, useRef, useState } from "react";
import { Star, BookOpen, ChevronLeft, ChevronRight, Gamepad2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { UserLink } from "@/components/ui/user-link";
import { cn } from "@/lib/utils";

const getRatingBadgeStyle = (rating: number) => {
    if (rating === 10) {
        return {
            container:
                "border-amber-400/50 shadow-[0_0_24px_rgba(251,191,36,0.28)] hover:border-amber-400",
            label: "text-amber-400",
            score: "text-amber-300",
            showStar: true,
        };
    }
    if (rating >= 8) {
        return {
            container:
                "border-emerald-500/40 shadow-[0_0_22px_rgba(16,185,129,0.25)] hover:border-emerald-500",
            label: "text-emerald-400",
            score: "text-emerald-400",
            showStar: false,
        };
    }
    if (rating >= 6) {
        return {
            container:
                "border-sky-500/40 shadow-[0_0_22px_rgba(14,165,233,0.22)] hover:border-sky-500",
            label: "text-sky-400",
            score: "text-sky-400",
            showStar: false,
        };
    }
    if (rating >= 4) {
        return {
            container:
                "border-amber-500/30 shadow-[0_0_18px_rgba(245,158,11,0.2)] hover:border-amber-500",
            label: "text-amber-400",
            score: "text-amber-400",
            showStar: false,
        };
    }
    return {
        container:
            "border-rose-500/40 shadow-[0_0_22px_rgba(244,63,94,0.25)] hover:border-rose-500",
        label: "text-rose-400",
        score: "text-rose-400",
        showStar: false,
    };
};

interface StatsGridProps {
    reviews: {
        id: string;
        rating: number;
        review_text: string | null;
        game: { title: string; cover_url: string | null };
        user: { id: string; name: string | null; username: string | null };
    }[];
}

export function StatsGrid({ reviews }: StatsGridProps) {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isAnimating, setIsAnimating] = useState(false);
    const fadeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const settleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (fadeTimeoutRef.current) clearTimeout(fadeTimeoutRef.current);
            if (settleTimeoutRef.current) clearTimeout(settleTimeoutRef.current);
        };
    }, []);

    if (!reviews || reviews.length === 0) {
        return (
            <section
                aria-label="Review da Vez"
                className="glass-card animate-fade-in-up motion-reduce:animate-none flex flex-col items-center justify-center rounded-3xl border border-zinc-800/60 bg-zinc-950/40 p-10 text-center backdrop-blur-md"
                style={{ animationDelay: "300ms" }}
            >
                <BookOpen className="mb-4 h-14 w-14 text-zinc-400" aria-hidden="true" />
                <h3 className="text-2xl font-black tracking-tight text-white">
                    Nenhuma review disponível
                </h3>
                <p className="mt-2 max-w-md text-sm font-medium text-zinc-400">
                    Jogue, finalize e conte para os outros aposentados o que achou da sua jornada.
                </p>
            </section>
        );
    }

    const currentReview = reviews[currentIndex];
    const badgeStyle = getRatingBadgeStyle(currentReview.rating);

    const handleNavigation = (direction: "next" | "prev") => {
        if (isAnimating) return;
        setIsAnimating(true);
        if (fadeTimeoutRef.current) clearTimeout(fadeTimeoutRef.current);
        if (settleTimeoutRef.current) clearTimeout(settleTimeoutRef.current);
        fadeTimeoutRef.current = setTimeout(() => {
            setCurrentIndex((prev) => {
                if (direction === "next") return prev === reviews.length - 1 ? 0 : prev + 1;
                return prev === 0 ? reviews.length - 1 : prev - 1;
            });
            settleTimeoutRef.current = setTimeout(() => setIsAnimating(false), 50);
        }, 300);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
        if (reviews.length <= 1) return;
        if (e.key === "ArrowLeft") {
            e.preventDefault();
            handleNavigation("prev");
        } else if (e.key === "ArrowRight") {
            e.preventDefault();
            handleNavigation("next");
        }
    };

    return (
        <section
            aria-label="Review da Vez"
            aria-roledescription="carrossel"
            onKeyDown={handleKeyDown}
            className="glass-card border border-theme bg-theme-card group relative w-full overflow-hidden rounded-[1.5rem] shadow-2xl transition-[border-color,box-shadow] duration-500 hover:border-[rgba(var(--theme-primary-rgb),0.45)] hover:shadow-[0_0_26px_var(--theme-glow)]"
            style={{ animationDelay: "300ms" }}
        >
            {/* Subtle Ambient Background */}
            <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-transparent via-black/20 to-black/40" />
            <div
                className="pointer-events-none absolute inset-0 z-0 opacity-[0.03] mix-blend-overlay"
                style={{ backgroundImage: "url('/noise.svg')" }}
            />

            {currentReview.game.cover_url && (
                <div
                    className={`pointer-events-none absolute inset-0 z-0 transition-opacity duration-700 ease-in-out ${
                        isAnimating ? "opacity-0" : "opacity-20 mix-blend-overlay"
                    }`}
                >
                    <Image
                        src={currentReview.game.cover_url.replace("t_cover_big", "t_1080p")}
                        alt=""
                        fill
                        sizes="100vw"
                        className="scale-110 object-cover blur-2xl"
                    />
                </div>
            )}

            <div
                aria-live="polite"
                aria-atomic="true"
                className={`relative z-10 flex flex-col transition-[opacity,transform] duration-300 ease-in-out md:flex-row ${
                    isAnimating ? "scale-[0.99] opacity-0" : "scale-100 opacity-100"
                }`}
            >
                {/* Left: Compact Cover & Score */}
                <div className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden bg-black/30 p-5 md:aspect-auto md:min-h-[320px] md:w-[34%]">
                    {currentReview.game.cover_url ? (
                        <div className="relative h-full max-h-[360px] w-full max-w-[260px] overflow-hidden rounded-xl shadow-[0_0_32px_rgba(0,0,0,0.75)] transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                            <Image
                                src={currentReview.game.cover_url.replace("t_cover_big", "t_1080p")}
                                alt={currentReview.game.title}
                                fill
                                sizes="(max-width: 768px) 100vw, 34vw"
                                className="object-cover"
                            />
                        </div>
                    ) : (
                        <div className="flex h-full min-h-[220px] w-full items-center justify-center rounded-xl bg-zinc-900/60">
                            <Gamepad2 className="h-20 w-20 text-zinc-400" aria-hidden="true" />
                        </div>
                    )}

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 to-transparent md:inset-y-0 md:right-0 md:left-auto md:h-full md:w-24 md:bg-gradient-to-l" />

                    {/* Dynamic Score Badge */}
                    <div
                        className={cn(
                            "absolute bottom-6 left-6 z-20 flex h-20 w-20 flex-col items-center justify-center rounded-full border bg-theme-card/90 backdrop-blur-xl transition-[border-color,transform] duration-300 hover:scale-105 md:top-6 md:bottom-auto",
                            badgeStyle.container
                        )}
                    >
                        <span
                            className={cn(
                                "text-xs leading-none font-bold tracking-widest uppercase",
                                badgeStyle.label
                            )}
                        >
                            Nota
                        </span>
                        <span
                            className={cn(
                                "mt-1 text-3xl leading-none font-black tracking-tighter tabular-nums",
                                badgeStyle.score
                            )}
                        >
                            {currentReview.rating}
                        </span>
                        {badgeStyle.showStar && (
                            <Star
                                className="motion-reduce:animate-none mt-0.5 h-3.5 w-3.5 animate-pulse fill-amber-400 text-amber-400"
                                aria-hidden="true"
                            />
                        )}
                    </div>
                </div>

                {/* Right: Review Content & Header Navigation */}
                <div className="relative flex flex-1 flex-col justify-center bg-theme-card/90 p-6 backdrop-blur-sm md:p-8 lg:p-10">
                    {/* Header Tag + Non-Overlapping Controls */}
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="flex items-center gap-1.5 rounded-full border border-[rgba(var(--theme-primary-rgb),0.4)] bg-[rgba(var(--theme-primary-rgb),0.12)] px-3.5 py-1.5 backdrop-blur-md">
                                <Star
                                    className="h-3.5 w-3.5 text-[var(--theme-primary)]"
                                    aria-hidden="true"
                                />
                                <span className="text-xs font-black tracking-[0.18em] text-[var(--theme-title-accent)] uppercase">
                                    Review da Vez
                                </span>
                            </div>

                            {reviews.length > 1 && (
                                <div className="flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
                                    <span className="text-xs font-bold tracking-widest text-zinc-400 tabular-nums">
                                        <span className="text-white">{currentIndex + 1}</span> /{" "}
                                        {reviews.length}
                                    </span>
                                </div>
                            )}
                        </div>

                        {reviews.length > 1 && (
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    aria-label="Review anterior"
                                    onClick={() => handleNavigation("prev")}
                                    disabled={isAnimating}
                                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-zinc-950/70 text-white transition-[color,background-color,border-color,transform] hover:scale-105 hover:border-[var(--theme-primary)] hover:bg-[var(--theme-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 disabled:pointer-events-none disabled:opacity-50"
                                >
                                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                                </button>
                                <button
                                    type="button"
                                    aria-label="Próxima review"
                                    onClick={() => handleNavigation("next")}
                                    disabled={isAnimating}
                                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-zinc-950/70 text-white transition-[color,background-color,border-color,transform] hover:scale-105 hover:border-[var(--theme-primary)] hover:bg-[var(--theme-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 disabled:pointer-events-none disabled:opacity-50"
                                >
                                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Game Title */}
                    <h3 className="mb-4 text-2xl leading-[1.15] font-black tracking-tight text-white drop-shadow-sm sm:text-3xl md:text-4xl">
                        {currentReview.game.title}
                    </h3>

                    {/* Review Text */}
                    <div className="relative mb-6 border-l-2 border-[rgba(var(--theme-primary-rgb),0.55)] pl-5">
                        <p className="text-base leading-relaxed font-medium text-zinc-200 md:text-lg">
                            {currentReview.review_text
                                ? `"${currentReview.review_text}"`
                                : "O jogador escolheu deixar apenas a nota. O silêncio, às vezes, fala mais alto."}
                        </p>
                    </div>

                    {/* Footer Info & Actions */}
                    <div className="mt-auto flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-4 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-zinc-800 font-black text-zinc-300 uppercase">
                                {currentReview.user.name?.[0] ||
                                    currentReview.user.username?.[0] ||
                                    "?"}
                            </div>
                            <div className="flex flex-col">
                                <span className="text-xs font-bold tracking-widest text-zinc-400 uppercase">
                                    Avaliado por
                                </span>
                                <span className="font-bold text-white transition-colors hover:text-[var(--theme-primary)]">
                                    <UserLink
                                        userId={currentReview.user.id}
                                        name={currentReview.user.name}
                                        username={currentReview.user.username}
                                    />
                                </span>
                            </div>
                        </div>

                        <Link
                            href="/reviews"
                            className="group/link relative flex min-h-[44px] items-center gap-2 rounded-md px-2 text-sm font-bold tracking-widest text-zinc-300 uppercase transition-colors after:absolute after:bottom-2 after:left-2 after:h-[2px] after:w-0 after:bg-[var(--theme-primary)] after:transition-[width] hover:text-white hover:after:w-[calc(100%-1rem)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                        >
                            Ver Todas
                            <ChevronRight
                                className="h-4 w-4 transition-transform group-hover/link:translate-x-1"
                                aria-hidden="true"
                            />
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
}
