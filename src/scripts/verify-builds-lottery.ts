import assert from "node:assert/strict";
import { GAME_CATALOG_LIST, getGameCatalog } from "@/data/builds-lottery/registry";
import { validateAllCatalogs } from "@/lib/builds-lottery/validators";
import {
    checkPoolViability,
    createDefaultFilters,
    rerollSingleSlot,
    rollFullBuild,
} from "@/lib/builds-lottery/engine";
import { clearAllLocks, toggleSlotLock } from "@/lib/builds-lottery/smart-locks";

function main() {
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
        assert.equal(rerolled.ok, true);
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
