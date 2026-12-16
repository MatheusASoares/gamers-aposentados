import type { RollSnapshot, SessionHistoryItem } from "@/types/builds-lottery";
import { RollSnapshotSchema } from "./validators";

const STORAGE_KEY = "gp_builds_lottery_history_v1";
const MAX_HISTORY_ITEMS = 10;

export function loadSessionHistory(): SessionHistoryItem[] {
    if (typeof window === "undefined") return [];
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.slice(0, MAX_HISTORY_ITEMS).flatMap((item) => {
            if (typeof item?.id !== "string" || typeof item.savedAt !== "string") return [];
            const result = RollSnapshotSchema.safeParse(item.snapshot);
            return result.success ? [{ id: item.id, savedAt: item.savedAt, snapshot: result.data }] : [];
        });
    } catch {
        return [];
    }
}

export function pushSessionHistory(snapshot: RollSnapshot): SessionHistoryItem[] {
    const current = loadSessionHistory();
    const newItem: SessionHistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        snapshot,
        savedAt: new Date().toISOString(),
    };
    const next = [newItem, ...current].slice(0, MAX_HISTORY_ITEMS);

    if (typeof window !== "undefined") {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
            // Ignore quota errors cleanly
        }
    }
    return next;
}

export function clearSessionHistory(): SessionHistoryItem[] {
    if (typeof window !== "undefined") {
        try {
            window.localStorage.removeItem(STORAGE_KEY);
        } catch {
            // Ignore
        }
    }
    return [];
}
