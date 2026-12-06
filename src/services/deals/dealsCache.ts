// src/services/deals/dealsCache.ts

interface CacheEntry<T> {
    data: T;
    expiresAt: number;
}

export interface InMemoryCacheOptions {
    maxEntries?: number;
    pruneIntervalMs?: number;
}

const DEFAULT_MAX_ENTRIES = 500;
const DEFAULT_PRUNE_INTERVAL_MS = 5 * 60 * 1000;

export class InMemoryCache {
    private cache: Map<string, CacheEntry<unknown>> = new Map();
    private readonly maxEntries: number;
    private readonly pruneIntervalMs: number;
    private lastPruneAt: number = Date.now();

    constructor(options: InMemoryCacheOptions = {}) {
        const rawMaxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
        const rawPruneIntervalMs = options.pruneIntervalMs ?? DEFAULT_PRUNE_INTERVAL_MS;

        this.maxEntries = Number.isFinite(rawMaxEntries)
            ? Math.max(1, Math.floor(rawMaxEntries))
            : DEFAULT_MAX_ENTRIES;
        this.pruneIntervalMs = Number.isFinite(rawPruneIntervalMs)
            ? Math.max(0, Math.floor(rawPruneIntervalMs))
            : DEFAULT_PRUNE_INTERVAL_MS;
    }

    /**
     * Current number of entries stored in the cache.
     */
    get size(): number {
        return this.cache.size;
    }

    /**
     * Remove all expired entries from the cache and return how many were removed.
     */
    prune(now: number = Date.now()): number {
        let removed = 0;
        for (const [key, entry] of this.cache.entries()) {
            if (now > entry.expiresAt) {
                this.cache.delete(key);
                removed++;
            }
        }
        this.lastPruneAt = now;
        return removed;
    }

    /**
     * Get a value from the cache if not expired, refreshing its LRU recency.
     */
    get<T>(key: string): T | null {
        const entry = this.cache.get(key);
        if (!entry) return null;

        if (Date.now() > entry.expiresAt) {
            this.cache.delete(key);
            return null;
        }

        // Refresh recency in Map insertion order (O(1) LRU)
        this.cache.delete(key);
        this.cache.set(key, entry);

        return entry.data as T;
    }

    /**
     * Set a value in the cache with a Time-To-Live in seconds, enforcing maxEntries via LRU eviction.
     */
    set<T>(key: string, data: T, ttlSeconds: number): void {
        if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) {
            this.cache.delete(key);
            return;
        }

        const now = Date.now();

        if (now - this.lastPruneAt >= this.pruneIntervalMs || this.cache.size >= this.maxEntries) {
            this.prune(now);
        }

        if (this.cache.has(key)) {
            this.cache.delete(key);
        }

        while (this.cache.size >= this.maxEntries) {
            const oldestKey = this.cache.keys().next().value;
            if (oldestKey === undefined) break;
            this.cache.delete(oldestKey);
        }

        const expiresAt = now + ttlSeconds * 1000;
        this.cache.set(key, { data, expiresAt });
    }

    /**
     * Delete a key or clear the cache.
     */
    delete(key: string): void {
        this.cache.delete(key);
    }

    /**
     * Delete all entries matching a prefix string or regex pattern.
     */
    deletePattern(pattern: string | RegExp): void {
        for (const key of this.cache.keys()) {
            const matches = typeof pattern === "string"
                ? key.startsWith(pattern)
                : pattern.test(key);
            if (matches) {
                this.cache.delete(key);
            }
        }
    }

    clear(): void {
        this.cache.clear();
    }

    /**
     * Helper to wrap async function calls with caching, with optional forceRefresh bypass.
     */
    async getOrSet<T>(
        key: string,
        fetcher: () => Promise<T>,
        ttlSeconds: number,
        forceRefresh = false,
    ): Promise<T> {
        if (!forceRefresh) {
            const cached = this.get<T>(key);
            if (cached !== null) {
                return cached;
            }
        }

        const freshData = await fetcher();
        if (freshData !== null && freshData !== undefined) {
            this.set(key, freshData, ttlSeconds);
        }
        return freshData;
    }
}

export const dealsCache = new InMemoryCache();

// Standard TTLs
export const CACHE_TTL = {
    CURRENCY_RATE: 60 * 60 * 2, // 2 hours
    SEARCH_RESULTS: 60 * 60 * 6, // 6 hours
    GAME_COMPARISON: 60 * 60 * 8, // 8 hours
    FEATURED_DEALS: 60 * 60 * 24, // 24 hours
    STEAM_REVIEWS: 60 * 60 * 12, // 12 hours
    FAMILY_SHARING: 60 * 60 * 24 * 7, // 7 days
};
