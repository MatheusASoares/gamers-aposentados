import type { CatalogNode, GameLotteryCatalog } from "@/types/builds-lottery";
import { SHARED_CHAOS_MODIFIERS } from "../shared-chaos-modifiers";

const TQ2_MASTERIES_BASE: Array<Omit<CatalogNode, "slotRole">> = [
    { id: "tq2-warfare", name: "Warfare", description: "Mestre de armas, fúria marcial e golpes duplos.", tags: ["melee", "physical"], themeColor: "#ef4444", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-earth", name: "Earth", description: "Piroclastos vulcânicos, magma e armaduras de pedra.", tags: ["fire", "earth", "aoe"], themeColor: "#f97316", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-storm", name: "Storm", description: "Relâmpagos olímpicos, geada e tempestades arcanas.", tags: ["lightning", "cold", "spell"], themeColor: "#38bdf8", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-rogue", name: "Rogue", description: "Veneno mortal, sangramento, arcos e lâminas ocultas.", tags: ["poison", "bleed", "agile"], themeColor: "#22c55e", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-spirit", name: "Spirit", description: "Dreno vital, necromancia e magia do submundo.", tags: ["vitality", "summon", "curse"], themeColor: "#bd0df2", isOffensiveBuildDefining: true, isActionEquipable: true },
    { id: "tq2-forge", name: "Forge", description: "Artífice de Hefesto com autômatos e runas explosivas.", tags: ["fire", "construct", "trap"], themeColor: "#f59e0b", isOffensiveBuildDefining: true, isActionEquipable: true },
];

const skills = {
    earth: ["Fissure", "Roiling Magma", "Core Dweller", "Volcanic Eruption"],
    storm: ["Ice Shards", "Call Lightning", "Cyclone", "Tempest"],
    warfare: ["Heavy Attack", "Sweeping Strike", "Rain of Arrows"],
    rogue: ["Lethal Strike", "Trick Shot", "Bladespin"],
    forge: ["Blade Trap", "Sentry", "Automaton"],
    spirit: ["Chthonic Pulse", "Eidolon Guard", "Soul Vortex", "Death Nova"],
};

const hybrids: Record<string, string> = {
    "earth-storm": "Elementalist", "earth-warfare": "Battlemage", "earth-rogue": "Ashstalker",
    "earth-forge": "Devastator", "earth-spirit": "Tombwarden", "forge-rogue": "Saboteur",
    "forge-storm": "Stormwright", "forge-warfare": "Bastion", "forge-spirit": "Awakener",
    "rogue-storm": "Stormblade", "rogue-warfare": "Reaver", "rogue-spirit": "Phantom",
    "spirit-storm": "Frosthand", "spirit-warfare": "Revenant", "storm-warfare": "Tempest",
};

export function hybridClass(firstId: string, secondId: string): string | undefined {
    return hybrids[[firstId, secondId].map(id => id.replace(/^tq2-/, "")).sort().join("-")];
}

export const TITAN_QUEST_2_CATALOG: GameLotteryCatalog = {
    gameId: "titan-quest-2",
    title: "Titan Quest 2",
    shortTitle: "Titan Quest 2",
    systemModel: "dual-mastery-skill",
    patchMeta: {
        patchVersion: "0.7.2",
        seasonLabel: "Acesso antecipado • Spirit",
        updatedAtLabel: "Atualizado em Dez/2026",
    },
    plannerLinks: [
        {
            label: "ARPGDB",
            domain: "arpgdb.com",
            urlTemplate: "https://arpgdb.com/titan-quest-2/",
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
        mainSkill: Object.entries(skills).flatMap(([mastery, names]) =>
            names.map(name => ({
                id: "tq2-sk-" + name.toLowerCase().replaceAll(" ", "-"),
                name, slotRole: "mainSkill" as const, parentIds: ["tq2-" + mastery],
                tags: [mastery], isOffensiveBuildDefining: true, isActionEquipable: true,
            })),
        ),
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
