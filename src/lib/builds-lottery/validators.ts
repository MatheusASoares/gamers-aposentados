import { z } from "zod";
import type { GameLotteryCatalog } from "@/types/builds-lottery";

const FORBIDDEN_CATALOG_TAGS = new Set([
    "support_gem",
    "spirit_buff",
    "aura",
    "meta_gem",
    "unique_granted",
    "permanent_aura",
    "passive_buff",
    "basic_core_attack",
    "passive_proc",
]);

export const SupportedGameIdSchema = z.enum([
    "diablo-4",
    "poe-2",
    "last-epoch",
    "titan-quest-2",
    "no-rest-for-the-wicked",
]);

export const CatalogSystemModelSchema = z.enum([
    "class-to-skill",
    "class-ascendancy-weapon-gem",
    "class-mastery-skill",
    "dual-mastery-skill",
    "attribute-based",
    "class-based",
]);

export const SlotRoleSchema = z.enum([
    "primaryClass",
    "secondaryClass",
    "specialization",
    "weaponCategory",
    "mainSkill",
    "armorWeight",
]);

const key = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,95}$/).refine(value => !(value in Object.prototype));

const layouts = {
    "class-to-skill": ["class", "mainSkill:class"],
    "class-ascendancy-weapon-gem": ["class", "ascendancy:class", "weaponCategory", "mainSkill:weaponCategory"],
    "class-mastery-skill": ["class", "mastery:class", "mainSkill:class"],
    "dual-mastery-skill": ["mastery1", "mastery2", "mainSkill:mastery1:mastery2"],
    "attribute-based": ["archetype", "weaponCategory:archetype", "runeElement", "armorWeight"],
    "class-based": null,
};
const modelsByGame: Record<GameLotteryCatalog["gameId"], string[]> = {
    "diablo-4": ["class-to-skill"],
    "poe-2": ["class-ascendancy-weapon-gem"],
    "last-epoch": ["class-mastery-skill"],
    "titan-quest-2": ["dual-mastery-skill"],
    "no-rest-for-the-wicked": ["attribute-based", "class-based"],
};

export const CatalogNodeSchema = z.object({
    id: key,
    name: z.string().min(1),
    slotRole: SlotRoleSchema,
    description: z.string().optional(),
    tags: z.array(z.string().min(1)),
    themeColor: z.string().optional(),
    iconKey: z.string().optional(),
    parentIds: z.array(z.string().min(1)).optional(),
    exclusiveParentId: z.string().min(1).optional(),
    affinityClassIds: z.array(z.string().min(1)).optional(),
    isOffensiveBuildDefining: z.boolean(),
    isActionEquipable: z.boolean(),
});

export const SlotDefinitionSchema = z.object({
    slotKey: key,
    label: z.string().min(1),
    slotRole: SlotRoleSchema,
    dependsOnSlots: z.array(z.string().min(1)),
    distinctFromSlot: z.string().min(1).optional(),
    filterableInExclusions: z.boolean(),
});

export const ChaosModifierSchema = z.object({
    id: key,
    title: z.string().min(1).max(120),
    restriction: z.string().min(1).max(600),
    difficulty: z.enum(["SPICY", "BRUTAL", "INSANE"]),
});

