import type { GameLotteryCatalog } from "@/types/builds-lottery";
import { SHARED_CHAOS_MODIFIERS } from "../shared-chaos-modifiers";

export const LAST_EPOCH_CATALOG: GameLotteryCatalog = {
    gameId: "last-epoch",
    title: "Last Epoch",
    shortTitle: "Last Epoch",
    systemModel: "class-mastery-skill",
    patchMeta: {
        patchVersion: "1.5.6-S5",
        seasonLabel: "Season 5 • Patch 1.5.6",
        updatedAtLabel: "Atualizado em Dez/2026",
    },
    plannerLinks: [
        {
            label: "Last Epoch Tools",
            domain: "lastepochtools.com",
            urlTemplate: "https://www.lastepochtools.com/planner/",
        },
        {
            label: "Maxroll Last Epoch",
            domain: "maxroll.gg",
            urlTemplate: "https://maxroll.gg/last-epoch/planner/",
        },
    ],
    slots: [
        {
            slotKey: "class",
            label: "Classe Base",
            slotRole: "primaryClass",
            dependsOnSlots: [],
            filterableInExclusions: true,
        },
        {
            slotKey: "mastery",
            label: "Mastery",
            slotRole: "specialization",
            dependsOnSlots: ["class"],
            filterableInExclusions: true,
        },
        {
            slotKey: "mainSkill",
            label: "Skill Ativa Equipável",
            slotRole: "mainSkill",
            dependsOnSlots: ["class"],
            filterableInExclusions: true,
        },
    ],
    nodesBySlot: {
        class: [
            { id: "le-sentinel", name: "Sentinel", slotRole: "primaryClass", tags: ["melee", "armor", "void-fire"], themeColor: "#f59e0b", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-mage", name: "Mage", slotRole: "primaryClass", tags: ["spell", "elemental", "ward"], themeColor: "#38bdf8", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-primalist", name: "Primalist", slotRole: "primaryClass", tags: ["totem", "companion", "nature"], themeColor: "#22c55e", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-rogue", name: "Rogue", slotRole: "primaryClass", tags: ["bow", "dagger", "agile"], themeColor: "#fb7185", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-acolyte", name: "Acolyte", slotRole: "primaryClass", tags: ["necrotic", "minion", "curse"], themeColor: "#bd0df2", isOffensiveBuildDefining: true, isActionEquipable: true },
        ],
        mastery: [
            // Sentinel
            { id: "le-mas-void-knight", name: "Void Knight", slotRole: "specialization", parentIds: ["le-sentinel"], tags: ["void", "echo"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-mas-forge-guard", name: "Forge Guard", slotRole: "specialization", parentIds: ["le-sentinel"], tags: ["fire", "armor", "minion"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-mas-paladin", name: "Paladin", slotRole: "specialization", parentIds: ["le-sentinel"], tags: ["fire", "healing", "holy"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Mage
            { id: "le-mas-sorcerer", name: "Sorcerer", slotRole: "specialization", parentIds: ["le-mage"], tags: ["elemental", "mana"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-mas-spellblade", name: "Spellblade", slotRole: "specialization", parentIds: ["le-mage"], tags: ["melee", "ward", "elemental"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-mas-runemaster", name: "Runemaster", slotRole: "specialization", parentIds: ["le-mage"], tags: ["runic", "elemental", "ward"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Primalist
            { id: "le-mas-beastmaster", name: "Beastmaster", slotRole: "specialization", parentIds: ["le-primalist"], tags: ["companion", "bleed", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-mas-shaman", name: "Shaman", slotRole: "specialization", parentIds: ["le-primalist"], tags: ["totem", "lightning", "cold"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-mas-druid", name: "Druid", slotRole: "specialization", parentIds: ["le-primalist"], tags: ["shapeshift", "poison", "cold"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Rogue
            { id: "le-mas-bladedancer", name: "Bladedancer", slotRole: "specialization", parentIds: ["le-rogue"], tags: ["shadow", "melee", "bleed"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-mas-marksman", name: "Marksman", slotRole: "specialization", parentIds: ["le-rogue"], tags: ["bow", "elemental", "crit"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-mas-falconer", name: "Falconer", slotRole: "specialization", parentIds: ["le-rogue"], tags: ["trap", "minion", "agile"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Acolyte
            { id: "le-mas-necromancer", name: "Necromancer", slotRole: "specialization", parentIds: ["le-acolyte"], tags: ["minion", "necrotic"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-mas-lich", name: "Lich", slotRole: "specialization", parentIds: ["le-acolyte"], tags: ["necrotic", "poison", "low-life"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-mas-warlock", name: "Warlock", slotRole: "specialization", parentIds: ["le-acolyte"], tags: ["curse", "fire", "necrotic"], isOffensiveBuildDefining: true, isActionEquipable: true },
        ],
        mainSkill: [
            // Sentinel (Base + Exclusivas)
            { id: "le-sk-warpath", name: "Warpath", slotRole: "mainSkill", parentIds: ["le-sentinel"], tags: ["melee", "channel"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-hammer-throw", name: "Hammer Throw", slotRole: "mainSkill", parentIds: ["le-sentinel"], tags: ["throwing", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-erasing-strike", name: "Erasing Strike", slotRole: "mainSkill", parentIds: ["le-sentinel"], exclusiveParentId: "le-mas-void-knight", tags: ["void", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-forge-strike", name: "Forge Strike", slotRole: "mainSkill", parentIds: ["le-sentinel"], exclusiveParentId: "le-mas-forge-guard", tags: ["fire", "minion", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-judgment", name: "Judgement", slotRole: "mainSkill", parentIds: ["le-sentinel"], exclusiveParentId: "le-mas-paladin", tags: ["fire", "holy", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-holy-aura", name: "Holy Aura", slotRole: "mainSkill", parentIds: ["le-sentinel"], exclusiveParentId: "le-mas-paladin", tags: ["holy", "utility"], isOffensiveBuildDefining: false, isActionEquipable: true },
            { id: "le-sk-rebuke", name: "Rebuke", slotRole: "mainSkill", parentIds: ["le-sentinel"], tags: ["defensive", "channel"], isOffensiveBuildDefining: false, isActionEquipable: true },

            // Mage (Base + Exclusivas)
            { id: "le-sk-glacier", name: "Glacier", slotRole: "mainSkill", parentIds: ["le-mage"], tags: ["cold", "aoe", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-lightning-blast", name: "Lightning Blast", slotRole: "mainSkill", parentIds: ["le-mage"], tags: ["lightning", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-meteor", name: "Meteor", slotRole: "mainSkill", parentIds: ["le-mage"], exclusiveParentId: "le-mas-sorcerer", tags: ["fire", "aoe", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-shatter-strike", name: "Shatter Strike", slotRole: "mainSkill", parentIds: ["le-mage"], exclusiveParentId: "le-mas-spellblade", tags: ["cold", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-runic-invocation", name: "Runic Invocation", slotRole: "mainSkill", parentIds: ["le-mage"], exclusiveParentId: "le-mas-runemaster", tags: ["elemental", "runic", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-teleport", name: "Teleport", slotRole: "mainSkill", parentIds: ["le-mage"], tags: ["mobility", "utility"], isOffensiveBuildDefining: false, isActionEquipable: true },

            // Primalist (Base + Exclusivas)
            { id: "le-sk-swipe", name: "Swipe", slotRole: "mainSkill", parentIds: ["le-primalist"], tags: ["melee", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-summon-raptor", name: "Summon Raptor", slotRole: "mainSkill", parentIds: ["le-primalist"], exclusiveParentId: "le-mas-beastmaster", tags: ["companion", "bleed"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-avalanche", name: "Avalanche", slotRole: "mainSkill", parentIds: ["le-primalist"], exclusiveParentId: "le-mas-shaman", tags: ["cold", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-summon-storm-totem", name: "Summon Storm Totem", slotRole: "mainSkill", parentIds: ["le-primalist"], exclusiveParentId: "le-mas-shaman", tags: ["lightning", "totem"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-werebear-form", name: "Werebear Form", slotRole: "mainSkill", parentIds: ["le-primalist"], exclusiveParentId: "le-mas-druid", tags: ["shapeshift", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-maelstrom", name: "Maelstrom", slotRole: "mainSkill", parentIds: ["le-primalist"], tags: ["cold", "utility"], isOffensiveBuildDefining: false, isActionEquipable: true },

            // Rogue (Base + Exclusivas)
            { id: "le-sk-flurry", name: "Flurry", slotRole: "mainSkill", parentIds: ["le-rogue"], tags: ["melee", "bow", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-shadow-cascade", name: "Shadow Cascade", slotRole: "mainSkill", parentIds: ["le-rogue"], description: "Requer 5 pontos em Bladedancer, sem exigir a especialização.", tags: ["shadow", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-dancing-strikes", name: "Dancing Strikes", slotRole: "mainSkill", parentIds: ["le-rogue"], exclusiveParentId: "le-mas-bladedancer", tags: ["melee", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-hail-of-arrows", name: "Hail of Arrows", slotRole: "mainSkill", parentIds: ["le-rogue"], exclusiveParentId: "le-mas-marksman", tags: ["bow", "dot", "aoe"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-detonating-arrow", name: "Detonating Arrow", slotRole: "mainSkill", parentIds: ["le-rogue"], exclusiveParentId: "le-mas-marksman", tags: ["bow", "lightning"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-dive-bomb", name: "Dive Bomb", slotRole: "mainSkill", parentIds: ["le-rogue"], exclusiveParentId: "le-mas-falconer", tags: ["minion", "aoe", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-falconry", name: "Falconry", slotRole: "mainSkill", parentIds: ["le-rogue"], exclusiveParentId: "le-mas-falconer", tags: ["minion", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-smoke-bomb", name: "Smoke Bomb", slotRole: "mainSkill", parentIds: ["le-rogue"], tags: ["defensive", "utility"], isOffensiveBuildDefining: false, isActionEquipable: true },

            // Acolyte (Base + Exclusivas)
            { id: "le-sk-rip-blood", name: "Rip Blood", slotRole: "mainSkill", parentIds: ["le-acolyte"], tags: ["blood", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-summon-wraith", name: "Summon Wraith", slotRole: "mainSkill", parentIds: ["le-acolyte"], exclusiveParentId: "le-mas-necromancer", tags: ["minion", "necrotic"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-reaper-form", name: "Reaper Form", slotRole: "mainSkill", parentIds: ["le-acolyte"], exclusiveParentId: "le-mas-lich", tags: ["shapeshift", "necrotic"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-chthonic-fissure", name: "Chthonic Fissure", slotRole: "mainSkill", parentIds: ["le-acolyte"], exclusiveParentId: "le-mas-warlock", tags: ["fire", "necrotic", "dot"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "le-sk-transplant", name: "Transplant", slotRole: "mainSkill", parentIds: ["le-acolyte"], tags: ["mobility", "utility"], isOffensiveBuildDefining: false, isActionEquipable: true },
        ],
    },
    nameGeneratorPool: {
        prefixesByTag: {
            void: ["Eterno", "Vazio", "Anacrônico", "Sombrio"],
            fire: ["Solar", "Forjado", "Radiante", "Ígneo"],
            cold: ["Glacial", "Rúnico", "Boreal", "Cristalino"],
            minion: ["Necrófago", "Bestial", "Comandante", "Spectral"],
            default: ["Viajante", "Temporal", "Monolítico", "Errante"],
        },
        cores: ["Eterra", "Orobys", "Lagon", "Majasa", "Heorot", "Yulia", "Alric", "Graal"],
        titlesByArchetype: {
            "le-sentinel": ["da Era Divina", "do Monólito"],
            "le-mage": ["da Ruína", "de Maj'Elka"],
            "le-primalist": ["da Tempestade", "Selvagem"],
            "le-rogue": ["do Império", "das Adagas"],
            "le-acolyte": ["do Culto", "Profano"],
        },
    },
    chaosModifiers: SHARED_CHAOS_MODIFIERS,
};
