import assert from "node:assert/strict";
import { decodeBuildSeed, encodeBuildSeed } from "@/lib/builds-lottery/share-seed";
import { GAME_CATALOG_LIST, getGameCatalog } from "@/data/builds-lottery/registry";
import { GameLotteryCatalogSchema, validateAllCatalogs } from "@/lib/builds-lottery/validators";
import { hybridClass } from "@/data/builds-lottery/catalogs/titan-quest-2.v1_0";
import {
    checkPoolViability,
    createDefaultFilters,
    getEligibleNodesBySlot,
    rerollSingleSlot,
    rollFullBuild,
} from "@/lib/builds-lottery/engine";
import { clearAllLocks, toggleSlotLock } from "@/lib/builds-lottery/smart-locks";

function verifyPool() {
    const filters = createDefaultFilters();
    const poe = getGameCatalog("poe-2");
    const first = rollFullBuild(poe, {}, {}, filters, { rng: () => 0 });
    assert.ok(first.ok);
    const slots = first.slotsByKey;
    const second = rerollSingleSlot(poe, "class", slots, {}, filters, {
        characterName: "Nome escolhido",
        rng: () => 0.99999,
    });
    assert.ok(second.ok);
    assert.notEqual(second.slotsByKey.class.nodeId, slots.class.nodeId);
    assert.deepEqual(second.slotsByKey.weaponCategory, slots.weaponCategory);
    assert.deepEqual(second.slotsByKey.mainSkill, slots.mainSkill);
    assert.equal(second.snapshot.characterName, "Nome escolhido");

    const locked = toggleSlotLock(poe, "ascendancy", slots, {});
    assert.deepEqual(toggleSlotLock(poe, "ascendancy", slots, locked), {});
    const conflict = checkPoolViability(poe, slots, locked, {
        ...filters, excludedNodeIds: [slots.class.nodeId],
    });
    assert.equal(conflict.blockingSlotKey, "class");
    assert.ok(conflict.reason?.includes(slots.class.nodeName));

    // A synthetic 71 x 71 graph exceeds the old 5000 cutoff.
    const d4 = getGameCatalog("diablo-4");
    const classes = Array.from({ length: 71 }, (_, i) => ({ ...d4.nodesBySlot.class[0], id: "c" + i }));
    const parentIds = classes.map(c => c.id);
    const skills = classes.map((_, i) => ({
        ...d4.nodesBySlot.mainSkill[0], id: "s" + i, parentIds, isOffensiveBuildDefining: true,
    }));
    const graph = { ...d4, nodesBySlot: { class: classes, mainSkill: skills } };
    const last = rollFullBuild(graph, {}, {}, filters, { rng: () => 0.999999 });
    assert.ok(last.ok);
    assert.equal(last.totalCombinations, 5041);
    assert.equal(last.slotsByKey.class.nodeId, "c70");
    assert.equal(last.slotsByKey.mainSkill.nodeId, "s70");
    skills[70].parentIds = ["c0", "c70"];
    const shared = toggleSlotLock(graph, "mainSkill", last.slotsByKey, {});
    assert.equal(shared.class, undefined);
    const eligible = getEligibleNodesBySlot(graph, last.slotsByKey, shared, filters);
    assert.deepEqual(eligible.class.map(c => c.id), ["c0", "c70"]);
    assert.deepEqual(eligible.mainSkill.map(c => c.id), ["s70"]);
    const changed = rerollSingleSlot(graph, "class", last.slotsByKey, {}, filters, { rng: () => 0 });
    assert.ok(changed.ok);
    assert.equal(changed.slotsByKey.class.nodeId, "c0");
    assert.equal(changed.slotsByKey.mainSkill.nodeId, "s70");
}

