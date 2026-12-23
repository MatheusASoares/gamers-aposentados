import { z } from "zod";

export const GUILD_NAME_MIN = 3;
export const GUILD_NAME_MAX = 35;
export const GUILD_DESCRIPTION_MAX = 200;
export const GUILD_INVITE_CODE_MIN = 3;
export const GUILD_INVITE_CODE_MAX = 25;
export const GUILD_INVITE_CODE_REGEX = /^[A-Z0-9-]+$/;
export const GUILD_NOMINATIONS_MIN = 1;
export const GUILD_NOMINATIONS_MAX = 6;
export const DEFAULT_MAIN_QUEST_NOMINATIONS = 2;
export const DEFAULT_SIDE_QUEST_NOMINATIONS = 3;

export const GUILD_QUEST_MODES = ["ONLY_MAIN", "MAIN_AND_SIDE"] as const;
export type GuildQuestMode = (typeof GUILD_QUEST_MODES)[number];

export const guildNameSchema = z
    .string({ error: "O nome da guilda deve ser um texto válido." })
    .trim()
    .min(
        GUILD_NAME_MIN,
        `O nome da guilda deve ter entre ${GUILD_NAME_MIN} e ${GUILD_NAME_MAX} caracteres.`
    )
    .max(
        GUILD_NAME_MAX,
        `O nome da guilda deve ter entre ${GUILD_NAME_MIN} e ${GUILD_NAME_MAX} caracteres.`
    );

export const guildDescriptionSchema = z
    .string({ error: "A descrição da guilda deve ser um texto válido." })
    .trim()
    .max(
        GUILD_DESCRIPTION_MAX,
        `A descrição da guilda deve ter no máximo ${GUILD_DESCRIPTION_MAX} caracteres.`
    )
    .transform((val) => (val.length > 0 ? val : null));

export const guildInviteCodeSchema = z
    .string({ error: "O código de convite deve ser um texto válido." })
    .trim()
    .transform((val) => val.toUpperCase())
    .pipe(
        z
            .string()
            .min(
                GUILD_INVITE_CODE_MIN,
                `O código de convite deve ter entre ${GUILD_INVITE_CODE_MIN} e ${GUILD_INVITE_CODE_MAX} caracteres.`
            )
            .max(
                GUILD_INVITE_CODE_MAX,
                `O código de convite deve ter entre ${GUILD_INVITE_CODE_MIN} e ${GUILD_INVITE_CODE_MAX} caracteres.`
            )
            .regex(
                GUILD_INVITE_CODE_REGEX,
                "O código de convite deve conter apenas letras (A-Z), números (0-9) e hífen (-)."
            )
    );

export const guildQuestModeSchema = z.enum(GUILD_QUEST_MODES, {
    error: 'Modo de jogo inválido. Escolha "ONLY_MAIN" ou "MAIN_AND_SIDE".',
});

function createNominationQuotaSchema(label: string) {
    return z
        .number({ error: `As indicações de ${label} devem ser um número inteiro válido.` })
        .finite({ error: `As indicações de ${label} devem ser um número inteiro válido.` })
        .int({ error: `As indicações de ${label} devem ser um número inteiro válido.` })
        .min(
            GUILD_NOMINATIONS_MIN,
            `As indicações de ${label} devem estar entre ${GUILD_NOMINATIONS_MIN} e ${GUILD_NOMINATIONS_MAX}.`
        )
        .max(
            GUILD_NOMINATIONS_MAX,
            `As indicações de ${label} devem estar entre ${GUILD_NOMINATIONS_MIN} e ${GUILD_NOMINATIONS_MAX}.`
        );
}

export const mainQuestNominationsSchema = createNominationQuotaSchema("Main Quest");
export const sideQuestNominationsSchema = createNominationQuotaSchema("Side Quest");

export const createGuildSchema = z.object({
    name: guildNameSchema,
    description: guildDescriptionSchema.optional(),
    avatarUrl: z.unknown().optional(),
    questMode: guildQuestModeSchema.optional().default("MAIN_AND_SIDE"),
    mainQuestNominations: mainQuestNominationsSchema
        .optional()
        .default(DEFAULT_MAIN_QUEST_NOMINATIONS),
    sideQuestNominations: sideQuestNominationsSchema.optional(),
});

export const updateGuildSettingsSchema = z.object({
    name: guildNameSchema.optional(),
    description: guildDescriptionSchema.optional(),
    inviteCode: guildInviteCodeSchema.optional(),
    questMode: guildQuestModeSchema.optional(),
    mainQuestNominations: mainQuestNominationsSchema.optional(),
    sideQuestNominations: sideQuestNominationsSchema.optional(),
});

