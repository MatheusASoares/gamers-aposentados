import type {
    CatalogNode,
    ChaosModifier,
    GameLotteryCatalog,
    LotteryFilterState,
    LotteryLockMap,
    PoolViabilityResult,
    RolledSlotEntry,
    RollSnapshot,
    SlotDefinition,
} from "@/types/builds-lottery";
import { generateThematicCharacterName } from "./name-generator";

export function createDefaultFilters(): LotteryFilterState {
    return {
        offensiveOnly: true,
        excludedNodeIds: [],
        respectClassAffinity: false,
    };
}

export function buildSlotFingerprint(slots: RolledSlotEntry[]): string {
    return slots.map((s) => `${s.slotKey}:${s.nodeId}`).join("|");
}

function isNodeEligibleForContext(
    catalog: GameLotteryCatalog,
    slotDef: SlotDefinition,
    node: CatalogNode,
    assigned: Record<string, CatalogNode>,
    currentSlots: Record<string, RolledSlotEntry>,
    locks: LotteryLockMap,
    filters: LotteryFilterState,
): boolean {
    if (filters.excludedNodeIds.includes(node.id)) {
        return false;
    }

    if (filters.offensiveOnly && slotDef.slotRole === "mainSkill" && !node.isOffensiveBuildDefining) {
        return false;
    }

    const lockEntry = locks[slotDef.slotKey];
    if (lockEntry?.locked && currentSlots[slotDef.slotKey]) {
        if (node.id !== currentSlots[slotDef.slotKey].nodeId) {
            return false;
        }
    }

    if (slotDef.distinctFromSlot) {
        const otherNode = assigned[slotDef.distinctFromSlot];
        if (otherNode && otherNode.id === node.id) {
            return false;
        }
    }

    if (slotDef.dependsOnSlots.length === 1) {
        const parentSlotKey = slotDef.dependsOnSlots[0];
        const parentNode = assigned[parentSlotKey];
        if (parentNode && node.parentIds && !node.parentIds.includes(parentNode.id)) {
            return false;
        }
    } else if (slotDef.dependsOnSlots.length > 1) {
        // Titan Quest 2: mainSkill must belong to at least one of the two selected masteries
        const anyParentMatches = slotDef.dependsOnSlots.some((depKey) => {
            const pNode = assigned[depKey];
            return pNode ? Boolean(node.parentIds?.includes(pNode.id)) : false;
        });
        if (!anyParentMatches) {
            return false;
        }
    }

    // Last Epoch exclusive mastery skill check
    if (catalog.gameId === "last-epoch" && slotDef.slotKey === "mainSkill" && node.exclusiveParentId) {
        const chosenMastery = assigned["mastery"];
        if (chosenMastery && chosenMastery.id !== node.exclusiveParentId) {
            return false;
        }
    }

    // Path of Exile 2 optional thematic class affinity filter
    if (
        catalog.gameId === "poe-2" &&
        filters.respectClassAffinity &&
        slotDef.slotKey === "weaponCategory"
    ) {
        const chosenClass = assigned["class"];
        if (chosenClass && node.affinityClassIds && !node.affinityClassIds.includes(chosenClass.id)) {
            return false;
        }
    }

    return true;
}

function enumerateValidCombinations(
    catalog: GameLotteryCatalog,
    currentSlots: Record<string, RolledSlotEntry>,
    locks: LotteryLockMap,
    filters: LotteryFilterState,
    maxCap = 5000,
): Array<Record<string, CatalogNode>> {
    const results: Array<Record<string, CatalogNode>> = [];
    const slotDefs = catalog.slots;

    function backtrack(slotIndex: number, assigned: Record<string, CatalogNode>) {
        if (results.length >= maxCap) return;

        if (slotIndex >= slotDefs.length) {
            results.push({ ...assigned });
            return;
        }

        const slotDef = slotDefs[slotIndex];
        const candidates = catalog.nodesBySlot[slotDef.slotKey] ?? [];

        for (const node of candidates) {
            if (isNodeEligibleForContext(catalog, slotDef, node, assigned, currentSlots, locks, filters)) {
                assigned[slotDef.slotKey] = node;
                backtrack(slotIndex + 1, assigned);
                delete assigned[slotDef.slotKey];
                if (results.length >= maxCap) return;
            }
        }
    }

    backtrack(0, {});
    return results;
}

