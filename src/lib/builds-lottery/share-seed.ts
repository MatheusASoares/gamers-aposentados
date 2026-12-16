import type { RollSnapshot } from "@/types/builds-lottery";
import { buildSlotFingerprint } from "./engine";
import { RollSnapshotSchema } from "./validators";

// Keep the historical labels even after a patch removes the original nodes.
// The fragment is local to the browser and contains no account or guild data.
export function encodeBuildSeed(snapshot: RollSnapshot): string {
    const payload = [
        snapshot.gameId, snapshot.gameTitle, snapshot.patchVersion, snapshot.seasonLabel,
        snapshot.systemModel, snapshot.characterName, snapshot.rolledAt, snapshot.chaosModifier,
        snapshot.slots.map((s) => [
            s.slotKey, s.slotLabel, s.slotRole, s.nodeId, s.nodeName, s.tags, s.description, s.themeColor,
        ]),
    ];
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    if (bytes.length > 6000) throw new Error("Build muito extensa para link direto.");
    return "v1." + btoa(String.fromCharCode(...bytes))
        .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decodeBuildSeed(seed: string): RollSnapshot | null {
    if (seed.length > 8003 || !/^v1\.[A-Za-z0-9_-]+$/.test(seed)) return null;
    try {
        const raw = atob(seed.slice(3).replaceAll("-", "+").replaceAll("_", "/"));
        const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
        const [gameId, gameTitle, patchVersion, seasonLabel, systemModel, characterName,
            rolledAt, chaosModifier, rows] = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
        if (!Array.isArray(rows) || rows.length > 12) return null;
        const slots = rows.map(([slotKey, slotLabel, slotRole, nodeId, nodeName, tags, description, themeColor]) => ({
            slotKey, slotLabel, slotRole, nodeId, nodeName, tags,
            description: description ?? undefined, themeColor: themeColor ?? undefined,
        }));
        const parsed = RollSnapshotSchema.safeParse({
            gameId, gameTitle, patchVersion, seasonLabel, systemModel, characterName,
            rolledAt, chaosModifier, slots, fingerprint: buildSlotFingerprint(slots),
        });
        if (!parsed.success || new Set(slots.map((s) => s.slotKey)).size !== slots.length) return null;
        return parsed.data;
    } catch {
        return null;
    }
}