export type ParsedCreateGuildInput = z.infer<typeof createGuildSchema>;
export type ParsedUpdateGuildSettingsInput = z.infer<typeof updateGuildSettingsSchema>;

export type ValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

export function parseCreateGuildInput(input: unknown): ValidationResult<ParsedCreateGuildInput> {
    const result = createGuildSchema.safeParse(input);
    if (!result.success) {
        return {
            ok: false,
            error: result.error.issues[0]?.message ?? "Dados inválidos para criação da guilda.",
        };
    }
    return { ok: true, data: result.data };
}

export function parseUpdateGuildSettingsInput(
    input: unknown
): ValidationResult<ParsedUpdateGuildSettingsInput> {
    const result = updateGuildSettingsSchema.safeParse(input);
    if (!result.success) {
        return {
            ok: false,
            error: result.error.issues[0]?.message ?? "Dados inválidos para atualização da guilda.",
        };
    }
    return { ok: true, data: result.data };
}

export function resolveCreateGuildQuestFields(parsed: ParsedCreateGuildInput) {
    return {
        quest_mode: parsed.questMode,
        main_quest_nominations: parsed.mainQuestNominations,
        side_quest_nominations: parsed.sideQuestNominations ?? DEFAULT_SIDE_QUEST_NOMINATIONS,
        max_active_quests: parsed.questMode === "ONLY_MAIN" ? 1 : 2,
    };
}

export interface GuildSettingsUpdateFields {
    name?: string;
    description?: string | null;
    invite_code?: string;
    quest_mode?: GuildQuestMode;
    main_quest_nominations?: number;
    side_quest_nominations?: number;
    max_active_quests?: number;
}

export function buildGuildSettingsUpdateData(
    parsed: ParsedUpdateGuildSettingsInput
): GuildSettingsUpdateFields {
    const updateData: GuildSettingsUpdateFields = {};

    if (parsed.name !== undefined) {
        updateData.name = parsed.name;
    }

    if (parsed.description !== undefined) {
        updateData.description = parsed.description;
    }

    if (parsed.inviteCode !== undefined) {
        updateData.invite_code = parsed.inviteCode;
    }

    if (parsed.questMode !== undefined) {
        updateData.quest_mode = parsed.questMode;
        updateData.max_active_quests = parsed.questMode === "ONLY_MAIN" ? 1 : 2;
    }

    if (parsed.mainQuestNominations !== undefined) {
        updateData.main_quest_nominations = parsed.mainQuestNominations;
    }

    // Preserve saved side_quest_nominations when switching to ONLY_MAIN.
    if (parsed.questMode !== "ONLY_MAIN" && parsed.sideQuestNominations !== undefined) {
        updateData.side_quest_nominations = parsed.sideQuestNominations;
    }

    return updateData;
}

export function clampNominationForUi(value: number | null | undefined, fallback: number): number {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return fallback;
    }
    return Math.min(Math.max(Math.round(value), GUILD_NOMINATIONS_MIN), GUILD_NOMINATIONS_MAX);
}

export function deriveInviteCodeFromGuildName(name: string): string | null {
    const derived = name
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, GUILD_INVITE_CODE_MAX);

    return derived.length >= GUILD_INVITE_CODE_MIN ? derived : null;
}

export const GUILD_ROLES = ["LEADER", "MEMBER"] as const;
export type GuildRoleInput = (typeof GUILD_ROLES)[number];

export const guildRoleSchema = z.enum(GUILD_ROLES, {
    error: 'Cargo inválido. Escolha "LEADER" ou "MEMBER".',
});

export const guildActiveStatusSchema = z.boolean({
    error: "Status de atividade inválido.",
});

export function parseGuildRole(input: unknown): ValidationResult<GuildRoleInput> {
    const result = guildRoleSchema.safeParse(input);
    if (!result.success) {
        return {
            ok: false,
            error: result.error.issues[0]?.message ?? 'Cargo inválido. Escolha "LEADER" ou "MEMBER".',
        };
    }
    return { ok: true, data: result.data };
}

export function parseGuildActiveStatus(input: unknown): ValidationResult<boolean> {
    const result = guildActiveStatusSchema.safeParse(input);
    if (!result.success) {
        return {
            ok: false,
            error: result.error.issues[0]?.message ?? "Status de atividade inválido.",
        };
    }
    return { ok: true, data: result.data };
}