export const GameLotteryCatalogSchema = z
    .object({
        gameId: SupportedGameIdSchema,
        title: z.string().min(1),
        shortTitle: z.string().min(1),
        systemModel: CatalogSystemModelSchema,
        patchMeta: z.object({
            patchVersion: z.string().min(1),
            seasonLabel: z.string().min(1),
            updatedAtLabel: z.string().min(1),
            transitionNotice: z
                .object({
                    badgeText: z.string().min(1),
                    description: z.string().min(1),
                    nextSystemModel: CatalogSystemModelSchema,
                })
                .optional(),
        }),
        plannerLinks: z.array(
            z.object({
                label: z.string().min(1),
                domain: z.string().min(1),
                urlTemplate: z.string().url().startsWith("https://"),
            }),
        ),
        slots: z.array(SlotDefinitionSchema).min(2),
        nodesBySlot: z.record(key, z.array(CatalogNodeSchema).max(600)),
        nameGeneratorPool: z.object({
            prefixesByTag: z.record(z.string(), z.array(z.string().min(1))),
            cores: z.array(z.string().min(1)).min(3),
            titlesByArchetype: z.record(z.string(), z.array(z.string().min(1))),
        }),
        chaosModifiers: z.array(ChaosModifierSchema).min(5),
    })
    .superRefine((catalog, ctx) => {
        const invalid = (message: string) => ctx.addIssue({
            code: "custom", message: "[" + catalog.gameId + "] " + message,
        });
        const { slots, nodesBySlot: pools, systemModel } = catalog;
        const layout = layouts[systemModel];
        const seen = new Set<string>();
        const ids = new Set<string>();
        const classes = pools.class ?? [];
        const skills = pools.mainSkill ?? [];
        if (!modelsByGame[catalog.gameId].includes(systemModel) ||
            (layout && layout.join("|") !== slots.map(s => [s.slotKey, ...s.dependsOnSlots].join(":")).join("|")) ||
            Object.keys(pools).length !== slots.length || slots.length > 6) {
            invalid("Incompatible slot layout");
            return;
        }

        for (const slot of slots) {
            const { slotKey: name, dependsOnSlots: deps } = slot;
            const nodes = pools[name] ?? [];
            if (!nodes.length || seen.has(name) || deps.some(d => !seen.has(d)) ||
                slot.distinctFromSlot !== (name === "mastery2" ? "mastery1" : undefined)) {
                invalid("Missing, duplicate or misordered slot " + name);
                return;
            }
            seen.add(name);
            const parents = new Set(deps.flatMap(d => pools[d].map(n => n.id)));
            const local = new Set<string>();
            for (const n of nodes) {
                const refs = n.parentIds ?? [];
                if (local.has(n.id) || (ids.has(n.id) && name !== "mastery2") ||
                    (name === "mastery2" && !pools.mastery1.some(m => m.id === n.id && m.name === n.name))) {
                    invalid("Duplicate or mismatched node " + n.id);
                }
                local.add(n.id);
                ids.add(n.id);
                if (n.slotRole !== slot.slotRole || !n.isActionEquipable ||
                    n.tags.some(t => FORBIDDEN_CATALOG_TAGS.has(t))) invalid("Invalid node " + n.id);
                if (Boolean(deps.length) !== Boolean(refs.length) || refs.some(id => !parents.has(id)) ||
                    new Set(refs).size !== refs.length || (slot.slotRole === "specialization" && refs.length !== 1)) {
                    invalid("Invalid parents for " + n.id);
                }
                if (n.exclusiveParentId && (systemModel !== "class-mastery-skill" || name !== "mainSkill" ||
                    !pools.mastery.some(m => m.id === n.exclusiveParentId && refs.length === 1 && refs[0] === m.parentIds?.[0]))) {
                    invalid("Invalid mastery for " + n.id);
                }
                if (n.affinityClassIds && (name !== "weaponCategory" || !n.affinityClassIds.length ||
                    n.affinityClassIds.some(id => !classes.some(c => c.id === id)))) invalid("Invalid affinity for " + n.id);
            }
            for (const id of parents) {
                if (!nodes.some(n => n.parentIds?.includes(id) && (slot.slotRole !== "mainSkill" || n.isOffensiveBuildDefining))) {
                    invalid("No eligible child for " + id);
                }
            }
        }
        if ((pools[slots[0].slotKey]?.length ?? 0) < 2 ||
            (systemModel === "dual-mastery-skill" && pools.mastery1.length !== pools.mastery2.length)) {
            invalid("Insufficient or inconsistent starting choices");
        }
        for (const m of pools.mastery ?? []) {
            if (!skills.some(s => s.isOffensiveBuildDefining && s.parentIds?.includes(m.parentIds?.[0] ?? "") &&
                (!s.exclusiveParentId || s.exclusiveParentId === m.id))) invalid("No offensive skill for " + m.id);
        }
        if (systemModel === "class-ascendancy-weapon-gem") {
            for (const c of classes) {
                if (!pools.weaponCategory.some(w => !w.affinityClassIds || w.affinityClassIds.includes(c.id))) {
                    invalid("No compatible category for " + c.id);
                }
            }
        }
    });

