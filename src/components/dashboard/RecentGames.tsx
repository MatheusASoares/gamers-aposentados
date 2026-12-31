import Image from "next/image";
import { Clock, Star, TrendingUp, Trophy, Dices, Gamepad2, Moon, PlusCircle } from "lucide-react";
import { UserLink } from "@/components/ui/user-link";
import { SpecialReleaseBadge } from "@/components/game/SpecialReleaseBadge";

// ---- Tipos de evento -----------------------------------------------------

interface GameInfo {
    id: string;
    title: string;
    cover_url: string | null;
    quest_type: string;
    is_special_release?: boolean;
}

interface UserInfo {
    id: string;
    name: string | null;
    username: string | null;
}

export interface RaffleEvent {
    kind: "RAFFLE";
    date: Date;
    game: GameInfo;
    poolType: string; // "MAIN_QUEST" | "SIDE_QUEST"
    is_special?: boolean;
}

export interface ReviewEvent {
    kind: "REVIEW";
    date: Date;
    game: GameInfo;
    user: UserInfo;
    rating: number;
}

export interface ProgressEvent {
    kind: "PROGRESS";
    date: Date;
    game: GameInfo;
    user: UserInfo;
    progress_percentage: number;
}

export interface CompletedEvent {
    kind: "COMPLETED";
    date: Date;
    game: GameInfo;
    user: UserInfo;
}

export interface DroppedEvent {
    kind: "DROPPED";
    date: Date;
    game: GameInfo;
    user: UserInfo;
}

export interface SuggestedEvent {
    kind: "SUGGESTED";
    date: Date;
    game: GameInfo;
    user: UserInfo;
}

export type ActivityEvent =
    | RaffleEvent
    | ReviewEvent
    | ProgressEvent
    | CompletedEvent
    | DroppedEvent
    | SuggestedEvent;

// ---- Helpers -------------------------------------------------------------

function formatDate(date: Date) {
    return new Date(date).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short",
    });
}