function verifyCatalogIntegrity() {
    const poe = getGameCatalog("poe-2");
    const orphan = structuredClone(poe);
    orphan.nodesBySlot.ascendancy[0].parentIds = ["missing"];
    assert.equal(GameLotteryCatalogSchema.safeParse(orphan).success, false);
    const emptyClass = structuredClone(poe);
    emptyClass.nodesBySlot.ascendancy = emptyClass.nodesBySlot.ascendancy.filter(
        n => !n.parentIds?.includes(emptyClass.nodesBySlot.class[0].id),
    );
    assert.equal(GameLotteryCatalogSchema.safeParse(emptyClass).success, false);
    const invalidAffinity = structuredClone(poe);
    invalidAffinity.nodesBySlot.weaponCategory[0].affinityClassIds = [poe.nodesBySlot.ascendancy[0].id];
    assert.equal(GameLotteryCatalogSchema.safeParse(invalidAffinity).success, false);
    const extra = structuredClone(poe);
    extra.nodesBySlot.ascendancy.push({ ...poe.nodesBySlot.ascendancy[0], id: "test-asc", name: "Test" });
    assert.ok(GameLotteryCatalogSchema.safeParse(extra).success);
    assert.equal(getGameCatalog("constructor").gameId, "diablo-4");
    const { mastery1, mastery2 } = getGameCatalog("titan-quest-2").nodesBySlot;
    const hybrids = new Set<string>();
    for (const a of mastery1) for (const b of mastery2) {
        if (a.id === b.id) continue;
        const name = hybridClass(a.id, b.id);
        assert.ok(name);
        assert.equal(name, hybridClass(b.id, a.id));
        hybrids.add(name);
    }
    assert.equal(hybrids.size, 15);
}

