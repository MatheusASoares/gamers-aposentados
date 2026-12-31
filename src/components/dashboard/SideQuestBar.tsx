"use client";

import {
    QuestHeroCard,
    type QuestHeroPool,
    type QuestHeroProgress,
} from "@/components/dashboard/QuestHeroCard";

interface SideQuestBarProps {
    progress: QuestHeroProgress | null;
    activePool?: QuestHeroPool | null;
}

export function SideQuestBar({ progress, activePool }: SideQuestBarProps) {
    return <QuestHeroCard variant="SIDE" progress={progress} activePool={activePool} />;
}
