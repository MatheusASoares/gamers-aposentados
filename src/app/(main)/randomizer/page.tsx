import { Metadata } from "next";
import { RandomizerClient } from "@/components/game/RandomizerClient";
import { PersonalQuestHub } from "@/components/game/PersonalQuestHub";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getActiveGuild } from "@/app/lib/guild-actions";

export const metadata: Metadata = {
    title: "Randomizer | Gamers Aposentados",
    description: "Sorteie o próximo jogo do seu backlog proporcionalmente entre os membros da guilda.",
};

export default async function RandomizerPage() {
    const session = await auth();

    if (!session?.user?.id) {
        redirect("/login");
    }

    const activeGuild = await getActiveGuild();
    const isGuildActiveMember = Boolean(
        activeGuild &&
            activeGuild.myIsActive &&
            activeGuild.members.some((m) => m.userId === session.user.id && m.isActive),
    );

    const canAddGames = isGuildActiveMember;
    const isLeader = Boolean(isGuildActiveMember && activeGuild?.myRole === "LEADER");

    return (
        <section aria-label="Randomizer e Quests" className="w-full">
            <div className="mx-auto max-w-[1920px] px-4 sm:px-6 py-6 md:px-8 lg:px-12">
                {!canAddGames ? (
                    <PersonalQuestHub
                        currentUserId={session.user.id}
                        currentUserName={session.user.name || session.user.username || "Jogador"}
                    />
                ) : (
                    <RandomizerClient
                        currentUserId={session.user.id}
                        currentUserName={session.user.name || session.user.username || "Jogador"}
                        currentUserEmail={session.user.email || ""}
                        canAddGames={canAddGames}
                        isLeader={isLeader}
                        activeGuild={
                            activeGuild
                                ? {
                                      id: activeGuild.id,
                                      name: activeGuild.name,
                                      level: activeGuild.level,
                                      myRole: activeGuild.myRole,
                                      myIsActive: activeGuild.myIsActive,
                                      questMode: activeGuild.questMode,
                                      mainQuestNominations: activeGuild.mainQuestNominations,
                                      sideQuestNominations: activeGuild.sideQuestNominations,
                                      activeMembers: activeGuild.members
                                          .filter((m) => m.isActive)
                                          .map((m) => ({
                                              id: m.id,
                                              userId: m.userId,
                                              name: m.name,
                                              role: m.role,
                                          })),
                                  }
                                : null
                        }
                    />
                )}
            </div>
        </section>
    );
}