function main() {
    verifyCatalogIntegrity();
    assert.equal(decodeBuildSeed("v1.invalid"), null);
    assert.equal(decodeBuildSeed("v1." + "A".repeat(8001)), null);
    console.log("1. Validando schemas Zod dos 5 catálogos Dez/2026...");
    const validations = validateAllCatalogs(GAME_CATALOG_LIST);
    for (const item of validations) {
        if (!item.result.success) {
            console.error(`Falha na validação de ${item.gameId}:`, item.result.error.issues);
            process.exit(1);
        }
        console.log(`   [OK] ${item.gameId}`);
    }

    console.log("2. Testando 200 sorteios por jogo (anti-repetição e regras relacionais)...");
    for (const catalog of GAME_CATALOG_LIST) {
        const filters = createDefaultFilters();
        let lastFp: string | null = null;
        let currentSlots = {};

        for (let i = 0; i < 200; i++) {
            const res = rollFullBuild(catalog, currentSlots, {}, filters, {
                lastFingerprint: lastFp,
                chaosEnabled: i % 2 === 0,
            });
            assert.equal(res.ok, true, `Roll failed for ${catalog.gameId}`);
            if (!res.ok) continue;
            if (i === 0) {
                const snapshot = { ...res.snapshot, characterName: "Dragão da Névoa", patchVersion: "legacy" };
                const seed = encodeBuildSeed(snapshot);
                assert.deepEqual(decodeBuildSeed(seed), snapshot);
            }

            if (res.totalCombinations > 1 && lastFp) {
                assert.notEqual(
                    res.snapshot.fingerprint,
                    lastFp,
                    `Consecutive duplicate detected in ${catalog.gameId}`,
                );
            }

            if (catalog.gameId === "titan-quest-2") {
                const m1 = res.slotsByKey["mastery1"].nodeId;
                const m2 = res.slotsByKey["mastery2"].nodeId;
                assert.notEqual(m1, m2, "TQ2 mastery1 and mastery2 must never match");
                const sk = catalog.nodesBySlot["mainSkill"].find(
                    (n) => n.id === res.slotsByKey["mainSkill"].nodeId,
                );
                assert.ok(
                    sk?.parentIds?.includes(m1) || sk?.parentIds?.includes(m2),
                    "TQ2 skill must belong to mastery1 or mastery2",
                );
            }

            if (catalog.gameId === "no-rest-for-the-wicked") {
                const arch = res.slotsByKey["archetype"].nodeId;
                const wp = res.slotsByKey["weaponCategory"].nodeId;
                if (arch === "nrftw-arch-pure-int") {
                    assert.notEqual(wp, "nrftw-wp-greatsword", "Pure INT must never roll Greatsword");
                }
            }

            if (catalog.gameId === "last-epoch") {
                const mas = res.slotsByKey["mastery"].nodeId;
                const sk = catalog.nodesBySlot["mainSkill"].find(
                    (n) => n.id === res.slotsByKey["mainSkill"].nodeId,
                );
                if (sk?.exclusiveParentId) {
                    assert.equal(
                        sk.exclusiveParentId,
                        mas,
                        "Last Epoch exclusive skill must match rolled mastery",
                    );
                }
            }

            lastFp = res.snapshot.fingerprint;
            currentSlots = res.slotsByKey;
        }
        console.log(`   [OK] 200 rolls válidos para ${catalog.gameId}`);
    }

    console.log("3. Testando Smart Locks (ascendente e descendente)...");
    verifyPool();
    const poe2 = getGameCatalog("poe-2");
    const poe2Roll = rollFullBuild(poe2, {}, {}, createDefaultFilters());
    assert.equal(poe2Roll.ok, true);
    if (poe2Roll.ok) {
        // Locking Ascendancy must auto-lock Class
        const locksAsc = toggleSlotLock(poe2, "ascendancy", poe2Roll.slotsByKey, {});
        assert.equal(locksAsc["ascendancy"]?.locked, true);
        assert.equal(locksAsc["class"]?.locked, true);
        assert.equal(locksAsc["class"]?.reason, "auto-parent");

        // Unlocking Class must unlock Ascendancy
        const locksUnlocked = toggleSlotLock(poe2, "class", poe2Roll.slotsByKey, locksAsc);
        assert.equal(locksUnlocked["class"], undefined);
        assert.equal(locksUnlocked["ascendancy"], undefined);

        // Reroll single slot with parent locked
        const locksClass = toggleSlotLock(poe2, "class", poe2Roll.slotsByKey, {});
        const rerolled = rerollSingleSlot(poe2, "ascendancy", poe2Roll.slotsByKey, locksClass, createDefaultFilters());
        const available = getEligibleNodesBySlot(poe2, poe2Roll.slotsByKey, locksClass, createDefaultFilters());
        assert.equal(rerolled.ok, available.ascendancy.length > 1);
        if (rerolled.ok) {
            assert.equal(
                rerolled.slotsByKey["class"].nodeId,
                poe2Roll.slotsByKey["class"].nodeId,
                "Parent class must remain unchanged when rerolling ascendancy",
            );
        }
    }

    // PoE 2 respectClassAffinity toggle test
    const poe2AffinityFilters = { ...createDefaultFilters(), respectClassAffinity: true };
    for (let i = 0; i < 40; i++) {
        const res = rollFullBuild(poe2, {}, {}, poe2AffinityFilters);
        assert.equal(res.ok, true);
        if (res.ok) {
            const clsId = res.slotsByKey["class"].nodeId;
            const wcNode = poe2.nodesBySlot["weaponCategory"].find(
                (n) => n.id === res.slotsByKey["weaponCategory"].nodeId,
            );
            assert.ok(
                wcNode?.affinityClassIds?.includes(clsId),
                `With respectClassAffinity=true, ${wcNode?.id} must match ${clsId}`,
            );
        }
    }
    console.log("   [OK] Smart Locks e PoE2 respectClassAffinity");

    console.log("4. Testando prevenção de edge cases (filtros vazios)...");
    const d4 = getGameCatalog("diablo-4");
    const allClassIds = d4.nodesBySlot["class"].map((c) => c.id);
    const emptyFilter = { ...createDefaultFilters(), excludedNodeIds: allClassIds };
    const viability = checkPoolViability(d4, {}, clearAllLocks(), emptyFilter);
    assert.equal(viability.isViable, false);
    assert.equal(viability.totalCombinations, 0);
    const failedRoll = rollFullBuild(d4, {}, clearAllLocks(), emptyFilter);
    assert.equal(failedRoll.ok, false);
    console.log("   [OK] Edge case de filtro vazio tratado sem loop infinito");

    console.log("\n✅ TODOS OS TESTES DO BUILDS LOTTERY PASSARAM COM SUCESSO!");
}

main();
