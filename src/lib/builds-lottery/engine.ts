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


// Only keep assigned parents still needed by a later constraint. Independent
// branches then share a suffix instead of allocating every complete build.
interface Pool {
    count: number;
    edges: { node: CatalogNode; next: Pool }[];
}

function buildPool(
    catalog: GameLotteryCatalog,
    currentSlots: Record<string, RolledSlotEntry>,
    locks: LotteryLockMap,
    filters: LotteryFilterState,
    target?: string,
): Pool {
    const { slots, gameId } = catalog;
    const assigned: Record<string, CatalogNode> = {};
    const variable = new Set([target]);
    const levels = slots.map((slot) => {
        const parents = [...slot.dependsOnSlots];
        if (gameId === "last-epoch" && slot.slotKey === "mainSkill") parents.push("mastery");
        if (gameId === "poe-2" && filters.respectClassAffinity && slot.slotKey === "weaponCategory") {
            parents.push("class");
        }
        if (parents.some((parent) => variable.has(parent))) variable.add(slot.slotKey);
        // A distinct sibling constrains the choice but must never be rerolled.
        if (slot.distinctFromSlot) parents.push(slot.distinctFromSlot);
        return { parents, cache: new Map<string, Pool>() };
    });
    const contexts = levels.map((_, i) =>
        [...new Set(levels.slice(i).flatMap((level) => level.parents))],
    );
    const leaf: Pool = { count: 1, edges: [] };

    function visit(i: number): Pool {
        if (i === slots.length) return leaf;
        const key = JSON.stringify(contexts[i].map((parent) => assigned[parent]?.id));
        const cache = levels[i].cache;
        const cached = cache.get(key);
        if (cached) return cached;

        const slot = slots[i];
        const { slotKey } = slot;
        const previousId = currentSlots[slotKey]?.nodeId;
        const pool: Pool = { count: 0, edges: [] };
        for (const node of catalog.nodesBySlot[slotKey]) {
            if (target && previousId) {
                if (target === slotKey && node.id === previousId) continue;
                if (!variable.has(slotKey) && node.id !== previousId) continue;
            }
            if (!isNodeEligibleForContext(catalog, slot, node, assigned, currentSlots, locks, filters)) continue;
            assigned[slotKey] = node;
            const next = visit(i + 1);
            delete assigned[slotKey];
            if (!next.count) continue;
            if (target && node.id === previousId) {
                // A compatible descendant always wins over any replacements.
                pool.edges = [{ node, next }];
                pool.count = next.count;
                break;
            }
            pool.edges.push({ node, next });
            pool.count += next.count;
        }
        cache.set(key, pool);
        return pool;
    }
    return visit(0);
}

export function getEligibleNodesBySlot(
    catalog: GameLotteryCatalog,
    currentSlots: Record<string, RolledSlotEntry>,
    locks: LotteryLockMap,
    filters: LotteryFilterState,
): Record<string, CatalogNode[]> {
    let level = new Set([buildPool(catalog, currentSlots, locks, filters)]);
    return Object.fromEntries(catalog.slots.map(({ slotKey }) => {
        const nodes = new Set<CatalogNode>();
        const children = new Set<Pool>();
        for (const pool of level) {
            for (const { node, next } of pool.edges) {
                nodes.add(node);
                children.add(next);
            }
        }
        level = children;
        return [slotKey, Array.from(nodes)];
    }));
}

// Each complete path owns exactly one rank, irrespective of branch sizes.
function fingerprintRank(pool: Pool, slots: SlotDefinition[], fingerprint: string) {
    const parts = fingerprint.split("|");
    if (parts.length !== slots.length) return -1;
    let rank = 0;
    for (const [i, slot] of slots.entries()) {
        const match = pool.edges.find(({ node, next }) => {
            if (parts[i] === slot.slotKey + ":" + node.id) return true;
            rank += next.count;
            return false;
        });
        if (!match) return -1;
        pool = match.next;
    }
    return rank;
}

function sample(pool: Pool, slots: SlotDefinition[], rng: () => number, previous?: string | null) {
    const skip = previous && pool.count > 1 ? fingerprintRank(pool, slots, previous) : -1;
    let rank = Math.floor(rng() * (pool.count - Number(skip >= 0)));
    if (skip >= 0 && rank >= skip) rank++;
    const entries = slots.map((slot) => {
        for (const { node, next } of pool.edges) {
            if (rank < next.count) {
                pool = next;
                return toRolledSlotEntry(slot, node);
            }
            rank -= next.count;
        }
        throw new RangeError("O gerador deve retornar um número em [0, 1).");
    });
    return { slotsArray: entries, slotsByKey: Object.fromEntries(entries.map(s => [s.slotKey, s])) };
}

function diagnoseUnviablePool(
    catalog: GameLotteryCatalog,
    currentSlots: Record<string, RolledSlotEntry>,
    locks: LotteryLockMap,
    filters: LotteryFilterState,
): { reason: string; blockingSlotKey?: string } {
    for (const { slotKey, label } of catalog.slots) {
        const entry = currentSlots[slotKey];
        if (locks[slotKey]?.locked && entry && filters.excludedNodeIds.includes(entry.nodeId)) {
            return {
                blockingSlotKey: slotKey,
                reason: 'Destrave "' + entry.nodeName + '" em ' + label + ' ou remova a exclusão nos filtros.',
            };
        }
    }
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
    const pool = buildPool(catalog, currentSlots, locks, filters);

    if (pool.count === 0) {
        const diag = diagnoseUnviablePool(catalog, currentSlots, locks, filters);
        return {
            isViable: false,
            totalCombinations: 0,
            reason: diag.reason,
            blockingSlotKey: diag.blockingSlotKey,
        };
    }

    return {
        isViable: true,
        totalCombinations: pool.count,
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
    const pool = buildPool(catalog, currentSlots, locks, filters);

    if (pool.count === 0) {
        const diag = diagnoseUnviablePool(catalog, currentSlots, locks, filters);
        return {
            ok: false,
            reason: diag.reason,
            blockingSlotKey: diag.blockingSlotKey,
        };
    }

    const { slotsArray, slotsByKey } = sample(pool, catalog.slots, rng, options.lastFingerprint);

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
        totalCombinations: pool.count,
    };
}

export function rerollSingleSlot(
    catalog: GameLotteryCatalog,
    targetSlotKey: string,
    currentSlots: Record<string, RolledSlotEntry>,
    locks: LotteryLockMap,
    filters: LotteryFilterState,
    options: { characterName?: string; chaosModifier?: ChaosModifier | null; rng?: () => number } = {},
): RollBuildResult | RollBuildError {
    const rng = options.rng ?? Math.random;

    if (locks[targetSlotKey]?.locked) {
        return {
            ok: false,
            reason: "Este slot está travado. Destrave o cadeado para sortear novamente.",
            blockingSlotKey: targetSlotKey,
        };
    }

    if (!catalog.slots.some(slot => slot.slotKey === targetSlotKey)) {
        return { ok: false, reason: "Slot inválido.", blockingSlotKey: targetSlotKey };
    }
    const pool = buildPool(catalog, currentSlots, locks, filters, targetSlotKey);
    if (!pool.count) {
        return {
            ok: false,
            reason: "Não há outras opções compatíveis para este slot com os filtros atuais.",
            blockingSlotKey: targetSlotKey,
        };
    }
    const { slotsArray, slotsByKey } = sample(pool, catalog.slots, rng);
    const characterName = options.characterName ?? generateThematicCharacterName(catalog, slotsArray, rng);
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
        totalCombinations: pool.count,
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
