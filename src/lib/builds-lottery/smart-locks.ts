import type {
    GameLotteryCatalog,
    LotteryLockMap,
    RolledSlotEntry,
} from "@/types/builds-lottery";

export function clearAllLocks(): LotteryLockMap {
    return {};
}

function getSlotNode(
    catalog: GameLotteryCatalog,
    slotKey: string,
    nodeId: string | undefined,
) {
    if (!nodeId) return undefined;
    return (catalog.nodesBySlot[slotKey] ?? []).find((n) => n.id === nodeId);
}

/**
 * Toggles a lock on `targetSlotKey` and enforces hierarchical Smart Lock invariants:
 * - Locking a child automatically locks its parent (Ascendant Smart Lock).
 * - Unlocking a parent unlocks dependent children to prevent orphan locked states.
 */
export function toggleSlotLock(
    catalog: GameLotteryCatalog,
    targetSlotKey: string,
    currentSlots: Record<string, RolledSlotEntry>,
    currentLocks: LotteryLockMap,
): LotteryLockMap {
    const nextLocks: LotteryLockMap = { ...currentLocks };
    const isCurrentlyLocked = Boolean(nextLocks[targetSlotKey]?.locked);

    if (isCurrentlyLocked) {
        delete nextLocks[targetSlotKey];

        // Unlock any downstream slots that depend on this unlocked parent
        const unlockedSet = new Set<string>([targetSlotKey]);
        let changed = true;
        while (changed) {
            changed = false;
            for (const slotDef of catalog.slots) {
                if (!nextLocks[slotDef.slotKey]?.locked) continue;
                const dependsOnUnlocked = slotDef.dependsOnSlots.some((dep) => unlockedSet.has(dep));
                if (dependsOnUnlocked) {
                    delete nextLocks[slotDef.slotKey];
                    unlockedSet.add(slotDef.slotKey);
                    changed = true;
                }
            }
        }

        // Last Epoch: unlocking mastery also unlocks exclusive mastery skill if locked
        if (catalog.gameId === "last-epoch" && targetSlotKey === "mastery" && nextLocks["mainSkill"]?.locked) {
            const skillNode = getSlotNode(catalog, "mainSkill", currentSlots["mainSkill"]?.nodeId);
            if (skillNode?.exclusiveParentId) {
                delete nextLocks["mainSkill"];
            }
        }

        return nextLocks;
    }

    // Locking targetSlotKey
    nextLocks[targetSlotKey] = { locked: true, reason: "manual" };

    // Ascendant propagation
    const queue: string[] = [targetSlotKey];
    const visited = new Set<string>();

    while (queue.length > 0) {
        const currentKey = queue.shift()!;
        if (visited.has(currentKey)) continue;
        visited.add(currentKey);

        const slotDef = catalog.slots.find((s) => s.slotKey === currentKey);
        if (!slotDef) continue;

        const currentEntry = currentSlots[currentKey];
        const currentNode = getSlotNode(catalog, currentKey, currentEntry?.nodeId);

        if (slotDef.dependsOnSlots.length === 1) {
            const parentKey = slotDef.dependsOnSlots[0];
            if (!nextLocks[parentKey]?.locked) {
                nextLocks[parentKey] = {
                    locked: true,
                    reason: "auto-parent",
                    lockedBySlotKey: currentKey,
                };
            }
            queue.push(parentKey);
        } else if (slotDef.dependsOnSlots.length > 1 && currentNode?.parentIds) {
            // Titan Quest 2: lock whichever mastery slot holds the skill's owning mastery
            const matchingSlotKey = slotDef.dependsOnSlots.find((depKey) => {
                const depNodeId = currentSlots[depKey]?.nodeId;
                return depNodeId ? currentNode.parentIds?.includes(depNodeId) : false;
            });
            if (matchingSlotKey && !nextLocks[matchingSlotKey]?.locked) {
                nextLocks[matchingSlotKey] = {
                    locked: true,
                    reason: "auto-parent",
                    lockedBySlotKey: currentKey,
                };
            }
        }

        // Last Epoch: locking an exclusive mastery skill also auto-locks its Mastery
        if (
            catalog.gameId === "last-epoch" &&
            currentKey === "mainSkill" &&
            currentNode?.exclusiveParentId &&
            !nextLocks["mastery"]?.locked
        ) {
            nextLocks["mastery"] = {
                locked: true,
                reason: "auto-parent",
                lockedBySlotKey: "mainSkill",
            };
            queue.push("mastery");
        }
    }

    return nextLocks;
}
