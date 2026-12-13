import type { CatalogNode, GameLotteryCatalog } from "@/types/builds-lottery";
import { SHARED_CHAOS_MODIFIERS } from "../shared-chaos-modifiers";

const TQ2_MASTERIES_BASE: Array<Omit<CatalogNode, "slotRole">> = [
    { id: "tq2-warfare", name: "Warfare", description: "Mestre de armas, fúria marcial e golpes duplos.", tags: ["melee", "physical"], themeColor: "#ef4444", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-earth", name: "Earth", description: "Piroclastos vulcânicos, magma e armaduras de pedra.", tags: ["fire", "earth", "aoe"], themeColor: "#f97316", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-storm", name: "Storm", description: "Relâmpagos olímpicos, geada e tempestades arcanas.", tags: ["lightning", "cold", "spell"], themeColor: "#38bdf8", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-rogue", name: "Rogue", description: "Veneno mortal, sangramento, arcos e lâminas ocultas.", tags: ["poison", "bleed", "agile"], themeColor: "#22c55e", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-spirit", name: "Spirit", description: "Dreno vital, necromancia e magia do submundo.", tags: ["vitality", "summon", "curse"], themeColor: "#bd0df2", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-nature", name: "Nature", description: "Guardiões da floresta, pragas botânicas e lobos.", tags: ["poison", "summon", "healing"], themeColor: "#10b981", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-defense", name: "Defense", description: "Falange espartana, escudos e contra-ataques pesados.", tags: ["shield", "physical", "armor"], themeColor: "#fbbf24", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-forge", name: "Forge", description: "Artífice de Hefesto com autômatos e runas explosivas.", tags: ["fire", "construct", "trap"], themeColor: "#f59e0b", isOffensiveBuildDefining: true, isActionEquipable: true },
];

export const TITAN_QUEST_2_CATALOG: GameLotteryCatalog = {
    gameId: "titan-quest-2",
    title: "Titan Quest 2",
    shortTitle: "Titan Quest 2",
    systemModel: "dual-mastery-skill",
    patchMeta: {
        patchVersion: "1.0.0",
        seasonLabel: "Versão 1.0 • Universal",
        updatedAtLabel: "Atualizado em Dez/2026",
    },
    plannerLinks: [
        {
            label: "TQ2 Database",
            domain: "tq2db.com",
            urlTemplate: "https://tq2db.com/",
        },
    ],
    slots: [
        {
            slotKey: "mastery1",
            label: "Maestria Primária",
            slotRole: "primaryClass",
            dependsOnSlots: [],
            filterableInExclusions: true,
        },
        {
            slotKey: "mastery2",
            label: "Maestria Secundária",
            slotRole: "secondaryClass",
            dependsOnSlots: [],
            distinctFromSlot: "mastery1",
            filterableInExclusions: false,
        },
        {
            slotKey: "mainSkill",
            label: "Skill Ativa Principal",
            slotRole: "mainSkill",
            dependsOnSlots: ["mastery1", "mastery2"],
            filterableInExclusions: true,
        },
    ],
    nodesBySlot: {
        mastery1: TQ2_MASTERIES_BASE.map((m) => ({ ...m, slotRole: "primaryClass" })),
        mastery2: TQ2_MASTERIES_BASE.map((m) => ({ ...m, slotRole: "secondaryClass" })),
        mainSkill: [
            // Warfare
            { id: "tq2-sk-whirlwind", name: "Whirlwind", slotRole: "mainSkill", parentIds: ["tq2-warfare"], tags: ["melee", "aoe", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-leap-strike", name: "Spartan Leap", slotRole: "mainSkill", parentIds: ["tq2-warfare"], tags: ["melee", "slam", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-war-horn", name: "War Horn", slotRole: "mainSkill", parentIds: ["tq2-warfare"], tags: ["utility", "stun"], isOffensiveBuildDefining: false, isActionEquipable: true },
            // Earth
            { id: "tq2-sk-eruption", name: "Eruption", slotRole: "mainSkill", parentIds: ["tq2-earth"], tags: ["fire", "aoe", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-volcanic-orb", name: "Volcanic Orb", slotRole: "mainSkill", parentIds: ["tq2-earth"], tags: ["fire", "projectile", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-stone-form", name: "Stone Form", slotRole: "mainSkill", parentIds: ["tq2-earth"], tags: ["defensive", "utility"], isOffensiveBuildDefining: false, isActionEquipable: true },
            // Storm
            { id: "tq2-sk-lightning-bolt", name: "Lightning Bolt", slotRole: "mainSkill", parentIds: ["tq2-storm"], tags: ["lightning", "ranged", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-ice-shards", name: "Ice Shards", slotRole: "mainSkill", parentIds: ["tq2-storm"], tags: ["cold", "projectile", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-thunderball", name: "Thunderball", slotRole: "mainSkill", parentIds: ["tq2-storm"], tags: ["lightning", "aoe", "stun"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Rogue
            { id: "tq2-sk-lethal-strike", name: "Lethal Strike", slotRole: "mainSkill", parentIds: ["tq2-rogue"], tags: ["melee", "bleed", "crit"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-throwing-knife", name: "Throwing Knife", slotRole: "mainSkill", parentIds: ["tq2-rogue"], tags: ["poison", "projectile"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-flash-powder", name: "Flash Powder", slotRole: "mainSkill", parentIds: ["tq2-rogue"], tags: ["utility", "defensive"], isOffensiveBuildDefining: false, isActionEquipable: true },
            // Spirit
            { id: "tq2-sk-ternion-attack", name: "Ternion Attack", slotRole: "mainSkill", parentIds: ["tq2-spirit"], tags: ["vitality", "projectile", "staff"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-life-drain", name: "Life Drain", slotRole: "mainSkill", parentIds: ["tq2-spirit"], tags: ["vitality", "leech", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-summon-liche", name: "Summon Liche King", slotRole: "mainSkill", parentIds: ["tq2-spirit"], tags: ["summon", "vitality"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Nature
            { id: "tq2-sk-plague", name: "Plague", slotRole: "mainSkill", parentIds: ["tq2-nature"], tags: ["poison", "dot", "spread"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-call-wild", name: "Call of the Wild", slotRole: "mainSkill", parentIds: ["tq2-nature"], tags: ["summon", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-briar-ward", name: "Briar Ward", slotRole: "mainSkill", parentIds: ["tq2-nature"], tags: ["defensive", "utility"], isOffensiveBuildDefining: false, isActionEquipable: true },
            // Defense
            { id: "tq2-sk-shield-charge", name: "Shield Charge", slotRole: "mainSkill", parentIds: ["tq2-defense"], tags: ["shield", "melee", "mobility"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-batter", name: "Batter", slotRole: "mainSkill", parentIds: ["tq2-defense"], tags: ["shield", "aoe", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Forge
            { id: "tq2-sk-runic-mine", name: "Runic Mine", slotRole: "mainSkill", parentIds: ["tq2-forge"], tags: ["fire", "trap", "aoe"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "tq2-sk-automaton", name: "Deploy Automaton", slotRole: "mainSkill", parentIds: ["tq2-forge"], tags: ["construct", "fire", "summon"], isOffensiveBuildDefining: true, isActionEquipable: true },
        ],
    },
    nameGeneratorPool: {
        prefixesByTag: {
            fire: ["Vulcânico", "Olimpiano", "Forjado", "Rubro"],
            lightning: ["Tempestuoso", "Trovejante", "Celeste", "Fulgurante"],
            vitality: ["Estígio", "Espectral", "Fúnebre", "Sombrio"],
            poison: ["Peçonhento", "Herbal", "Arcaico", "Selvagem"],
            default: ["Helênico", "Titânico", "Mítico", "Errante"],
        },
        cores: ["Leonidas", "Thalassa", "Kassandra", "Ajax", "Nyx", "Orpheus", "Perseus", "Athene"],
        titlesByArchetype: {
            default: ["do Olimpo", "do Submundo", "de Esparta", "da Acrópole"],
        },
    },
    chaosModifiers: SHARED_CHAOS_MODIFIERS,
};
