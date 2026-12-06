import { test, expect } from "@playwright/test";
import { InMemoryCache, dealsCache } from "../src/services/deals/dealsCache";

test.describe("Item 3.1 - InMemoryCache LRU, Prune e Limite de Entradas", () => {
    test("evicta a entrada menos recentemente usada (LRU) ao atingir maxEntries", () => {
        const cache = new InMemoryCache({ maxEntries: 3 });

        cache.set("k1", "v1", 60);
        cache.set("k2", "v2", 60);
        cache.set("k3", "v3", 60);

        // Acessar k1 promove sua recência; k2 passa a ser a LRU
        expect(cache.get<string>("k1")).toBe("v1");

        cache.set("k4", "v4", 60);

        expect(cache.size).toBe(3);
        expect(cache.get<string>("k2")).toBeNull();
        expect(cache.get<string>("k1")).toBe("v1");
        expect(cache.get<string>("k3")).toBe("v3");
        expect(cache.get<string>("k4")).toBe("v4");
    });

    test("remove entradas expiradas em prune() e ignora TTL <= 0", () => {
        const cache = new InMemoryCache({ maxEntries: 10 });

        cache.set("exp1", "a", 1);
        cache.set("exp2", "b", 1);
        cache.set("valid", "c", 60);

        // TTL <= 0 não deve armazenar entrada
        cache.set("zero", "z", 0);
        cache.set("neg", "n", -5);
        expect(cache.get<string>("zero")).toBeNull();
        expect(cache.get<string>("neg")).toBeNull();
        expect(cache.size).toBe(3);

        const removed = cache.prune(Date.now() + 2000);

        expect(removed).toBe(2);
        expect(cache.size).toBe(1);
        expect(cache.get<string>("exp1")).toBeNull();
        expect(cache.get<string>("exp2")).toBeNull();
        expect(cache.get<string>("valid")).toBe("c");
    });

    test("limita flooding no padrão de 500 entradas e executa deletePattern com metacaracteres com segurança", () => {
        expect(dealsCache).toBeInstanceOf(InMemoryCache);

        const cache = new InMemoryCache();
        for (let i = 0; i < 600; i++) {
            cache.set(`search:query_${i}`, { index: i }, 60);
        }

        expect(cache.size).toBe(500);
        // Primeiras 100 chaves foram evictadas
        expect(cache.get("search:query_0")).toBeNull();
        expect(cache.get("search:query_99")).toBeNull();
        expect(cache.get<{ index: number }>("search:query_599")).toEqual({ index: 599 });

        // deletePattern com string contendo metacaracteres de RegExp não deve lançar erro
        cache.clear();
        cache.set("search:[special](test):1", "hit1", 60);
        cache.set("search:[special](test):2", "hit2", 60);
        cache.set("other:key", "keep", 60);

        expect(() => cache.deletePattern("search:[special](test)")).not.toThrow();
        expect(cache.get("search:[special](test):1")).toBeNull();
        expect(cache.get("search:[special](test):2")).toBeNull();
        expect(cache.get<string>("other:key")).toBe("keep");
    });
});
