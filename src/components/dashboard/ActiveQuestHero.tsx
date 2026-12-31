"use client";

import {
    QuestHeroCard,
    type QuestHeroPool,
    type QuestHeroProgress,
} from "@/components/dashboard/QuestHeroCard";

interface ActiveQuestHeroProps {
    progress: QuestHeroProgress | null;
    activePool?: QuestHeroPool | null;
}

export function ActiveQuestHero({ progress, activePool }: ActiveQuestHeroProps) {
    return <QuestHeroCard variant="MAIN" progress={progress} activePool={activePool} />;
}
