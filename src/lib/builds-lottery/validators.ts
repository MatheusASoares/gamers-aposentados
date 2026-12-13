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

export const CatalogNodeSchema = z.object({
    id: z.string().min(1),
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
    slotKey: z.string().min(1),
    label: z.string().min(1),
    slotRole: SlotRoleSchema,
    dependsOnSlots: z.array(z.string().min(1)),
    distinctFromSlot: z.string().min(1).optional(),
    filterableInExclusions: z.boolean(),
});

export const ChaosModifierSchema = z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    restriction: z.string().min(1),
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
                urlTemplate: z.string().min(1),
            }),
        ),
        slots: z.array(SlotDefinitionSchema).min(2),
        nodesBySlot: z.record(z.string(), z.array(CatalogNodeSchema)),
        nameGeneratorPool: z.object({
            prefixesByTag: z.record(z.string(), z.array(z.string().min(1))),
            cores: z.array(z.string().min(1)).min(3),
            titlesByArchetype: z.record(z.string(), z.array(z.string().min(1))),
        }),
        chaosModifiers: z.array(ChaosModifierSchema).min(5),
    })
    .superRefine((catalog, ctx) => {
        const slotKeys = new Set(catalog.slots.map((s) => s.slotKey));
        const allNodeIds = new Set<string>();
        const nodeToSlot = new Map<string, string>();

        for (const slot of catalog.slots) {
            const nodes = catalog.nodesBySlot[slot.slotKey];
            if (!nodes || nodes.length === 0) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `[${catalog.gameId}] Slot "${slot.slotKey}" has no nodes.`,
                });
                continue;
            }

            for (const depSlot of slot.dependsOnSlots) {
                if (!slotKeys.has(depSlot)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `[${catalog.gameId}] Slot "${slot.slotKey}" depends on unknown slot "${depSlot}".`,
                    });
                }
            }

            if (slot.distinctFromSlot && !slotKeys.has(slot.distinctFromSlot)) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `[${catalog.gameId}] Slot "${slot.slotKey}" references unknown distinctFromSlot "${slot.distinctFromSlot}".`,
                });
            }

            for (const node of nodes) {
                if (node.slotRole !== slot.slotRole) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `[${catalog.gameId}] Node "${node.id}" role "${node.slotRole}" does not match slot role "${slot.slotRole}".`,
                    });
                }
                if (!node.isActionEquipable) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `[${catalog.gameId}] Node "${node.id}" must have isActionEquipable: true.`,
                    });
                }
                for (const tag of node.tags) {
                    if (FORBIDDEN_CATALOG_TAGS.has(tag)) {
                        ctx.addIssue({
                            code: z.ZodIssueCode.custom,
                            message: `[${catalog.gameId}] Node "${node.id}" contains forbidden tag "${tag}".`,
                        });
                    }
                }
                if (slot.slotKey !== "mastery2" && allNodeIds.has(node.id)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `[${catalog.gameId}] Duplicate node id "${node.id}".`,
                    });
                }
                allNodeIds.add(node.id);
                nodeToSlot.set(node.id, slot.slotKey);
            }
        }

        // Cross-reference parentIds, exclusiveParentId, and affinityClassIds
        for (const slot of catalog.slots) {
            const nodes = catalog.nodesBySlot[slot.slotKey] ?? [];
            const validParentIds = new Set(
                slot.dependsOnSlots.flatMap((depKey) =>
                    (catalog.nodesBySlot[depKey] ?? []).map((n) => n.id),
                ),
            );

            for (const node of nodes) {
                if (slot.dependsOnSlots.length > 0) {
                    if (!node.parentIds || node.parentIds.length === 0) {
                        ctx.addIssue({
                            code: z.ZodIssueCode.custom,
                            message: `[${catalog.gameId}] Dependent node "${node.id}" in slot "${slot.slotKey}" must declare parentIds.`,
                        });
                    } else {
                        for (const pid of node.parentIds) {
                            if (!validParentIds.has(pid)) {
                                ctx.addIssue({
                                    code: z.ZodIssueCode.custom,
                                    message: `[${catalog.gameId}] Node "${node.id}" references orphan parentId "${pid}".`,
                                });
                            }
                        }
                    }
                }

                if (node.exclusiveParentId && !allNodeIds.has(node.exclusiveParentId)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `[${catalog.gameId}] Node "${node.id}" references orphan exclusiveParentId "${node.exclusiveParentId}".`,
                    });
                }

                if (node.affinityClassIds) {
                    for (const cid of node.affinityClassIds) {
                        if (!allNodeIds.has(cid)) {
                            ctx.addIssue({
                                code: z.ZodIssueCode.custom,
                                message: `[${catalog.gameId}] Node "${node.id}" references orphan affinityClassId "${cid}".`,
                            });
                        }
                    }
                }
            }
        }

        // Game-specific invariants
        if (catalog.gameId === "diablo-4") {
            const classes = catalog.nodesBySlot["class"] ?? [];
            if (classes.length !== 8) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `[diablo-4] Expected 8 classes, found ${classes.length}.`,
                });
            }
            const skills = catalog.nodesBySlot["mainSkill"] ?? [];
            for (const cls of classes) {
                const offensiveCount = skills.filter(
                    (s) => s.isOffensiveBuildDefining && s.parentIds?.includes(cls.id),
                ).length;
                if (offensiveCount < 3) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `[diablo-4] Class "${cls.id}" must have at least 3 offensive build-defining skills (found ${offensiveCount}).`,
                    });
                }
            }
        }

        if (catalog.gameId === "poe-2") {
            const classes = catalog.nodesBySlot["class"] ?? [];
            const ascendancies = catalog.nodesBySlot["ascendancy"] ?? [];
            const weaponCategories = catalog.nodesBySlot["weaponCategory"] ?? [];
            const skills = catalog.nodesBySlot["mainSkill"] ?? [];

            if (classes.length !== 12) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `[poe-2] Expected 12 classes, found ${classes.length}.`,
                });
            }
            if (ascendancies.length !== 36) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `[poe-2] Expected 36 ascendancies, found ${ascendancies.length}.`,
                });
            }
            if (weaponCategories.length !== 14) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `[poe-2] Expected 14 weapon categories, found ${weaponCategories.length}.`,
                });
            }
            for (const asc of ascendancies) {
                if (!asc.parentIds || asc.parentIds.length !== 1) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `[poe-2] Ascendancy "${asc.id}" must have exactly 1 parent class.`,
                    });
                }
            }
            for (const wc of weaponCategories) {
                const offensiveSkills = skills.filter(
                    (s) => s.isOffensiveBuildDefining && s.parentIds?.includes(wc.id),
                );
                if (offensiveSkills.length === 0) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `[poe-2] Weapon category "${wc.id}" has no offensive mainSkill.`,
                    });
                }
            }
        }

        if (catalog.gameId === "last-epoch") {
            const classes = catalog.nodesBySlot["class"] ?? [];
            const masteries = catalog.nodesBySlot["mastery"] ?? [];
            const skills = catalog.nodesBySlot["mainSkill"] ?? [];
            if (classes.length !== 5 || masteries.length !== 15) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `[last-epoch] Expected 5 classes and 15 masteries.`,
                });
            }
            for (const mastery of masteries) {
                const classId = mastery.parentIds?.[0];
                const validSkills = skills.filter(
                    (s) =>
                        s.isOffensiveBuildDefining &&
                        s.parentIds?.includes(classId ?? "") &&
                        (!s.exclusiveParentId || s.exclusiveParentId === mastery.id),
                );
                if (validSkills.length === 0) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `[last-epoch] Mastery "${mastery.id}" has no offensive mainSkill.`,
                    });
                }
            }
        }
    });

export const RolledSlotEntrySchema = z.object({
    slotKey: z.string().min(1),
    slotLabel: z.string().min(1),
    slotRole: SlotRoleSchema,
    nodeId: z.string().min(1),
    nodeName: z.string().min(1),
    description: z.string().optional(),
    tags: z.array(z.string()),
    themeColor: z.string().optional(),
});

export const RollSnapshotSchema = z.object({
    gameId: SupportedGameIdSchema,
    gameTitle: z.string().min(1),
    patchVersion: z.string().min(1),
    seasonLabel: z.string().min(1),
    systemModel: CatalogSystemModelSchema,
    slots: z.array(RolledSlotEntrySchema).min(2),
    chaosModifier: ChaosModifierSchema.nullable(),
    characterName: z.string().min(1).max(80),
    fingerprint: z.string().min(1),
    rolledAt: z.string().min(1),
});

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
