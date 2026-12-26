import { auth } from "@/auth";
import { cookies } from "next/headers";
import { Breadcrumbs } from "./breadcrumbs";
import { AuthButtons } from "./auth-buttons";
import { AppLogo } from "./app-logo";
import { GuildSwitcher } from "@/components/guild/GuildSwitcher";
import { getActiveGuild, getUserGuilds } from "@/app/lib/guild-actions";

export async function Header() {
    const session = await auth();
    const user = session?.user;
    const cookieStore = await cookies();
    const equippedTheme = cookieStore.get("gp_theme")?.value || session?.user?.equipped_theme || "cyberpunk";

    const [activeGuild, userGuilds] = user
        ? await Promise.all([getActiveGuild(), getUserGuilds()])
        : [null, []];

    return (
        <header className="sticky top-0 z-40 flex w-full flex-col border-b border-theme bg-theme-card/95 backdrop-blur-md transition-colors duration-400 select-none pt-[env(safe-area-inset-top,0px)]">
            <div className="flex h-16 w-full items-center justify-between px-3 sm:px-4 md:px-6 gap-2">
                {/* Left: Compact Logo (mobile) / Breadcrumbs (desktop) + Single Responsive GuildSwitcher */}
                <div className="flex flex-1 md:flex-initial items-center gap-2 md:gap-4 min-w-0">
                    <div className="shrink-0 md:hidden">
                        <AppLogo theme={equippedTheme} variant="compact" />
                    </div>
                    <div className="hidden md:flex items-center min-w-0">
                        <Breadcrumbs />
                    </div>
                    {user && (
                        <div className="flex-1 md:flex-initial min-w-0 flex items-center justify-center md:justify-start px-1 md:px-0 md:border-l md:border-zinc-800/80 md:pl-4">
                            <GuildSwitcher activeGuild={activeGuild} userGuilds={userGuilds} />
                        </div>
                    )}
                </div>

                {/* Right Controls: User Profile / Auth */}
                <div className="flex shrink-0 items-center gap-2 md:gap-4">
                    <AuthButtons user={user} />
                </div>
            </div>
        </header>
    );
}