function diagnoseUnviablePool(
    catalog: GameLotteryCatalog,
    filters: LotteryFilterState,
): { reason: string; blockingSlotKey?: string } {
    for (const slotDef of catalog.slots) {
        const nodes = catalog.nodesBySlot[slotDef.slotKey] ?? [];
        const afterExclusion = nodes.filter((n) => !filters.excludedNodeIds.includes(n.id));
        if (afterExclusion.length === 0) {
            return {
                blockingSlotKey: slotDef.slotKey,
                reason: `Todas as opções de "${slotDef.label}" foram desmarcadas nos filtros.`,
            };
        }
        if (filters.offensiveOnly && slotDef.slotRole === "mainSkill") {
            const offensive = afterExclusion.filter((n) => n.isOffensiveBuildDefining);
            if (offensive.length === 0) {
                return {
                    blockingSlotKey: slotDef.slotKey,
                    reason: `Nenhuma skill ofensiva restante em "${slotDef.label}" com os filtros atuais.`,
                };
            }
        }
    }

    return {
        reason: "A combinação atual de travas e filtros não possui nenhuma build válida disponível.",
    };
}

export function checkPoolViability(
    catalog: GameLotteryCatalog,
    currentSlots: Record<string, RolledSlotEntry>,
    locks: LotteryLockMap,
    filters: LotteryFilterState,
): PoolViabilityResult {
    const combinations = enumerateValidCombinations(catalog, currentSlots, locks, filters);

    if (combinations.length === 0) {
        const diag = diagnoseUnviablePool(catalog, filters);
        return {
            isViable: false,
            totalCombinations: 0,
            reason: diag.reason,
            blockingSlotKey: diag.blockingSlotKey,
        };
    }

    return {
        isViable: true,
        totalCombinations: combinations.length,
    };
}

function toRolledSlotEntry(slotDef: SlotDefinition, node: CatalogNode): RolledSlotEntry {
    return {
        slotKey: slotDef.slotKey,
        slotLabel: slotDef.label,
        slotRole: slotDef.slotRole,
        nodeId: node.id,
        nodeName: node.name,
        description: node.description,
        tags: node.tags,
        themeColor: node.themeColor,
    };
}

export interface RollBuildOptions {
    lastFingerprint?: string | null;
    chaosEnabled?: boolean;
    rng?: () => number;
}

export interface RollBuildResult {
    ok: true;
    snapshot: RollSnapshot;
    slotsByKey: Record<string, RolledSlotEntry>;
    totalCombinations: number;
}

export interface RollBuildError {
    ok: false;
    reason: string;
    blockingSlotKey?: string;
}

export function rollFullBuild(
    catalog: GameLotteryCatalog,
    currentSlots: Record<string, RolledSlotEntry>,
    locks: LotteryLockMap,
    filters: LotteryFilterState,
    options: RollBuildOptions = {},
): RollBuildResult | RollBuildError {
    const rng = options.rng ?? Math.random;
    const combinations = enumerateValidCombinations(catalog, currentSlots, locks, filters);

    if (combinations.length === 0) {
        const diag = diagnoseUnviablePool(catalog, filters);
        return {
            ok: false,
            reason: diag.reason,
            blockingSlotKey: diag.blockingSlotKey,
        };
    }

    let candidatePool = combinations;
    if (options.lastFingerprint && combinations.length > 1) {
        const nonRepeating = combinations.filter((combo) => {
            const fp = catalog.slots.map((s) => `${s.slotKey}:${combo[s.slotKey].id}`).join("|");
            return fp !== options.lastFingerprint;
        });
        if (nonRepeating.length > 0) {
            candidatePool = nonRepeating;
        }
    }

    const pickedIndex = Math.floor(rng() * candidatePool.length);
    const pickedCombo = candidatePool[pickedIndex];

    const slotsArray: RolledSlotEntry[] = [];
    const slotsByKey: Record<string, RolledSlotEntry> = {};

    for (const slotDef of catalog.slots) {
        const entry = toRolledSlotEntry(slotDef, pickedCombo[slotDef.slotKey]);
        slotsArray.push(entry);
        slotsByKey[slotDef.slotKey] = entry;
    }

    const chaosModifier: ChaosModifier | null =
        options.chaosEnabled && catalog.chaosModifiers.length > 0
            ? catalog.chaosModifiers[Math.floor(rng() * catalog.chaosModifiers.length)]
            : null;

    const characterName = generateThematicCharacterName(catalog, slotsArray, rng);
    const snapshot = buildRollSnapshot(catalog, slotsArray, chaosModifier, characterName);

    return {
        ok: true,
        snapshot,
        slotsByKey,
        totalCombinations: combinations.length,
    };
}

