import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { getUserPools, createUserPool, updateUserPool } from "../src/lib/pools-api";
import {
    BatchSyncSchema,
    processFavoritesSync,
    processOwnedSync,
} from "../src/lib/deals-sync";

const ROOT = process.cwd();

const ALLOWED_ROUTE_EXPORTS = new Set([
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "HEAD",
    "OPTIONS",
    "dynamic",
    "dynamicParams",
    "revalidate",
    "fetchCache",
    "runtime",
    "preferredRegion",
    "maxDuration",
]);

function collectRouteFiles(dir: string): string[] {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const results: string[] = [];
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            results.push(...collectRouteFiles(fullPath));
        } else if (entry.isFile() && entry.name === "route.ts") {
            results.push(fullPath);
        }
    }
    return results;
}

function extractExportedNames(source: string): string[] {
    const names: string[] = [];
    const lines = source.split(/\r?\n/);

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("export ")) continue;

        const fnMatch = trimmed.match(/^export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)/);
        if (fnMatch) {
            names.push(fnMatch[1]);
            continue;
        }

        const destructuredMatch = trimmed.match(/^export\s+const\s+\{([^}]+)\}/);
        if (destructuredMatch) {
            for (const part of destructuredMatch[1].split(",")) {
                const aliasParts = part.trim().split(/\s+as\s+/);
                const exportedName = (aliasParts[1] || aliasParts[0]).trim();
                if (exportedName) names.push(exportedName);
            }
            continue;
        }

        const varMatch = trimmed.match(/^export\s+(?:const|let|var)\s+([A-Za-z0-9_]+)/);
        if (varMatch) {
            names.push(varMatch[1]);
        }
    }

    return names;
}

test.describe("Item 4.1 - Conformidade de Exports em Arquivos route.ts do App Router", () => {
    test("todos os route.ts em src/app exportam exclusivamente handlers HTTP ou configs de segmento", () => {
        const routeFiles = collectRouteFiles(path.join(ROOT, "src/app"));
        expect(routeFiles.length).toBeGreaterThanOrEqual(15);

        for (const filePath of routeFiles) {
            const rel = path.relative(ROOT, filePath).replace(/\\/g, "/");
            const source = fs.readFileSync(filePath, "utf-8");
            const exportedNames = extractExportedNames(source);

            expect(exportedNames.length, `${rel} deve possuir ao menos 1 export HTTP`).toBeGreaterThan(0);

            for (const name of exportedNames) {
                expect(
                    ALLOWED_ROUTE_EXPORTS.has(name),
                    `Export não-padrão "${name}" encontrado em ${rel}`,
                ).toBe(true);
            }
        }
    });

    test("módulos extraídos pools-api e deals-sync validam auth e BatchSyncSchema diretamente", async () => {
        expect(await getUserPools(undefined)).toEqual({ status: 401, body: { error: "Unauthorized" } });
        expect(await createUserPool(null, { type: "MAIN_QUEST" })).toEqual({
            status: 401,
            body: { error: "Unauthorized" },
        });
        expect(await updateUserPool("", { id: "pool-1" })).toEqual({
            status: 401,
            body: { error: "Unauthorized" },
        });

        const favUnauth = await processFavoritesSync(undefined, []);
        expect(favUnauth.status).toBe(401);

        const ownedUnauth = await processOwnedSync(null, []);
        expect(ownedUnauth.status).toBe(401);

        expect(
            BatchSyncSchema.safeParse([{ id: "1091500", title: "Cyberpunk 2077", steamAppId: 1091500 }])
                .success,
        ).toBe(true);
        expect(
            BatchSyncSchema.safeParse([{ id: "1", title: "Invalid", steamAppId: -5 }]).success,
        ).toBe(false);

        const oversized = Array.from({ length: 101 }, (_, i) => ({ id: `${i}`, title: `Game ${i}` }));
        expect(BatchSyncSchema.safeParse(oversized).success).toBe(false);
    });
});
