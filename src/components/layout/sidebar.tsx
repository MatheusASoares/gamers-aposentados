"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    LayoutDashboard,
    History,
    Dices,
    LogOut,
    Map,
    Scroll,
    Trophy,
    Scale,
    Shield,
    WandSparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { handleSignOut } from "@/app/lib/actions";

import { useSession } from "next-auth/react";
import { AppLogo } from "@/components/layout/app-logo";
import { useTheme } from "@/components/providers";

interface SidebarProps {
    className?: string;
}

export function Sidebar({ className }: SidebarProps) {
    const pathname = usePathname();
    const { data: session } = useSession();
    const { theme } = useTheme();
    const equippedTheme = theme || session?.user?.equipped_theme || "cyberpunk";

    const isActive = (path: string) => {
        if (path === "/") return pathname === "/";
        return pathname.startsWith(path);
    };

    return (
        <div
            className={cn(
                "group relative flex min-h-screen w-64 flex-col border-r border-theme bg-theme-card/95 backdrop-blur-xl pb-12 shadow-2xl transition-colors duration-500",
                className,
            )}
        >
            {/* Background effects */}
            <div className="absolute inset-0 z-0 bg-gradient-to-b from-transparent via-black/30 to-black/60" />
            <div
                className="pointer-events-none absolute inset-0 z-0 opacity-[0.03] mix-blend-overlay"
                style={{ backgroundImage: "url('/noise.svg')" }}
            />

            <div className="relative z-10 space-y-4 py-8">
                {/* DYNAMIC THEMED LOGO */}
                <AppLogo theme={equippedTheme} variant="sidebar" />

                <div className="mt-4 px-4 py-2">
                    <nav className="space-y-1.5">
                        {/* 1. Hub / Overview */}
                        <Button
                            asChild
                            variant="ghost"
                            className={cn(
                                "h-11 w-full justify-start gap-3 rounded-xl px-3 text-xs font-bold tracking-wide uppercase transition-[padding,background-color,color,border-color] duration-300 overflow-hidden",
                                isActive("/")
                                    ? "border border-theme-primary bg-theme-primary/15 text-theme-primary theme-glow"
                                    : "text-zinc-500 hover:bg-zinc-800/40 hover:pl-4 hover:text-zinc-300",
                            )}
                        >
                            <Link href="/" aria-current={isActive("/") ? "page" : undefined}>
                                <LayoutDashboard aria-hidden="true" className={cn("h-4.5 w-4.5 shrink-0 transition-colors", isActive("/") ? "text-theme-primary drop-shadow-[0_0_8px_var(--theme-glow)]" : "text-cyan-400")} />
                                <span className="truncate">Dashboard</span>
                            </Link>
                        </Button>

                        {/* 2. Active Quests & Backlog */}
                        <Button
                            asChild
                            variant="ghost"
                            className={cn(
                                "h-11 w-full justify-start gap-3 rounded-xl px-3 text-xs font-bold tracking-wide uppercase transition-[padding,background-color,color,border-color] duration-300 overflow-hidden",
                                isActive("/quests")
                                    ? "border border-theme-primary bg-theme-primary/15 text-theme-primary theme-glow"
                                    : "text-zinc-500 hover:bg-zinc-800/40 hover:pl-4 hover:text-zinc-300",
                            )}
                        >
                            <Link href="/quests" aria-current={isActive("/quests") ? "page" : undefined}>
                                <Map aria-hidden="true" className={cn("h-4.5 w-4.5 shrink-0 transition-colors", isActive("/quests") ? "text-theme-primary drop-shadow-[0_0_8px_var(--theme-glow)]" : "text-emerald-400")} />
                                <span className="truncate">Quest Log</span>
                            </Link>
                        </Button>

                        {/* 3. Guild Headquarters */}
                        <Button
                            asChild
                            variant="ghost"
                            className={cn(
                                "h-11 w-full justify-start gap-3 rounded-xl px-3 text-xs font-bold tracking-wide uppercase transition-[padding,background-color,color,border-color] duration-300 overflow-hidden",
                                isActive("/guild")
                                    ? "border border-theme-primary bg-theme-primary/15 text-theme-primary theme-glow"
                                    : "text-zinc-500 hover:bg-zinc-800/40 hover:pl-4 hover:text-zinc-300",
                            )}
                        >
                            <Link href="/guild" aria-current={isActive("/guild") ? "page" : undefined}>
                                <Shield aria-hidden="true" className={cn("h-4.5 w-4.5 shrink-0 transition-colors", isActive("/guild") ? "text-theme-primary drop-shadow-[0_0_8px_var(--theme-glow)]" : "text-theme-primary/80")} />
                                <span className="truncate">Guild HQ</span>
                            </Link>
                        </Button>

                        {/* 4. AI Campaign Contracts & Notice Board */}
                        <Button
                            asChild
                            variant="ghost"
                            className={cn(
                                "h-11 w-full justify-start gap-3 rounded-xl px-3 text-xs font-bold tracking-wide uppercase transition-[padding,background-color,color,border-color] duration-300 overflow-hidden",
                                isActive("/board")
                                    ? "border border-theme-primary bg-theme-primary/15 text-theme-primary theme-glow"
                                    : "text-zinc-500 hover:bg-zinc-800/40 hover:pl-4 hover:text-zinc-300",
                            )}
                        >
                            <Link href="/board" aria-current={isActive("/board") ? "page" : undefined}>
                                <Scroll aria-hidden="true" className={cn("h-4.5 w-4.5 shrink-0 transition-colors", isActive("/board") ? "text-theme-primary drop-shadow-[0_0_8px_var(--theme-glow)]" : "text-rose-400")} />
                                <span className="truncate">Notice Board</span>
                            </Link>
                        </Button>

                        {/* 5. Randomizer / Selection Cycle */}
                        <Button
                            asChild
                            variant="ghost"
                            className={cn(
                                "h-11 w-full justify-start gap-3 rounded-xl px-3 text-xs font-bold tracking-wide uppercase transition-[padding,background-color,color,border-color] duration-300 overflow-hidden",
                                isActive("/randomizer")
                                    ? "border border-theme-primary bg-theme-primary/15 text-theme-primary theme-glow"
                                    : "text-zinc-500 hover:bg-zinc-800/40 hover:pl-4 hover:text-zinc-300",
                            )}
                        >
                            <Link href="/randomizer" aria-current={isActive("/randomizer") ? "page" : undefined}>
                                <Dices aria-hidden="true" className={cn("h-4.5 w-4.5 shrink-0 transition-colors", isActive("/randomizer") ? "text-theme-primary drop-shadow-[0_0_8px_var(--theme-glow)]" : "text-fuchsia-400")} />
                                <span className="truncate">Randomizer</span>
                            </Link>
                        </Button>

                        {/* 5b. Builds Lottery / ARPG Seed Generator */}
                        <Button
                            asChild
                            variant="ghost"
                            className={cn(
                                "h-11 w-full justify-start gap-3 rounded-xl px-3 text-xs font-bold tracking-wide uppercase transition-[padding,background-color,color,border-color] duration-300 overflow-hidden",
                                isActive("/builds-lottery")
                                    ? "border border-theme-primary bg-theme-primary/15 text-theme-primary theme-glow"
                                    : "text-zinc-500 hover:bg-zinc-800/40 hover:pl-4 hover:text-zinc-300",
                            )}
                        >
                            <Link href="/builds-lottery" aria-current={isActive("/builds-lottery") ? "page" : undefined}>
                                <WandSparkles aria-hidden="true" className={cn("h-4.5 w-4.5 shrink-0 transition-colors", isActive("/builds-lottery") ? "text-theme-primary drop-shadow-[0_0_8px_var(--theme-glow)]" : "text-purple-400")} />
                                <span className="truncate">Builds Lottery</span>
                            </Link>
                        </Button>

                        {/* 6. Post-Game Reviews & Ratings */}
                        <Button
                            asChild
                            variant="ghost"
                            className={cn(
                                "h-11 w-full justify-start gap-3 rounded-xl px-3 text-xs font-bold tracking-wide uppercase transition-[padding,background-color,color,border-color] duration-300 overflow-hidden",
                                isActive("/reviews")
                                    ? "border border-theme-primary bg-theme-primary/15 text-theme-primary theme-glow"
                                    : "text-zinc-500 hover:bg-zinc-800/40 hover:pl-4 hover:text-zinc-300",
                            )}
                        >
                            <Link href="/reviews" aria-current={isActive("/reviews") ? "page" : undefined}>
                                <History aria-hidden="true" className={cn("h-4.5 w-4.5 shrink-0 transition-colors", isActive("/reviews") ? "text-theme-primary drop-shadow-[0_0_8px_var(--theme-glow)]" : "text-indigo-400")} />
                                <span className="truncate">Reviews</span>
                            </Link>
                        </Button>

                        {/* 7. Personal Profile & Level Progression */}
                        <Button
                            asChild
                            variant="ghost"
                            className={cn(
                                "h-11 w-full justify-start gap-3 rounded-xl px-3 text-xs font-bold tracking-wide uppercase transition-[padding,background-color,color,border-color] duration-300 overflow-hidden",
                                isActive("/profile")
                                    ? "border border-theme-primary bg-theme-primary/15 text-theme-primary theme-glow"
                                    : "text-zinc-500 hover:bg-zinc-800/40 hover:pl-4 hover:text-zinc-300",
                            )}
                        >
                            <Link href="/profile" aria-current={isActive("/profile") ? "page" : undefined}>
                                <Trophy aria-hidden="true" className={cn("h-4.5 w-4.5 shrink-0 transition-colors", isActive("/profile") ? "text-theme-primary drop-shadow-[0_0_8px_var(--theme-glow)]" : "text-amber-400")} />
                                <span className="truncate">Hall of Fame</span>
                            </Link>
                        </Button>

                        {/* 8. Deals & Wishlist */}
                        <Button
                            asChild
                            variant="ghost"
                            className={cn(
                                "h-11 w-full justify-start gap-3 rounded-xl px-3 text-xs font-bold tracking-wide uppercase transition-[padding,background-color,color,border-color] duration-300 overflow-hidden",
                                isActive("/deals")
                                    ? "border border-theme-primary bg-theme-primary/15 text-theme-primary theme-glow"
                                    : "text-zinc-500 hover:bg-zinc-800/40 hover:pl-4 hover:text-zinc-300",
                            )}
                        >
                            <Link href="/deals" aria-current={isActive("/deals") ? "page" : undefined}>
                                <Scale aria-hidden="true" className={cn("h-4.5 w-4.5 shrink-0 transition-colors", isActive("/deals") ? "text-theme-primary drop-shadow-[0_0_8px_var(--theme-glow)]" : "text-emerald-400")} />
                                <span className="truncate">Deals Tracker</span>
                            </Link>
                        </Button>
                    </nav>
                </div>
            </div>

            {session?.user && (
                <div className="relative z-10 mt-auto space-y-1 border-t border-theme bg-black/40 px-3.5 py-4 backdrop-blur-sm">
                    <form action={handleSignOut}>
                        <Button
                            variant="ghost"
                            className="h-11 w-full justify-start gap-3 rounded-xl px-3 text-xs font-bold tracking-wide text-red-500 uppercase transition-[background-color,color,border-color] duration-300 hover:border hover:border-red-500/20 hover:bg-red-500/10 hover:text-red-400 hover:shadow-[0_0_15px_rgba(239,68,68,0.15)] overflow-hidden"
                        >
                            <LogOut aria-hidden="true" className="h-4.5 w-4.5 shrink-0" />
                            <span className="truncate">Logout</span>
                        </Button>
                    </form>
                </div>
            )}
        </div>
    );
}
