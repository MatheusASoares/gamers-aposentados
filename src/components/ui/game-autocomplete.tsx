"use client";

import { useState, useEffect, useRef, useId, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Search, Loader2, Gamepad2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import Image from "next/image";

export interface GameSearchResult {
    id: string;
    nome: string;
    imageUrl: string;
    tempoMainStory?: number;
    tempoCompletionist?: number;
}

interface GameAutocompleteProps {
    onSelect: (game: GameSearchResult) => void;
    onCancel?: () => void;
    placeholder?: string;
    autoFocus?: boolean;
}

export function GameAutocomplete({
    onSelect,
    onCancel,
    placeholder = "Buscar jogo no IGDB…",
    autoFocus = false,
}: GameAutocompleteProps) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<GameSearchResult[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const listboxId = useId();

    // Debounce search with AbortController to avoid race conditions and post-unmount updates
    useEffect(() => {
        const controller = new AbortController();
        const timeoutId = setTimeout(async () => {
            if (query.trim().length > 2) {
                if (controller.signal.aborted) return;
                setIsLoading(true);
                try {
                    const response = await fetch("/api/igdb", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ query: query.trim() }),
                        signal: controller.signal,
                    });
                    if (controller.signal.aborted) return;
                    if (!response.ok) {
                        setResults([]);
                        setIsOpen(false);
                        setActiveIndex(-1);
                        return;
                    }
                    const data = await response.json();
                    if (controller.signal.aborted) return;
                    const list = Array.isArray(data) ? data : [];
                    setResults(list);
                    setIsOpen(list.length > 0);
                    setActiveIndex(list.length > 0 ? 0 : -1);
                } catch (error) {
                    if (
                        controller.signal.aborted ||
                        (error instanceof DOMException && error.name === "AbortError")
                    ) {
                        return;
                    }
                    console.error("IGDB Route fetch error:", error);
                    setResults([]);
                    setIsOpen(false);
                    setActiveIndex(-1);
                } finally {
                    if (!controller.signal.aborted) {
                        setIsLoading(false);
                    }
                }
            } else {
                setResults([]);
                setIsOpen(false);
                setActiveIndex(-1);
            }
        }, 400);

        return () => {
            clearTimeout(timeoutId);
            controller.abort();
        };
    }, [query]);

    const handleSelect = (game: GameSearchResult) => {
        setIsOpen(false);
        setResults([]);
        setQuery("");
        setActiveIndex(-1);
        onSelect(game);
    };

    const handleCancel = () => {
        setIsOpen(false);
        setResults([]);
        setQuery("");
        setActiveIndex(-1);
        onCancel?.();
    };

    const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
        if (!isOpen || results.length === 0) return;

        if (event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex((prev) => (prev + 1) % results.length);
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
        } else if (event.key === "Enter" && activeIndex >= 0 && results[activeIndex]) {
            event.preventDefault();
            handleSelect(results[activeIndex]);
        }
    };

    // Armazena a callback em um ref para evitar re-binding do listener de clique
    const handleCancelRef = useRef(handleCancel);
    useEffect(() => {
        handleCancelRef.current = handleCancel;
    });

    // Handle click outside & escape key
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false);
                if (onCancel) {
                    handleCancelRef.current();
                }
            }
        }

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setIsOpen(false);
                handleCancelRef.current();
            }
        }

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [onCancel]);

    const activeOptionId =
        isOpen && activeIndex >= 0 && results[activeIndex]
            ? `${listboxId}-option-${activeIndex}`
            : undefined;

    return (
        <div ref={wrapperRef} className="relative z-50 w-full">
            <div className="flex w-full items-center gap-2">
                <div className="relative flex-1 min-w-0">
                    <Search
                        aria-hidden="true"
                        className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                    />
                    <Input
                        autoFocus={autoFocus}
                        role="combobox"
                        aria-expanded={isOpen && results.length > 0}
                        aria-controls={listboxId}
                        aria-autocomplete="list"
                        aria-activedescendant={activeOptionId}
                        aria-label="Buscar jogo no banco de dados IGDB"
                        placeholder={placeholder}
                        className="focus-visible:ring-primary focus-visible:border-primary w-full rounded-xl border-white/10 bg-zinc-900/80 py-6 pr-10 pl-9 text-white placeholder:text-zinc-500"
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            if (e.target.value.trim().length > 2 && results.length > 0) {
                                setIsOpen(true);
                            }
                        }}
                        onKeyDown={handleInputKeyDown}
                        onFocus={() => {
                            if (results.length > 0) {
                                setIsOpen(true);
                            }
                        }}
                    />
                    {isLoading ? (
                        <Loader2
                            aria-hidden="true"
                            className="text-primary absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin motion-reduce:animate-none"
                        />
                    ) : query.length > 0 ? (
                        <button
                            type="button"
                            aria-label="Limpar busca"
                            onClick={() => {
                                setQuery("");
                                setResults([]);
                                setIsOpen(false);
                                setActiveIndex(-1);
                            }}
                            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                    ) : null}
                </div>
                {onCancel && (
                    <button
                        type="button"
                        onClick={handleCancel}
                        className="min-h-11 shrink-0 rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wider text-zinc-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                        Cancelar
                    </button>
                )}
            </div>

            {isOpen && results.length > 0 && (
                <div
                    id={listboxId}
                    role="listbox"
                    aria-label="Resultados da busca IGDB"
                    className="custom-scrollbar absolute top-full right-0 left-0 z-50 mt-2 max-h-60 sm:max-h-80 overflow-hidden overflow-y-auto overscroll-contain rounded-xl border border-theme bg-theme-card shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 motion-reduce:animate-none"
                >
                    <div className="flex flex-col gap-1 p-2">
                        {results.map((game, idx) => {
                            const isActive = idx === activeIndex;
                            return (
                                <button
                                    key={game.id}
                                    id={`${listboxId}-option-${idx}`}
                                    type="button"
                                    role="option"
                                    aria-selected={isActive}
                                    onMouseEnter={() => setActiveIndex(idx)}
                                    onClick={() => handleSelect(game)}
                                    className={cn(
                                        "group flex min-h-11 w-full items-center gap-3 sm:gap-4 rounded-lg p-2 text-left transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:bg-white/15",
                                        isActive && "bg-white/10",
                                    )}
                                >
                                    <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded bg-zinc-800 md:size-12 border border-white/5">
                                        {game.imageUrl ? (
                                            <Image
                                                src={game.imageUrl}
                                                alt={game.nome}
                                                fill
                                                unoptimized
                                                className="object-cover transition-transform group-hover:scale-110"
                                            />
                                        ) : (
                                            <Gamepad2 aria-hidden="true" className="h-5 w-5 text-zinc-600" />
                                        )}
                                    </div>
                                    <div className="flex min-w-0 flex-1 flex-col">
                                        <span className="truncate text-sm font-bold text-white group-hover:text-primary transition-colors">
                                            {game.nome}
                                        </span>
                                        {(game.tempoMainStory || game.tempoCompletionist) && (
                                            <span className="text-xs text-zinc-400 font-mono tabular-nums">
                                                {game.tempoMainStory ? `${game.tempoMainStory}h main` : ""}
                                                {game.tempoMainStory && game.tempoCompletionist ? " • " : ""}
                                                {game.tempoCompletionist ? `${game.tempoCompletionist}h 100%` : ""}
                                            </span>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