function EventIcon({ kind }: { kind: ActivityEvent["kind"] }) {
    const config = {
        RAFFLE: {
            icon: <Dices className="h-4 w-4" aria-hidden="true" />,
            className: "bg-amber-500/20 text-amber-400",
        },
        REVIEW: {
            icon: <Star className="h-4 w-4" aria-hidden="true" />,
            className: "bg-blue-500/20 text-blue-400",
        },
        PROGRESS: {
            icon: <TrendingUp className="h-4 w-4" aria-hidden="true" />,
            className: "bg-[rgba(var(--theme-primary-rgb),0.18)] text-[var(--theme-primary)]",
        },
        COMPLETED: {
            icon: <Trophy className="h-4 w-4" aria-hidden="true" />,
            className: "bg-emerald-500/20 text-emerald-400",
        },
        DROPPED: {
            icon: <Moon className="h-4 w-4" aria-hidden="true" />,
            className: "bg-rose-500/20 text-rose-400",
        },
        SUGGESTED: {
            icon: <PlusCircle className="h-4 w-4" aria-hidden="true" />,
            className: "bg-sky-500/20 text-sky-400",
        },
    };
    const { icon, className } = config[kind];
    return (
        <div
            className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${className}`}
            aria-hidden="true"
        >
            {icon}
        </div>
    );
}

function getRatingColor(rating: number) {
    if (rating === 10) return "text-amber-400";
    if (rating >= 8) return "text-emerald-400";
    if (rating >= 6) return "text-sky-400";
    if (rating >= 4) return "text-amber-400";
    return "text-rose-400";
}

function EventDescription({ event }: { event: ActivityEvent }) {
    switch (event.kind) {
        case "RAFFLE": {
            const isSpecial = event.is_special || event.game.is_special_release;
            return (
                <div className="flex flex-wrap items-center gap-1.5 text-sm text-zinc-300">
                    <span>{isSpecial ? "Pausa Ativa iniciada:" : "Sorteio realizado:"}</span>
                    <span className="font-bold text-white">{event.game.title}</span>
                    <span className="text-xs text-zinc-400">
                        ({event.poolType === "MAIN_QUEST" ? "Main Quest" : "Side Quest"})
                    </span>
                    {isSpecial && <SpecialReleaseBadge variant="subtle" label="Special Release" />}
                </div>
            );
        }
        case "REVIEW":
            return (
                <p className="text-sm text-zinc-300">
                    <UserLink
                        userId={event.user.id}
                        name={event.user.name}
                        username={event.user.username}
                    />{" "}
                    avaliou <span className="font-bold text-white">{event.game.title}</span>
                    {" — "}
                    <span className={`font-bold tabular-nums ${getRatingColor(event.rating)}`}>
                        {event.rating}/10
                    </span>
                </p>
            );
        case "PROGRESS":
            return (
                <p className="text-sm text-zinc-300">
                    <UserLink
                        userId={event.user.id}
                        name={event.user.name}
                        username={event.user.username}
                    />{" "}
                    atualizou progresso em{" "}
                    <span className="font-bold text-white">{event.game.title}</span>
                    {" — "}
                    <span className="font-bold text-[var(--theme-title-accent)] tabular-nums">
                        {event.progress_percentage}%
                    </span>
                </p>
            );
        case "COMPLETED":
            return (
                <p className="text-sm text-zinc-300">
                    <UserLink
                        userId={event.user.id}
                        name={event.user.name}
                        username={event.user.username}
                    />{" "}
                    zerou <span className="font-bold text-white">{event.game.title}</span>
                    {" 🏆"}
                </p>
            );
        case "DROPPED":
            return (
                <p className="text-sm text-zinc-300">
                    <UserLink
                        userId={event.user.id}
                        name={event.user.name}
                        username={event.user.username}
                    />{" "}
                    se aposentou de <span className="font-bold text-white">{event.game.title}</span>
                    <span className="ml-1 text-xs text-zinc-400">(Dropado)</span> 💤
                </p>
            );
        case "SUGGESTED":
            return (
                <p className="text-sm text-zinc-300">
                    <UserLink
                        userId={event.user.id}
                        name={event.user.name}
                        username={event.user.username}
                    />{" "}
                    indicou <span className="font-bold text-white">{event.game.title}</span> ao backlog! 🎮
                </p>
            );
    }
}

// ---- Componente principal ------------------------------------------------

interface RecentActivityProps {
    events: ActivityEvent[];
}

export function RecentActivity({ events }: RecentActivityProps) {
    return (
        <div
            className="glass-card border border-theme bg-theme-card animate-fade-in-up motion-reduce:animate-none relative flex flex-col overflow-hidden rounded-[1.5rem] shadow-2xl"
            style={{ animationDelay: "500ms" }}
            data-testid="recent-activity"
        >
            <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-br from-zinc-950 via-zinc-900 to-[rgba(var(--theme-primary-rgb),0.12)]" />
            <div
                className="pointer-events-none absolute inset-0 z-0 opacity-[0.03] mix-blend-overlay"
                style={{ backgroundImage: "url('/noise.svg')" }}
            />

            <div className="relative z-10 flex items-center justify-between border-b border-white/5 bg-zinc-950/40 px-5 py-4 backdrop-blur-sm">
                <h3 className="flex items-center gap-2 text-base font-black tracking-widest text-white uppercase drop-shadow-sm">
                    <Clock className="h-5 w-5 text-[var(--theme-primary)]" aria-hidden="true" />
                    Histórico do Asilo
                </h3>
            </div>

            {events.length === 0 ? (
                <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3 bg-zinc-950/60 px-6 py-12 text-center backdrop-blur-md">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-zinc-900 text-zinc-400">
                        <Clock className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                        <p className="text-sm font-black tracking-wide text-white uppercase">
                            Nenhuma atividade recente
                        </p>
                        <p className="max-w-xs text-xs text-zinc-400 sm:text-sm">
                            Os sorteios, progressos e reviews da guilda aparecerão aqui.
                        </p>
                    </div>
                </div>
            ) : (
                <div className="relative z-10 flex-1 divide-y divide-white/5 bg-zinc-950/60 backdrop-blur-md">
                    {(() => {
                        const seenKeys = new Map<string, number>();
                        return events.map((event, idx) => {
                            const actorKey = "user" in event ? event.user.id : event.poolType;
                            const baseKey = `${event.kind}-${event.game.id}-${actorKey}-${new Date(event.date).getTime()}`;
                            const seenCount = seenKeys.get(baseKey) ?? 0;
                            seenKeys.set(baseKey, seenCount + 1);
                            const eventKey = seenCount === 0 ? baseKey : `${baseKey}-${seenCount}`;
                            return (
                                <div
                                    key={eventKey}
                                    className="group flex items-center gap-4 px-5 py-3.5 transition-[background-color,padding] duration-200 hover:bg-zinc-800/40 hover:pl-6"
                                    data-testid={`activity-event-${event.kind.toLowerCase()}-${idx}`}
                                    data-event-kind={event.kind.toLowerCase()}
                                >
                                    {/* Thumbnail */}
                                    <div className="relative flex h-12 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/10 bg-zinc-900 shadow-[0_0_12px_rgba(0,0,0,0.45)] transition-[transform,border-color] duration-200 group-hover:scale-105 group-hover:border-[rgba(var(--theme-primary-rgb),0.5)]">
                                        {event.game.cover_url ? (
                                            <Image
                                                src={event.game.cover_url}
                                                alt={event.game.title}
                                                fill
                                                sizes="36px"
                                                className="object-cover"
                                            />
                                        ) : (
                                            <Gamepad2 className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                                        )}
                                    </div>

                                    {/* Event type icon */}
                                    <EventIcon kind={event.kind} />

                                    {/* Description */}
                                    <div className="min-w-0 flex-1 pl-1">
                                        <EventDescription event={event} />
                                    </div>

                                    {/* Date */}
                                    <span className="flex-shrink-0 text-xs font-black tracking-widest text-zinc-400 uppercase tabular-nums transition-colors group-hover:text-zinc-200">
                                        {formatDate(event.date)}
                                    </span>
                                </div>
                            );
                        });
                    })()}
                </div>
            )}

            {/* Footer Humorous Subtext */}
            <div className="relative z-10 border-t border-white/5 bg-zinc-950/40 px-5 py-3 text-center backdrop-blur-sm">
                <p className="text-xs font-bold tracking-widest text-zinc-400 uppercase">
                    Nenhuma artrose foi prejudicada na atualização deste feed.
                </p>
            </div>
        </div>
    );
}
