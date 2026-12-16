import type { GameLotteryCatalog } from "@/types/builds-lottery";
import { SHARED_CHAOS_MODIFIERS } from "../shared-chaos-modifiers";

// PoE2DB: Ascendancy_class and Skill_Gems. Affinities are optional thematic filters.
// Abyssal Lich is a variant, not a separate starting ascendancy.
const ascendancies = {
    warrior: ["Titan", "Warbringer", "Smith of Kitava"],
    mercenary: ["Witchhunter", "Gemling Legionnaire", "Tactician"],
    ranger: ["Deadeye", "Pathfinder"],
    huntress: ["Amazon", "Ritualist", "Spirit Walker"],
    monk: ["Invoker", "Acolyte of Chayula", "Martial Artist"],
    shadow: ["Assassin", "Infiltrator"],
    sorceress: ["Stormweaver", "Chronomancer", "Disciple of Varashta"],
    witch: ["Infernalist", "Blood Mage", "Lich"],
    druid: ["Shaman", "Oracle"],
    duelist: ["Master at Arms", "Knight"],
};

const categories = [
    ["Mace", ["warrior", "druid"], ["Rolling Slam", "Earthshatter", "Molten Blast", "Volcanic Fissure"]],
    ["Sword", ["duelist", "warrior"], ["Bloodied Blade", "Charged Slash", "Cyclone", "Perforate"]],
    ["Crossbow", ["mercenary"], ["Galvanic Rounds", "Explosive Shot", "Plasma Blast", "Explosive Grenade"]],
    ["Bow", ["ranger", "huntress"], ["Lightning Arrow", "Poisonburst Arrow", "Ice Shot", "Rain of Arrows"]],
    ["Spear", ["huntress", "duelist"], ["Lightning Spear", "Whirling Slash", "Explosive Spear", "Rake"]],
    ["Quarterstaff", ["monk"], ["Tempest Flurry", "Ice Strike", "Falling Thunder", "Storm Wave"]],
    ["Dagger & Trap", ["shadow"], ["Ethereal Knives", "Viper Strike", "Fire Trap", "Cobra Lash"]],
    ["Elemental", ["sorceress", "monk"], ["Spark", "Comet", "Flameblast", "Firestorm"]],
    ["Occult", ["witch", "shadow"], ["Essence Drain", "Unearth", "Hexblast", "Bonestorm"]],
    ["Primal", ["druid"], ["Furious Slam", "Lunar Assault", "Volcano", "Cross Slash"]],
] as const;

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const active = { isOffensiveBuildDefining: true, isActionEquipable: true };

export const POE_2_CATALOG: GameLotteryCatalog = {
    gameId: "poe-2",
    title: "Path of Exile 2",
    shortTitle: "PoE 2",
    systemModel: "class-ascendancy-weapon-gem",
    patchMeta: {
        patchVersion: "1.0.0",
        seasonLabel: "Path of Exile 2 • 1.0",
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
            { id: "poe2-mercenary", name: "Mercenary", slotRole: "primaryClass", tags: ["str-dex", "crossbow"], themeColor: "#f59e0b", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-ranger", name: "Ranger", slotRole: "primaryClass", tags: ["dex", "bow"], themeColor: "#22c55e", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-huntress", name: "Huntress", slotRole: "primaryClass", tags: ["dex", "spear"], themeColor: "#10b981", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-monk", name: "Monk", slotRole: "primaryClass", tags: ["dex-int", "quarterstaff"], themeColor: "#06b6d4", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-shadow", name: "Shadow", slotRole: "primaryClass", tags: ["dex-int", "trap", "dagger"], themeColor: "#6366f1", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-sorceress", name: "Sorceress", slotRole: "primaryClass", tags: ["int", "elemental"], themeColor: "#38bdf8", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-witch", name: "Witch", slotRole: "primaryClass", tags: ["int", "occult", "minion"], themeColor: "#bd0df2", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-druid", name: "Druid", slotRole: "primaryClass", tags: ["str-int", "primal"], themeColor: "#84cc16", isOffensiveBuildDefining: true, isActionEquipable: true },
            { id: "poe2-duelist", name: "Duelist", slotRole: "primaryClass", tags: ["str-dex", "sword"], themeColor: "#f43f5e", isOffensiveBuildDefining: true, isActionEquipable: true },
        ],
        ascendancy: Object.entries(ascendancies).flatMap(([parent, names]) =>
            names.map(name => ({
                ...active, id: "poe2-asc-" + slug(name), name, slotRole: "specialization" as const,
                parentIds: ["poe2-" + parent], tags: [parent],
            })),
        ),
        weaponCategory: categories.map(([name, classes]) => ({
            ...active, id: "poe2-wc-" + slug(name), name, slotRole: "weaponCategory",
            affinityClassIds: classes.map(c => "poe2-" + c), tags: [slug(name)],
        })),
        mainSkill: categories.flatMap(([category, , gems]) =>
            gems.map(name => ({
                ...active, id: "poe2-gem-" + slug(name), name, slotRole: "mainSkill" as const,
                parentIds: ["poe2-wc-" + slug(category)], tags: [slug(category)],
            })),
        ),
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