export const RolledSlotEntrySchema = z.object({
    slotKey: key,
    slotLabel: z.string().min(1).max(120),
    slotRole: SlotRoleSchema,
    nodeId: key,
    nodeName: z.string().min(1).max(160),
    description: z.string().max(600).optional(),
    tags: z.array(z.string().max(100)).max(20),
    themeColor: z.string().regex(/^#[a-f0-9]{6}$/i).optional(),
});

export const RollSnapshotSchema = z.object({
    gameId: SupportedGameIdSchema,
    gameTitle: z.string().min(1).max(120),
    patchVersion: z.string().min(1).max(100),
    seasonLabel: z.string().min(1).max(120),
    systemModel: CatalogSystemModelSchema,
    slots: z.array(RolledSlotEntrySchema).min(2).max(6).refine(entries => new Set(entries.map(e => e.slotKey)).size === entries.length),
    chaosModifier: ChaosModifierSchema.nullable(),
    characterName: z.string().min(1).max(80),
    fingerprint: z.string().min(1).max(1200),
    rolledAt: z.string().datetime({ offset: true }),
}).refine(snapshot => modelsByGame[snapshot.gameId].includes(snapshot.systemModel) &&
    snapshot.fingerprint === snapshot.slots.map(s => s.slotKey + ":" + s.nodeId).join("|"),
    "Snapshot inconsistente.");

export const SavedBuildStatusSchema = z.enum([
    "THEORYCRAFTING",
    "PLAYING",
    "COMPLETED",
    "DROPPED",
]);

export const BuildChallengeStatusSchema = z.enum([
    "PENDING",
    "ACCEPTED",
    "COMPLETED",
    "DECLINED",
]);

const optionalSafeUrlSchema = z
    .string()
    .trim()
    .max(500, "O link externo deve ter no máximo 500 caracteres")
    .refine(
        (val) => {
            if (!val) return true;
            try {
                const parsed = new URL(val);
                return parsed.protocol === "https:" || parsed.protocol === "http:";
            } catch {
                return false;
            }
        },
        { message: "Informe uma URL válida iniciando com http:// ou https://" },
    )
    .optional()
    .nullable();

export const SaveBuildInputSchema = z.object({
    snapshot: RollSnapshotSchema,
    customTitle: z.string().trim().min(2, "Título mínimo de 2 caracteres").max(90, "Máximo 90 caracteres"),
    characterName: z.string().trim().min(2).max(80),
    notes: z.string().trim().max(3000, "Notas devem ter no máximo 3.000 caracteres").optional().nullable(),
    externalUrl: optionalSafeUrlSchema,
    status: SavedBuildStatusSchema.default("THEORYCRAFTING"),
    sourceChallengeId: z.string().uuid().optional().nullable(),
});

export const UpdateSavedBuildInputSchema = z.object({
    id: z.string().uuid(),
    customTitle: z.string().trim().min(2, "Título mínimo de 2 caracteres").max(90),
    notes: z.string().trim().max(3000).optional().nullable(),
    externalUrl: optionalSafeUrlSchema,
    status: SavedBuildStatusSchema,
});

export const CreateChallengeInputSchema = z.object({
    recipientId: z.string().uuid("Destinatário inválido"),
    guildId: z.string().uuid().optional().nullable(),
    snapshot: RollSnapshotSchema,
    characterName: z.string().trim().min(2).max(80),
    challengerNote: z.string().trim().max(500, "Mensagem deve ter no máximo 500 caracteres").optional().nullable(),
});

export const RespondChallengeInputSchema = z.object({
    challengeId: z.string().uuid(),
    action: z.enum(["ACCEPT", "DECLINE", "COMPLETE"]),
    proofNote: z.string().trim().max(1000).optional().nullable(),
});

export function validateAllCatalogs(catalogs: GameLotteryCatalog[]) {
    return catalogs.map((catalog) => ({
        gameId: catalog.gameId,
        result: GameLotteryCatalogSchema.safeParse(catalog),
    }));
}
