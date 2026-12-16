import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { ACTIVE_GAME_CATALOGS } from "@/data/builds-lottery/registry";
import { loadOverrides, syncCatalog } from "@/services/builds-lottery-sync-service";

async function verify() {
    const gameId = "diablo-4";
    const catalog = ACTIVE_GAME_CATALOGS[gameId];
    const data = {
        game_id: gameId, revision: 0, attempts: 0,
        retry_after: null as Date | null, catalog_json: null, budget_day: "",
    };
    const cache = {
        async upsert({ where }: { where: { game_id: string } }) {
            assert.equal(where.game_id, gameId);
            return structuredClone(data);
        },
        async findMany() { return [data]; },
        async updateMany(args: {
            where: { revision: number; OR?: unknown };
            data: { revision: { increment: number } };
        }) {
            if (args.where.revision !== data.revision ||
                (args.where.OR && data.retry_after && data.retry_after > new Date())) return { count: 0 };
            Object.assign(data, args.data, { revision: data.revision + args.data.revision.increment });
            return { count: 1 };
        },
    } as unknown as PrismaClient["lotteryCatalogOverride"];

    let calls = 0;
    const search = async (base: typeof catalog) => {
        calls++;
        assert.equal(base.gameId, gameId);
        assert.deepEqual(base.plannerLinks, catalog.plannerLinks);
        return {
            raw: {
                gameId, systemModel: base.systemModel, patchVersion: "1.1",
                seasonLabel: "Temporada", summary: "Verificado", upsert: [], remove: [],
            },
            citations: [{ text: '"patchVersion":"1.1"', source: "https://diablo4.blizzard.com/" }],
        };
    };
    const run = (user: string, force = false) => syncCatalog(cache, gameId, user, force, search);
    const initial = await Promise.all([run("a"), run("b")]);
    assert.equal(initial.filter(r => r.success && !r.cached).length, 1);
    const hit = await run("c");
    assert.ok(hit.success && hit.cached && hit.override.catalog.patchMeta.patchVersion === "1.1");
    const forced = await run("d", true);
    assert.ok(forced.success && forced.cached);
    assert.equal(calls, 1);
    assert.deepEqual((await loadOverrides(cache))[gameId], hit.override);

    Object.assign(data, { cooldown_until: new Date(0) });
    const before = structuredClone(data.catalog_json);
    await assert.rejects(syncCatalog(cache, gameId, "e", false, async base => {
        const response = await search(base);
        const remove = [{ slot: "class", id: base.nodesBySlot.class[0].id }];
        response.citations.push({ text: JSON.stringify(remove), source: response.citations[0].source });
        return { ...response, raw: { ...response.raw, remove } };
    }), /inconsistente/);
    assert.deepEqual(data.catalog_json, before);
    assert.equal((await run("f")).success, false);
    data.retry_after = null;
    await assert.rejects(syncCatalog(cache, gameId, "g", false, async base => {
        const response = await search(base);
        const upsert = [{
            slot: "class", id: base.nodesBySlot.class[0].id, name: "Nome sem evidência",
            tags: [], parentIds: [], exclusiveParentId: null, affinityClassIds: [],
        }];
        return { ...response, raw: { ...response.raw, upsert } };
    }), /Alteração sem fonte/);
    data.retry_after = null;
    assert.equal((await run("h")).success, false);
    data.budget_day = "";
    await assert.rejects(syncCatalog(cache, gameId, "i", false, async base => ({
        ...await search(base), citations: [],
    })), /Sem fontes/);
    assert.deepEqual(data.catalog_json, before);
    data.retry_after = null;
    const limited = await syncCatalog(cache, gameId, "j", false, async () => {
        throw Object.assign(new Error("quota"), { status: 429 });
    });
    assert.ok(!limited.success && limited.error.includes("Limite de consultas"));
    assert.deepEqual(data.catalog_json, before);
    assert.equal((await run("k")).success, false);
    console.log("M9 sync OK: concorrência, cache, cooldown, órfãos, fontes, orçamento e HTTP 429.");

    if (process.argv.includes("--local-db")) {
        const db = new PrismaClient();
        const rollback = new Error("Rollback do teste M9");
        try {
            const hostname = new URL(process.env.DATABASE_URL ?? "").hostname;
            assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(hostname));
            await db.$transaction(async tx => {
                const user = await tx.user.findFirstOrThrow({ select: { id: true } });
                const table = tx.lotteryCatalogOverride;
                assert.equal(await table.count({ where: { game_id: gameId } }), 0, "Cache já ocupado");
                calls = 0;
                const first = await syncCatalog(table, gameId, user.id, false, search);
                const second = await syncCatalog(table, gameId, user.id, false, search);
                assert.ok(first.success && !first.cached && second.success && second.cached);
                assert.equal(calls, 1);
                assert.deepEqual((await loadOverrides(table))[gameId], first.override);
                throw rollback;
            });
        } catch (error) {
            if (error !== rollback) throw error;
            assert.equal(await db.lotteryCatalogOverride.count({ where: { game_id: gameId } }), 0);
            console.log("PostgreSQL local OK: JSONB, segunda leitura sem IA e rollback.");
        } finally {
            await db.$disconnect();
        }
    }
}

verify().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
