import type { Metadata } from "next";
import { auth } from "@/auth";
import { getActiveGuild } from "@/app/lib/guild-actions";
import {
    getChallengeableMembers,
    getMyBuildChallenges,
    getMySavedBuilds,
    getSharedBuildByCode,
} from "@/app/lib/builds-lottery-actions";
import { BuildsLotteryClient } from "@/components/builds-lottery/BuildsLotteryClient";
import { getGameCatalog } from "@/data/builds-lottery/registry";

export const metadata: Metadata = {
    title: "Builds Lottery | Gamers Aposentados",
    description:
        "Gerador anti-meta de sementes de builds para Diablo IV, Path of Exile 2, Last Epoch, Titan Quest 2 e No Rest for the Wicked.",
};

interface BuildsLotteryPageProps {
    searchParams: Promise<{
        game?: string;
        share?: string;
    }>;
}

export default async function BuildsLotteryPage({ searchParams }: BuildsLotteryPageProps) {
    const resolvedSearch = await searchParams;
    const session = await auth();
    const isAuthenticated = Boolean(session?.user?.id);

    const sharedPreview = resolvedSearch.share
        ? await getSharedBuildByCode(resolvedSearch.share)
        : null;

    const initialCatalog = getGameCatalog(
        sharedPreview?.snapshot.gameId ?? resolvedSearch.game,
    );

    const activeGuild = isAuthenticated ? await getActiveGuild() : null;

    const [savedRes, challengesRes, members] = isAuthenticated
        ? await Promise.all([
              getMySavedBuilds(),
              getMyBuildChallenges(),
              getChallengeableMembers(activeGuild?.id),
          ])
        : [
              { builds: [], dbReady: true },
              { received: [], sent: [], dbReady: true },
              [],
          ];

    return (
        <main className="w-full">
            <div className="mx-auto max-w-[1920px] px-4 sm:px-6 py-6 md:px-8 lg:px-12">
                <BuildsLotteryClient
                    initialGameId={initialCatalog.gameId}
                    isAuthenticated={isAuthenticated}
                    activeGuildId={activeGuild?.id ?? null}
                    activeGuildName={activeGuild?.name ?? null}
                    initialSavedBuilds={savedRes.builds}
                    initialReceivedChallenges={challengesRes.received}
                    initialSentChallenges={challengesRes.sent}
                    dbReady={savedRes.dbReady && challengesRes.dbReady}
                    challengeableMembers={members}
                    sharedPreview={sharedPreview}
                />
            </div>
        </main>
    );
}