export function rerollSingleSlot(
    catalog: GameLotteryCatalog,
    targetSlotKey: string,
    currentSlots: Record<string, RolledSlotEntry>,
    locks: LotteryLockMap,
    filters: LotteryFilterState,
    options: { chaosModifier?: ChaosModifier | null; rng?: () => number } = {},
): RollBuildResult | RollBuildError {
    const rng = options.rng ?? Math.random;

    if (locks[targetSlotKey]?.locked) {
        return {
            ok: false,
            reason: "Este slot está travado. Destrave o cadeado para sortear novamente.",
            blockingSlotKey: targetSlotKey,
        };
    }

    // Build temporary locks that hold all OTHER slots steady so only targetSlotKey (and invalid children if any) can vary
    const tempLocks: LotteryLockMap = {};
    let targetSeen = false;
    for (const slotDef of catalog.slots) {
        if (slotDef.slotKey === targetSlotKey) {
            targetSeen = true;
            continue;
        }
        // Keep upstream or independent slots locked to current values; downstream slots locked only if user locked them
        if (!targetSeen || locks[slotDef.slotKey]?.locked) {
            if (currentSlots[slotDef.slotKey]) {
                tempLocks[slotDef.slotKey] = { locked: true, reason: "manual" };
            }
        }
    }

    const combinations = enumerateValidCombinations(catalog, currentSlots, tempLocks, filters);
    if (combinations.length === 0) {
        return {
            ok: false,
            reason: "Não há outras opções compatíveis para este slot com os filtros atuais.",
            blockingSlotKey: targetSlotKey,
        };
    }

    const currentNodeId = currentSlots[targetSlotKey]?.nodeId;
    let candidatePool = combinations;
    if (currentNodeId && combinations.length > 1) {
        const different = combinations.filter((c) => c[targetSlotKey]?.id !== currentNodeId);
        if (different.length > 0) {
            candidatePool = different;
        }
    }

    const pickedCombo = candidatePool[Math.floor(rng() * candidatePool.length)];
    const slotsArray: RolledSlotEntry[] = [];
    const slotsByKey: Record<string, RolledSlotEntry> = {};

    for (const slotDef of catalog.slots) {
        const entry = toRolledSlotEntry(slotDef, pickedCombo[slotDef.slotKey]);
        slotsArray.push(entry);
        slotsByKey[slotDef.slotKey] = entry;
    }

    const characterName = generateThematicCharacterName(catalog, slotsArray, rng);
    const snapshot = buildRollSnapshot(
        catalog,
        slotsArray,
        options.chaosModifier ?? null,
        characterName,
    );

    return {
        ok: true,
        snapshot,
        slotsByKey,
        totalCombinations: combinations.length,
    };
}

export function buildRollSnapshot(
    catalog: GameLotteryCatalog,
    slots: RolledSlotEntry[],
    chaosModifier: ChaosModifier | null,
    characterName: string,
): RollSnapshot {
    return {
        gameId: catalog.gameId,
        gameTitle: catalog.title,
        patchVersion: catalog.patchMeta.patchVersion,
        seasonLabel: catalog.patchMeta.seasonLabel,
        systemModel: catalog.systemModel,
        slots,
        chaosModifier,
        characterName,
        fingerprint: buildSlotFingerprint(slots),
        rolledAt: new Date().toISOString(),
    };
}
