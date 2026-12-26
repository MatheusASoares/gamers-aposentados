"use client";

import { useEffect, useRef, useState } from "react";
import {
    Shield,
    ChevronDown,
    Plus,
    Link2,
    Check,
    Landmark,
    Crown,
    Swords,
    X,
} from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type GuildSummaryDTO, switchActiveGuild } from "@/app/lib/guild-actions";
import { resolveGuildCosmetic } from "@/lib/constants/guild-rewards";
import { CreateGuildModal } from "./CreateGuildModal";
import { JoinGuildModal } from "./JoinGuildModal";
import { GuildStatusBanner } from "./GuildStatusBanner";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface GuildSwitcherProps {
    activeGuild: GuildSummaryDTO | null;
    userGuilds: GuildSummaryDTO[];
}

export function GuildSwitcher({ activeGuild, userGuilds }: GuildSwitcherProps) {
    const router = useRouter();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isJoinOpen, setIsJoinOpen] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isSwitching, setIsSwitching] = useState(false);
    const [switchError, setSwitchError] = useState<string | null>(null);
    const [switchSuccess, setSwitchSuccess] = useState<string | null>(null);
    const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (successTimerRef.current) clearTimeout(successTimerRef.current);
        };
    }, []);

    const handleOpenJoinModal = () => {
        setIsMenuOpen(false);
        window.requestAnimationFrame(() => {
            setIsJoinOpen(true);
        });
    };

    const handleOpenCreateModal = () => {
        setIsMenuOpen(false);
        window.requestAnimationFrame(() => {
            setIsCreateOpen(true);
        });
    };

    const emblemReward = activeGuild
        ? resolveGuildCosmetic("EMBLEM", activeGuild.equippedEmblem, {
              guildLevel: activeGuild.level,
              fallbackToUnlocked: true,
          })
        : null;

    const emblemAssetUrl =
        emblemReward?.assetUrl ||
        (activeGuild?.equippedEmblem?.startsWith("/") ? activeGuild.equippedEmblem : null);

    const handleSwitch = async (guildId: string) => {
        if (activeGuild?.id === guildId) return;
        setSwitchError(null);
        setSwitchSuccess(null);
        setIsSwitching(true);
        try {
            const res = await switchActiveGuild(guildId);
            if (!res.success) {
                setSwitchError(res.error || "Não foi possível trocar de guilda.");
                return;
            }
            if (successTimerRef.current) clearTimeout(successTimerRef.current);
            setSwitchSuccess("Guilda ativa alterada.");
            successTimerRef.current = setTimeout(() => setSwitchSuccess(null), 3500);
            router.refresh();
        } catch {
            setSwitchError("Falha na comunicação com o servidor ao trocar de guilda.");
        } finally {
            setIsSwitching(false);
        }
    };

    return (
        <>
            <div className="relative w-full max-w-[200px] sm:max-w-[280px] md:max-w-[340px]">
                <DropdownMenu
                    open={isMenuOpen}
                    onOpenChange={(open) => {
                        setIsMenuOpen(open);
                        if (open) setSwitchError(null);
                    }}
                >
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            disabled={isSwitching}
                            aria-busy={isSwitching}
                            className={cn(
                                "group flex min-h-11 sm:min-h-10 items-center justify-between gap-2 sm:gap-2.5 rounded-xl border border-white/10 bg-theme-card/90 px-2.5 sm:px-3.5 py-1.5 backdrop-blur-md transition-[border-color,background-color,transform] hover:border-theme-primary/60 hover:bg-theme-card active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 shadow-lg w-full",
                                activeGuild ? "shadow-[0_0_20px_rgba(0,0,0,0.6)]" : "border-dashed border-zinc-700 text-zinc-400"
                            )}
                            title="Alternar Guilda Ativa"
                        >
                        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                            {/* Miniature Guild Emblem Crest Box */}
                            <div className="relative flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg border border-theme-primary/40 bg-theme-card text-theme-primary shadow-[0_0_10px_var(--theme-glow)] overflow-hidden">
                                {emblemAssetUrl ? (
                                    <Image
                                        src={emblemAssetUrl}
                                        alt="Brasão da Guilda"
                                        fill
                                        unoptimized
                                        sizes="28px"
                                        className="object-contain p-0.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
                                    />
                                ) : (
                                    <Shield className="h-3.5 w-3.5 sm:h-4 sm:w-4 drop-shadow-[0_0_8px_var(--theme-glow)]" />
                                )}
                            </div>

                            {activeGuild ? (
                                <div className="flex flex-col items-start text-left min-w-0 flex-1">
                                    <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-white truncate max-w-full">
                                        {activeGuild.name}
                                    </span>
                                    <span className="hidden sm:flex text-xs font-bold text-zinc-300 uppercase tracking-wider items-center gap-1.5 mt-0.5 min-w-0 max-w-full tabular-nums">
                                        {activeGuild.myRole === "LEADER" ? (
                                            <span className="shrink-0 text-amber-400 font-black flex items-center gap-1">
                                                <Crown aria-hidden="true" className="h-3 w-3 inline" /> Líder
                                            </span>
                                        ) : (
                                            <span className="shrink-0 text-cyan-400 font-bold flex items-center gap-1">
                                                <Swords aria-hidden="true" className="h-3 w-3 inline" /> Membro
                                            </span>
                                        )}
                                        <span className="shrink-0 text-zinc-500" aria-hidden="true">•</span>
                                        <span className="truncate">{activeGuild.memberCount} {activeGuild.memberCount === 1 ? "membro" : "membros"}</span>
                                    </span>
                                </div>
                            ) : (
                                <span className="text-xs sm:text-sm font-bold text-zinc-300 uppercase tracking-wider truncate">
                                    Criar / Entrar
                                </span>
                            )}
                        </div>

                        <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-zinc-400 ml-1 transition-transform group-data-[state=open]:rotate-180" />
                    </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                    align="center"
                    sideOffset={8}
                    className="w-[calc(100vw-24px)] max-w-sm border border-theme bg-theme-card p-2.5 backdrop-blur-2xl shadow-[0_10px_40px_rgba(0,0,0,0.9),0_0_25px_var(--theme-glow)] z-[45] rounded-2xl animate-fade-in"
                >
                    <DropdownMenuLabel className="px-3 py-2 text-xs font-black uppercase tracking-widest text-zinc-400 flex items-center justify-between">
                        <span>Minhas Guildas</span>
                        <span className="font-mono text-amber-400 font-bold tabular-nums">({userGuilds.length})</span>
                    </DropdownMenuLabel>

                    <div className="max-h-64 overflow-y-auto space-y-1.5 p-1">
                        {userGuilds.map((g) => {
                            const isCurrent = g.id === activeGuild?.id;
                            return (
                                <DropdownMenuItem
                                    key={g.id}
                                    onClick={() => handleSwitch(g.id)}
                                    className={cn(
                                        "flex min-h-11 sm:min-h-10 items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 cursor-pointer transition-colors",
                                        isCurrent
                                            ? "bg-theme-primary/20 border border-theme-primary/50 text-white font-bold shadow-[0_0_15px_var(--theme-glow)]"
                                            : "text-zinc-300 hover:bg-theme-primary/10 hover:text-white"
                                    )}
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className={cn(
                                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                                            isCurrent ? "border-theme-primary bg-theme-primary/20 text-theme-primary" : "border-zinc-800 bg-zinc-900 text-zinc-400"
                                        )}>
                                            <Shield aria-hidden="true" className="h-4 w-4" />
                                        </div>
                                        <div className="flex flex-col min-w-0">
                                            <span className="text-xs sm:text-sm font-black uppercase truncate">{g.name}</span>
                                            <span className="text-xs text-zinc-400 font-mono flex items-center gap-1 tabular-nums">
                                                <span className="text-amber-400 font-bold">Nv {g.level}</span> • {g.memberCount} membros {g.myRole === "LEADER" && "• Líder"}
                                            </span>
                                        </div>
                                    </div>
                                    {isCurrent && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-cyan-400 font-black" />}
                                </DropdownMenuItem>
                            );
                        })}
                    </div>

                    <DropdownMenuSeparator className="bg-zinc-800/80 my-1.5" />

                    {/* Quick Access to Guild HQ */}
                    {activeGuild && (
                        <DropdownMenuItem asChild>
                            <Link
                                href="/guild"
                                className="flex min-h-11 sm:min-h-9 items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-theme-primary hover:bg-theme-primary/15 hover:text-white transition-colors cursor-pointer"
                            >
                                <Landmark aria-hidden="true" className="h-4 w-4" />
                                <span>Acessar Sede da Guilda</span>
                            </Link>
                        </DropdownMenuItem>
                    )}

                    {/* Action buttons to Join / Create */}
                    <div className="grid grid-cols-2 gap-1.5 p-1 pt-1.5 border-t border-zinc-800/80 mt-1">
                        <button
                            type="button"
                            onClick={handleOpenJoinModal}
                            className="flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs font-bold text-zinc-300 hover:border-theme-primary hover:text-white transition-[border-color,color,transform] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <Link2 aria-hidden="true" className="h-3.5 w-3.5 text-cyan-400" />
                            Entrar
                        </button>
                        <button
                            type="button"
                            onClick={handleOpenCreateModal}
                            className="flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-xl border border-theme-primary/50 bg-theme-primary/20 px-2.5 py-2 text-xs font-black uppercase text-theme-primary hover:bg-theme-primary/30 hover:text-white transition-[background-color,color,transform] active:scale-95 shadow-[0_0_12px_var(--theme-glow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                            Criar
                        </button>
                    </div>
                </DropdownMenuContent>
            </DropdownMenu>

            {switchSuccess && !switchError && (
                <GuildStatusBanner
                    message={switchSuccess}
                    onDismiss={() => setSwitchSuccess(null)}
                    dismissLabel="Fechar aviso de troca de guilda"
                    className="absolute top-full left-1/2 -translate-x-1/2 md:left-0 md:translate-x-0 mt-2 z-[45] w-[min(90vw,20rem)] bg-zinc-950/95 backdrop-blur-xl"
                />
            )}

            {switchError && (
                <div
                    role="alert"
                    className="absolute top-full left-1/2 -translate-x-1/2 md:left-0 md:translate-x-0 mt-2 z-[45] flex w-[min(90vw,20rem)] items-center justify-between gap-2.5 rounded-xl border border-rose-500/50 bg-zinc-950/95 px-3.5 py-2.5 text-xs font-bold text-rose-300 shadow-[0_10px_30px_rgba(0,0,0,0.85)] backdrop-blur-xl"
                >
                    <span className="min-w-0 break-words">{switchError}</span>
                    <button
                        type="button"
                        onClick={() => setSwitchError(null)}
                        aria-label="Fechar aviso de erro ao trocar de guilda"
                        className="flex h-11 w-11 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/20 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                    >
                        <X aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                </div>
            )}
            </div>

            {/* Modals */}
            <CreateGuildModal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
            />
            <JoinGuildModal
                isOpen={isJoinOpen}
                onClose={() => setIsJoinOpen(false)}
            />
        </>
    );
}
