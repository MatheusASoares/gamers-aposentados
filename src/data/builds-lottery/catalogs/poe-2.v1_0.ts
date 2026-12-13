import type { GameLotteryCatalog } from "@/types/builds-lottery";
import { SHARED_CHAOS_MODIFIERS } from "../shared-chaos-modifiers";

export const POE_2_CATALOG: GameLotteryCatalog = {
    gameId: "poe-2",
    title: "Path of Exile 2",
    shortTitle: "PoE 2",
    systemModel: "class-ascendancy-weapon-gem",
    patchMeta: {
        patchVersion: "1.0.0",
        seasonLabel: "Patch 1.0 • Conquerors of Wraeclast",
        updatedAtLabel: "Atualizado em Dez/2026",
    },
    plannerLinks: [
        {
            label: "PoE2DB",
            domain: "poe2db.tw",
            urlTemplate: "https://poe2db.tw/us/",
        },
        {
            label: "Maxroll PoE 2",
            domain: "maxroll.gg",
            urlTemplate: "https://maxroll.gg/poe2/planner/",
        },
    ],
    slots: [
        {
            slotKey: "class",
            label: "Classe",
            slotRole: "primaryClass",
            dependsOnSlots: [],
            filterableInExclusions: true,
        },
        {
            slotKey: "ascendancy",
            label: "Ascendancy",
            slotRole: "specialization",
            dependsOnSlots: ["class"],
            filterableInExclusions: true,
        },
        {
            slotKey: "weaponCategory",
            label: "Categoria de Arma / Skill",
            slotRole: "weaponCategory",
            dependsOnSlots: [],
            filterableInExclusions: true,
        },
        {
            slotKey: "mainSkill",
            label: "Active Skill Gem",
            slotRole: "mainSkill",
            dependsOnSlots: ["weaponCategory"],
            filterableInExclusions: true,
        },
    ],
    nodesBySlot: {
        class: [
            { id: "poe2-warrior", name: "Warrior", slotRole: "primaryClass", tags: ["str", "melee"], themeColor: "#ef4444", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-marauder", name: "Marauder", slotRole: "primaryClass", tags: ["str", "slam", "totem"], themeColor: "#dc2626", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-mercenary", name: "Mercenary", slotRole: "primaryClass", tags: ["str-dex", "crossbow"], themeColor: "#f59e0b", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-ranger", name: "Ranger", slotRole: "primaryClass", tags: ["dex", "bow"], themeColor: "#22c55e", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-huntress", name: "Huntress", slotRole: "primaryClass", tags: ["dex", "spear"], themeColor: "#10b981", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-monk", name: "Monk", slotRole: "primaryClass", tags: ["dex-int", "quarterstaff"], themeColor: "#06b6d4", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-shadow", name: "Shadow", slotRole: "primaryClass", tags: ["dex-int", "trap", "dagger"], themeColor: "#6366f1", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-sorceress", name: "Sorceress", slotRole: "primaryClass", tags: ["int", "elemental"], themeColor: "#38bdf8", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-witch", name: "Witch", slotRole: "primaryClass", tags: ["int", "occult", "minion"], themeColor: "#bd0df2", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-druid", name: "Druid", slotRole: "primaryClass", tags: ["str-int", "primal"], themeColor: "#84cc16", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-templar", name: "Templar", slotRole: "primaryClass", tags: ["str-int", "flail"], themeColor: "#fbbf24", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-duelist", name: "Duelist", slotRole: "primaryClass", tags: ["str-dex", "sword"], themeColor: "#f43f5e", isOffensiveBuildDefining: true, isActionEquipable: true },
        ],
        ascendancy: [
            // Warrior (3)
            { id: "poe2-asc-titan", name: "Titan", slotRole: "specialization", parentIds: ["poe2-warrior"], tags: ["str", "slam", "stun"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-warbringer", name: "Warbringer", slotRole: "specialization", parentIds: ["poe2-warrior"], tags: ["str", "warcry", "totem"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-smith-kitava", name: "Smith of Kitava", slotRole: "specialization", parentIds: ["poe2-warrior"], tags: ["str", "fire", "armor"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Marauder (3)
            { id: "poe2-asc-juggernaut", name: "Juggernaut", slotRole: "specialization", parentIds: ["poe2-marauder"], tags: ["str", "endurance"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-berserker", name: "Berserker", slotRole: "specialization", parentIds: ["poe2-marauder"], tags: ["str", "rage", "attack"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-chieftain", name: "Chieftain", slotRole: "specialization", parentIds: ["poe2-marauder"], tags: ["str", "fire", "totem"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Mercenary (3)
            { id: "poe2-asc-witchhunter", name: "Witchhunter", slotRole: "specialization", parentIds: ["poe2-mercenary"], tags: ["str-dex", "cull", "ward"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-gemling", name: "Gemling Legionnaire", slotRole: "specialization", parentIds: ["poe2-mercenary"], tags: ["str-dex", "gem", "omni"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-tactician", name: "Tactician", slotRole: "specialization", parentIds: ["poe2-mercenary"], tags: ["str-dex", "banner", "pin"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Ranger (3)
            { id: "poe2-asc-deadeye", name: "Deadeye", slotRole: "specialization", parentIds: ["poe2-ranger"], tags: ["dex", "projectile"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-pathfinder", name: "Pathfinder", slotRole: "specialization", parentIds: ["poe2-ranger"], tags: ["dex", "poison", "flask"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-warden", name: "Warden", slotRole: "specialization", parentIds: ["poe2-ranger"], tags: ["dex", "elemental", "ailment"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Huntress (3)
            { id: "poe2-asc-amazon", name: "Amazon", slotRole: "specialization", parentIds: ["poe2-huntress"], tags: ["dex", "crit", "accuracy"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-ritualist", name: "Ritualist", slotRole: "specialization", parentIds: ["poe2-huntress"], tags: ["dex", "corrupted", "blood"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-beastmaster", name: "Beastmaster", slotRole: "specialization", parentIds: ["poe2-huntress"], tags: ["dex", "companion", "bleed"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Monk (3)
            { id: "poe2-asc-invoker", name: "Invoker", slotRole: "specialization", parentIds: ["poe2-monk"], tags: ["dex-int", "lightning", "cold"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-chayula", name: "Acolyte of Chayula", slotRole: "specialization", parentIds: ["poe2-monk"], tags: ["dex-int", "chaos", "leech"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-martial-mystic", name: "Disciple of Thunder", slotRole: "specialization", parentIds: ["poe2-monk"], tags: ["dex-int", "combo", "spirit"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Shadow (3)
            { id: "poe2-asc-assassin", name: "Assassin", slotRole: "specialization", parentIds: ["poe2-shadow"], tags: ["dex-int", "crit", "poison"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-trickster", name: "Trickster", slotRole: "specialization", parentIds: ["poe2-shadow"], tags: ["dex-int", "evasion", "es"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-saboteur", name: "Saboteur", slotRole: "specialization", parentIds: ["poe2-shadow"], tags: ["dex-int", "trap", "mine"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Sorceress (3)
            { id: "poe2-asc-stormweaver", name: "Stormweaver", slotRole: "specialization", parentIds: ["poe2-sorceress"], tags: ["int", "elemental", "shock"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-chronomancer", name: "Chronomancer", slotRole: "specialization", parentIds: ["poe2-sorceress"], tags: ["int", "time", "cooldown"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-pyromancer", name: "Embermage", slotRole: "specialization", parentIds: ["poe2-sorceress"], tags: ["int", "fire", "ignite"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Witch (3)
            { id: "poe2-asc-infernalist", name: "Infernalist", slotRole: "specialization", parentIds: ["poe2-witch"], tags: ["int", "fire", "demon"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-blood-mage", name: "Blood Mage", slotRole: "specialization", parentIds: ["poe2-witch"], tags: ["int", "life", "crit"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-lich", name: "Lich", slotRole: "specialization", parentIds: ["poe2-witch"], tags: ["int", "chaos", "minion"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Druid (3)
            { id: "poe2-asc-shaman", name: "Shaman", slotRole: "specialization", parentIds: ["poe2-druid"], tags: ["str-int", "totem", "storm"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-wildshape", name: "Skinchanger", slotRole: "specialization", parentIds: ["poe2-druid"], tags: ["str-int", "shapeshift", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-warden-grove", name: "Grovekeeper", slotRole: "specialization", parentIds: ["poe2-druid"], tags: ["str-int", "nature", "poison"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Templar (3)
            { id: "poe2-asc-inquisitor", name: "Inquisitor", slotRole: "specialization", parentIds: ["poe2-templar"], tags: ["str-int", "crit", "elemental"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-hierophant", name: "Hierophant", slotRole: "specialization", parentIds: ["poe2-templar"], tags: ["str-int", "mana", "totem"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-guardian", name: "Guardian", slotRole: "specialization", parentIds: ["poe2-templar"], tags: ["str-int", "block", "holy"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Duelist (3)
            { id: "poe2-asc-gladiator", name: "Gladiator", slotRole: "specialization", parentIds: ["poe2-duelist"], tags: ["str-dex", "bleed", "block"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-slayer", name: "Slayer", slotRole: "specialization", parentIds: ["poe2-duelist"], tags: ["str-dex", "leech", "cull"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-asc-champion", name: "Champion", slotRole: "specialization", parentIds: ["poe2-duelist"], tags: ["str-dex", "impale", "fortify"], isOffensiveBuildDefining: true, isActionEquipable: true },
        ],
        weaponCategory: [
            { id: "poe2-wc-mace", name: "Maces & Hammers", slotRole: "weaponCategory", affinityClassIds: ["poe2-warrior", "poe2-marauder"], tags: ["str", "slam", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-axe", name: "Axes (1H / 2H)", slotRole: "weaponCategory", affinityClassIds: ["poe2-marauder", "poe2-warrior", "poe2-duelist"], tags: ["str", "bleed", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-sword", name: "Swords (1H / 2H)", slotRole: "weaponCategory", affinityClassIds: ["poe2-duelist", "poe2-warrior"], tags: ["str-dex", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-flail", name: "Flails & Shields", slotRole: "weaponCategory", affinityClassIds: ["poe2-templar", "poe2-warrior"], tags: ["str-int", "holy", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-crossbow", name: "Crossbows", slotRole: "weaponCategory", affinityClassIds: ["poe2-mercenary"], tags: ["str-dex", "ammunition", "ranged"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-bow", name: "Bows", slotRole: "weaponCategory", affinityClassIds: ["poe2-ranger", "poe2-duelist"], tags: ["dex", "ranged", "projectile"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-spear", name: "Spears", slotRole: "weaponCategory", affinityClassIds: ["poe2-huntress", "poe2-ranger"], tags: ["dex", "hybrid", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-quarterstaff", name: "Quarterstaves", slotRole: "weaponCategory", affinityClassIds: ["poe2-monk"], tags: ["dex-int", "combo", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-dagger", name: "Daggers", slotRole: "weaponCategory", affinityClassIds: ["poe2-shadow", "poe2-huntress"], tags: ["dex-int", "crit", "poison"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-claw", name: "Claws", slotRole: "weaponCategory", affinityClassIds: ["poe2-shadow", "poe2-monk"], tags: ["dex", "leech", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-elemental-staff", name: "Elemental Staves", slotRole: "weaponCategory", affinityClassIds: ["poe2-sorceress", "poe2-templar"], tags: ["int", "spell", "elemental"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-occult-wand", name: "Occult Wands & Foci", slotRole: "weaponCategory", affinityClassIds: ["poe2-witch", "poe2-sorceress"], tags: ["int", "chaos", "minion"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-primal-talisman", name: "Primal Talismans", slotRole: "weaponCategory", affinityClassIds: ["poe2-druid"], tags: ["str-int", "shapeshift", "nature"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-wc-traps-grenades", name: "Traps, Mines & Grenades", slotRole: "weaponCategory", affinityClassIds: ["poe2-shadow", "poe2-mercenary"], tags: ["dex-int", "trap", "aoe"], isOffensiveBuildDefining: true, isActionEquipable: true },
        ],
        mainSkill: [
            // Maces
            { id: "poe2-gem-rolling-slam", name: "Rolling Slam", slotRole: "mainSkill", parentIds: ["poe2-wc-mace"], tags: ["slam", "physical", "stun"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-earthshatter", name: "Earthshatter", slotRole: "mainSkill", parentIds: ["poe2-wc-mace"], tags: ["slam", "aoe", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-molten-blast", name: "Molten Blast", slotRole: "mainSkill", parentIds: ["poe2-wc-mace"], tags: ["fire", "projectile", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Axes
            { id: "poe2-gem-cleave", name: "Brutal Cleave", slotRole: "mainSkill", parentIds: ["poe2-wc-axe"], tags: ["melee", "bleed", "aoe"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-sunder-axe", name: "Rending Cyclone", slotRole: "mainSkill", parentIds: ["poe2-wc-axe"], tags: ["melee", "channel", "physical"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Swords
            { id: "poe2-gem-lacerate", name: "Lacerate", slotRole: "mainSkill", parentIds: ["poe2-wc-sword"], tags: ["melee", "bleed", "slash"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-flicker-blade", name: "Phantom Slash", slotRole: "mainSkill", parentIds: ["poe2-wc-sword"], tags: ["melee", "agile", "crit"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Flails
            { id: "poe2-gem-shield-charge", name: "Shield Charge", slotRole: "mainSkill", parentIds: ["poe2-wc-flail"], tags: ["shield", "mobility", "defensive"], isOffensiveBuildDefining: false, isActionEquipable: true },
            { id: "poe2-gem-holy-flail-sweep", name: "Sanctified Sweep", slotRole: "mainSkill", parentIds: ["poe2-wc-flail"], tags: ["holy", "melee", "lightning"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-absolution-strike", name: "Absolution Strike", slotRole: "mainSkill", parentIds: ["poe2-wc-flail"], tags: ["holy", "minion", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Crossbows
            { id: "poe2-gem-galvanic-shards", name: "Galvanic Shards", slotRole: "mainSkill", parentIds: ["poe2-wc-crossbow"], tags: ["lightning", "ranged", "shock"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-explosive-shot", name: "Explosive Shot", slotRole: "mainSkill", parentIds: ["poe2-wc-crossbow"], tags: ["fire", "aoe", "ranged"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-plasma-blast", name: "Plasma Blast", slotRole: "mainSkill", parentIds: ["poe2-wc-crossbow"], tags: ["lightning", "channel", "ranged"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Bows
            { id: "poe2-gem-lightning-arrow", name: "Lightning Arrow", slotRole: "mainSkill", parentIds: ["poe2-wc-bow"], tags: ["lightning", "bow", "aoe"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-poisonburst-arrow", name: "Poisonburst Arrow", slotRole: "mainSkill", parentIds: ["poe2-wc-bow"], tags: ["poison", "dot", "bow"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-ice-shot", name: "Ice Shot", slotRole: "mainSkill", parentIds: ["poe2-wc-bow"], tags: ["cold", "bow", "freeze"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Spears
            { id: "poe2-gem-lightning-spear", name: "Lightning Spear", slotRole: "mainSkill", parentIds: ["poe2-wc-spear"], tags: ["lightning", "ranged", "spear"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-whirling-slash", name: "Whirling Slash", slotRole: "mainSkill", parentIds: ["poe2-wc-spear"], tags: ["physical", "melee", "aoe"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Quarterstaves
            { id: "poe2-gem-tempest-flurry", name: "Tempest Flurry", slotRole: "mainSkill", parentIds: ["poe2-wc-quarterstaff"], tags: ["lightning", "combo", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-ice-strike", name: "Ice Strike", slotRole: "mainSkill", parentIds: ["poe2-wc-quarterstaff"], tags: ["cold", "combo", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-falling-thunder", name: "Falling Thunder", slotRole: "mainSkill", parentIds: ["poe2-wc-quarterstaff"], tags: ["lightning", "slam", "charge"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Daggers
            { id: "poe2-gem-viper-strike", name: "Viper Strike", slotRole: "mainSkill", parentIds: ["poe2-wc-dagger"], tags: ["poison", "dot", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-blade-vortex", name: "Ethereal Blades", slotRole: "mainSkill", parentIds: ["poe2-wc-dagger"], tags: ["physical", "crit", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Claws
            { id: "poe2-gem-venom-gyre", name: "Venom Gyre", slotRole: "mainSkill", parentIds: ["poe2-wc-claw"], tags: ["poison", "projectile", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-blood-talon", name: "Rending Talons", slotRole: "mainSkill", parentIds: ["poe2-wc-claw"], tags: ["bleed", "leech", "melee"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Elemental Staves
            { id: "poe2-gem-spark", name: "Spark", slotRole: "mainSkill", parentIds: ["poe2-wc-elemental-staff"], tags: ["lightning", "projectile", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-comet", name: "Comet", slotRole: "mainSkill", parentIds: ["poe2-wc-elemental-staff"], tags: ["cold", "aoe", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-flameblast", name: "Flameblast", slotRole: "mainSkill", parentIds: ["poe2-wc-elemental-staff"], tags: ["fire", "channel", "ignite"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-frost-wall", name: "Frost Wall", slotRole: "mainSkill", parentIds: ["poe2-wc-elemental-staff"], tags: ["cold", "utility", "defensive"], isOffensiveBuildDefining: false, isActionEquipable: true },
            // Occult Wands & Foci
            { id: "poe2-gem-essence-drain", name: "Essence Drain", slotRole: "mainSkill", parentIds: ["poe2-wc-occult-wand"], tags: ["chaos", "dot", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-unearth", name: "Unearth", slotRole: "mainSkill", parentIds: ["poe2-wc-occult-wand"], tags: ["minion", "bone", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-hexblast", name: "Hexblast", slotRole: "mainSkill", parentIds: ["poe2-wc-occult-wand"], tags: ["chaos", "aoe", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Primal Talismans
            { id: "poe2-gem-maul-bear", name: "Werebear Maul", slotRole: "mainSkill", parentIds: ["poe2-wc-primal-talisman"], tags: ["shapeshift", "physical", "slam"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-tornado-druid", name: "Volcanic Fissure", slotRole: "mainSkill", parentIds: ["poe2-wc-primal-talisman"], tags: ["fire", "earth", "aoe"], isOffensiveBuildDefining: true, isActionEquipable: true },
            // Traps, Mines & Grenades
            { id: "poe2-gem-explosive-grenade", name: "Explosive Grenade", slotRole: "mainSkill", parentIds: ["poe2-wc-traps-grenades"], tags: ["fire", "trap", "aoe"], isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-gem-lightning-trap", name: "Arcane Shock Trap", slotRole: "mainSkill", parentIds: ["poe2-wc-traps-grenades"], tags: ["lightning", "trap", "spell"], isOffensiveBuildDefining: true, isActionEquipable: true },
        ],
    },
    nameGeneratorPool: {
        prefixesByTag: {
            chaos: ["Exilado", "Corrupto", "Profano", "Vaal"],
            lightning: ["Tempestuoso", "Galvânico", "Voltaico", "Fulgurante"],
            fire: ["Infernal", "Cinzento", "Abrasador", "Karui"],
            cold: ["Glacial", "Frígido", "Cristalino", "Invernal"],
            poison: ["Tóxico", "Pútrido", "Serpentino", "Letal"],
            default: ["Anti-Meta", "Exilado", "Insano", "Soberano"],
        },
        cores: ["Maligaro", "Varek", "Solari", "Kaom", "Doryani", "Nyx", "Caelum", "Rhoa"],
        titlesByArchetype: {
            "poe2-warrior": ["de Oriath", "Quebra-Mapas"],
            "poe2-witch": ["do Pacto", "da Morte"],
            "poe2-monk": ["do Vazio", "dos Ventos"],
            "poe2-ranger": ["da Floresta", "Furtivo"],
            default: ["de Wraeclast", "do Atlas", "Sem Guia"],
        },
    },
    chaosModifiers: SHARED_CHAOS_MODIFIERS,
};
