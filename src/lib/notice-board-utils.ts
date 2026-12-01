export interface ContractProgressSummary {
    progress_percentage: number;
    user_progresses?: Array<{
        user_id: string;
        status: string;
    }>;
}

/**
 * Calculates cumulative campaign progress percentage from completed contracts.
 * Each contract stores its cumulative milestone percentage (e.g. 25, 50, 75, 100),
 * so progress is the highest completed milestone rather than the sum of milestones.
 */
export function calculateCampaignProgressPercentage(
    contracts: ContractProgressSummary[],
    currentUserId?: string,
): number {
    if (!contracts || contracts.length === 0) return 0;

    const maxCompleted = contracts.reduce((maxPct, contract) => {
        const progresses = contract.user_progresses;
        if (!progresses || progresses.length === 0) return maxPct;

        const userProgress = currentUserId
            ? progresses.find((p) => p.user_id === currentUserId)
            : progresses[0];

        if (userProgress?.status !== "COMPLETED") return maxPct;

        return Math.max(maxPct, contract.progress_percentage || 0);
    }, 0);

    return Math.min(100, Math.max(0, Math.round(maxCompleted)));
}
