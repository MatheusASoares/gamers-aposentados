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


export function toggleSlotLock(
    catalog: GameLotteryCatalog,
    targetSlotKey: string,
    currentSlots: Record<string, RolledSlotEntry>,
    currentLocks: LotteryLockMap,
): LotteryLockMap {
    // Recompute the closure from manual locks so no automatic ancestors
    // survive after the last child that required them is unlocked.
    function requiredParents(key: string): string[] {
        const node = getSlotNode(catalog, key, currentSlots[key]?.nodeId);
        const slot = catalog.slots.find(s => s.slotKey === key);
        if (!node || !slot) return [];
        const parents = node.parentIds?.length === 1
            ? slot.dependsOnSlots.filter(p => currentSlots[p]?.nodeId === node.parentIds?.[0])
            : [];
        if (node.exclusiveParentId && node.exclusiveParentId === currentSlots.mastery?.nodeId) {
            parents.push("mastery");
        }
        return parents;
    }

    const manual = new Set(Object.keys(currentLocks).filter(key =>
        currentLocks[key].locked && currentLocks[key].reason !== "auto-parent",
    ));
    if (currentLocks[targetSlotKey]?.locked) {
        const released = new Set([targetSlotKey]);
        for (const { slotKey } of catalog.slots) {
            if (requiredParents(slotKey).some(p => released.has(p))) released.add(slotKey);
        }
        for (const key of released) manual.delete(key);
    } else if (getSlotNode(catalog, targetSlotKey, currentSlots[targetSlotKey]?.nodeId)) {
        manual.add(targetSlotKey);
    }

    const next: LotteryLockMap = {};
    for (const key of manual) next[key] = { locked: true, reason: "manual" };
    for (const { slotKey } of [...catalog.slots].reverse()) {
        if (!next[slotKey]?.locked) continue;
        for (const parent of requiredParents(slotKey)) {
            next[parent] ??= { locked: true, reason: "auto-parent", lockedBySlotKey: slotKey };
        }
    }
    return next;
}
