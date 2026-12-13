import type { GameLotteryCatalog, RolledSlotEntry } from "@/types/builds-lottery";

export function generateThematicCharacterName(
    catalog: GameLotteryCatalog,
    slots: RolledSlotEntry[],
    rng: () => number = Math.random,
): string {
    const pool = catalog.nameGeneratorPool;
    const allTags = slots.flatMap((s) => s.tags);

    let prefixes = pool.prefixesByTag["default"] ?? ["Errante"];
    for (const tag of allTags) {
        if (pool.prefixesByTag[tag]?.length) {
            prefixes = pool.prefixesByTag[tag];
            break;
        }
    }

    const prefix = prefixes[Math.floor(rng() * prefixes.length)];
    const core = pool.cores[Math.floor(rng() * pool.cores.length)];

    const primaryId = slots[0]?.nodeId ?? "";
    const titles =
        pool.titlesByArchetype[primaryId] ??
        pool.titlesByArchetype["default"] ??
        ["do Abismo"];
    const title = titles[Math.floor(rng() * titles.length)];

    return `${core}, ${prefix} ${title}`;
}
