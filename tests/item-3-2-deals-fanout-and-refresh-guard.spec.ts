import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { mapWithConcurrency } from "../src/lib/concurrency";
import { dealsCache } from "../src/services/deals/dealsCache";
import { DealsService } from "../src/services/deals/dealsService";
import { dealsRefreshRateLimiter } from "../src/lib/rate-limiter";

const ROOT = process.cwd();

test.describe("Item 3.2 - Limite de Concorrência (Fan-Out) & Proteção contra Cache-Busting DoS", () => {
    test("mapWithConcurrency limita workers simultâneos e preserva a ordem dos resultados", async () => {
        expect(await mapWithConcurrency([], 5, async (n) => n)).toEqual([]);

        const items = Array.from({ length: 25 }, (_, i) => i);
        let inFlight = 0;
        let maxInFlight = 0;

        const results = await mapWithConcurrency(items, 5, async (item, index) => {
            inFlight++;
            maxInFlight = Math.max(maxInFlight, inFlight);
            await new Promise((resolve) => setTimeout(resolve, 5 + (item % 4) * 5));
            inFlight--;
            return `item-${index}:${item * 2}`;
        });

        expect(maxInFlight).toBeLessThanOrEqual(5);
        expect(maxInFlight).toBeGreaterThanOrEqual(2);
        expect(results).toEqual(items.map((n, i) => `item-${i}:${n * 2}`));
    });

    test("DealsService impõe cooldown global na invalidação do cache de ofertas em destaque", () => {
        DealsService.resetFeaturedRefreshCooldown();

        try {
            dealsCache.set("deals:featured_list:historical_low:all:all:all:false", { deals: ["cached"] }, 60);
            dealsCache.set("steam:featured_specials:test", ["steam"], 60);

            const t0 = 1_000_000;
            // Primeira invalidação deve prosseguir
            expect(DealsService.tryInvalidateFeaturedCache(t0)).toBe(true);
            expect(dealsCache.get("deals:featured_list:historical_low:all:all:all:false")).toBeNull();
            expect(dealsCache.get("steam:featured_specials:test")).toBeNull();

            // Re-popula cache e tenta invalidar dentro da janela de cooldown (1 min depois)
            dealsCache.set("deals:featured_list:historical_low:all:all:all:false", { deals: ["cached"] }, 60);
            dealsCache.set("steam:featured_specials:test", ["steam"], 60);

            expect(DealsService.tryInvalidateFeaturedCache(t0 + 60_000)).toBe(false);
            expect(dealsCache.get("deals:featured_list:historical_low:all:all:all:false")).toEqual({
                deals: ["cached"],
            });
            expect(dealsCache.get("steam:featured_specials:test")).toEqual(["steam"]);

            // Após expirar o cooldown global (5 min), volta a permitir invalidação
            expect(
                DealsService.tryInvalidateFeaturedCache(t0 + DealsService.FEATURED_REFRESH_COOLDOWN_MS),
            ).toBe(true);
            expect(dealsCache.get("deals:featured_list:historical_low:all:all:all:false")).toBeNull();
        } finally {
            DealsService.resetFeaturedRefreshCooldown();
            dealsCache.clear();
        }
    });

    test("rota /api/deals/featured aplica rate limit 429 + Retry-After e clientes usam mapWithConcurrency", () => {
        const key = "deals:featured:refresh:ip:test-item-3-2";
        dealsRefreshRateLimiter.reset(key);

        try {
            const first = dealsRefreshRateLimiter.check(key, 1, 60);
            expect(first.success).toBe(true);

            const second = dealsRefreshRateLimiter.check(key, 1, 60);
            expect(second.success).toBe(false);
            expect(second.resetSeconds).toBeGreaterThan(0);
        } finally {
            dealsRefreshRateLimiter.reset(key);
        }

        const routeSource = fs.readFileSync(
            path.join(ROOT, "src/app/api/deals/featured/route.ts"),
            "utf-8",
        );
        expect(routeSource).toContain("dealsRefreshRateLimiter");
        expect(routeSource).toContain("getClientIp");
        expect(routeSource).toContain("status: 429");
        expect(routeSource).toContain('"Retry-After"');

        const dealsServiceSource = fs.readFileSync(
            path.join(ROOT, "src/services/deals/dealsService.ts"),
            "utf-8",
        );
        expect(dealsServiceSource).toContain("mapWithConcurrency");
        expect(dealsServiceSource).not.toContain("Promise.all(\n                    sampleGames.map");

        const steamClientSource = fs.readFileSync(
            path.join(ROOT, "src/services/deals/steamStoreClient.ts"),
            "utf-8",
        );
        expect(steamClientSource).toContain("mapWithConcurrency");
        expect(steamClientSource).not.toContain("Promise.all(\n                        candidatesToResolve.map");

        const itadClientSource = fs.readFileSync(
            path.join(ROOT, "src/services/deals/itadClient.ts"),
            "utf-8",
        );
        expect(itadClientSource).toContain("mapWithConcurrency");
        expect(itadClientSource).not.toContain("Promise.allSettled(\n                        validBRItems.map");
    });
});
