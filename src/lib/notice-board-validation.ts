import { z } from "zod";

export const NOTICE_BOARD_TITLE_MAX = 140;
export const NOTICE_BOARD_PLATFORM_MAX = 80;
export const NOTICE_BOARD_IGDB_CONTEXT_MAX = 2500;
export const NOTICE_BOARD_SEARCH_CONTEXT_MAX = 4500;

export const NOTICE_BOARD_MIN_CONTRACTS = 3;
export const NOTICE_BOARD_MAX_CONTRACTS = 12;
export const NOTICE_BOARD_CONTRACT_TITLE_MIN = 3;
export const NOTICE_BOARD_CONTRACT_TITLE_MAX = 120;
export const NOTICE_BOARD_CONTRACT_OBJECTIVE_MIN = 10;
export const NOTICE_BOARD_CONTRACT_OBJECTIVE_MAX = 600;

export function getRecommendedContractRange(
    hltbTime: number | null,
    isMainQuest: boolean
): { min: number; max: number; label: string } {
    if (hltbTime !== null) {
        if (hltbTime < 10) {
            return { min: 4, max: 5, label: "4 a 5 contratos (jogo curto < 10h)" };
        }
        if (hltbTime < 25) {
            return { min: 6, max: 8, label: "6 a 8 contratos (campanha média de 10h a 25h)" };
        }
        if (hltbTime < 45) {
            return { min: 8, max: 10, label: "8 a 10 contratos (campanha longa de 25h a 45h)" };
        }
        return { min: 10, max: 12, label: "10 a 12 contratos (campanha épica >= 45h)" };
    }

    if (isMainQuest) {
        return {
            min: 6,
            max: 9,
            label: "6 a 9 contratos (campanha principal sem estimativa HLTB)",
        };
    }

    return { min: 4, max: 5, label: "4 a 5 contratos (jogo curto sem estimativa HLTB)" };
}

export type NoticeBoardActionResult =
    | { success: true; cached?: boolean }
    | { success: false; error: string };

/**
 * Safe domain error whose message can be returned directly to the client.
 * Prevents leaking raw Prisma, SDK, or internal stack errors.
 */
export class NoticeBoardDomainError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "NoticeBoardDomainError";
    }
}

export function getSafeNoticeBoardErrorMessage(error: unknown, fallbackMessage: string): string {
    if (error instanceof NoticeBoardDomainError && error.message.trim().length > 0) {
        return error.message;
    }
    return fallbackMessage;
}

export const noticeBoardGameIdSchema = z
    .string({ error: "ID do jogo inválido." })
    .trim()
    .uuid("ID do jogo inválido.");

export const contractProgressIdSchema = z
    .string({ error: "ID do progresso do contrato inválido." })
    .trim()
    .uuid("ID do progresso do contrato inválido.");

export function parseNoticeBoardGameId(
    gameId: unknown
): { success: true; data: string } | { success: false; error: string } {
    const parsed = noticeBoardGameIdSchema.safeParse(gameId);
    if (!parsed.success) {
        return {
            success: false,
            error: parsed.error.issues[0]?.message || "ID do jogo inválido.",
        };
    }
    return { success: true, data: parsed.data };
}

export function parseContractProgressId(
    contractProgressId: unknown
): { success: true; data: string } | { success: false; error: string } {
    const parsed = contractProgressIdSchema.safeParse(contractProgressId);
    if (!parsed.success) {
        return {
            success: false,
            error: parsed.error.issues[0]?.message || "ID do progresso do contrato inválido.",
        };
    }
    return { success: true, data: parsed.data };
}

/**
 * DB-first RBAC rule (C1-1 A):
 * Global GUILD_MASTER OR active guild LEADER when the game is linked to the active guild.
 */
export function canUserClearNoticeBoard(params: {
    isGlobalGuildMaster: boolean;
    activeGuildRole: "LEADER" | "MEMBER" | null;
    hasGuildGameLink: boolean;
}): boolean {
    return (
        params.isGlobalGuildMaster ||
        (params.activeGuildRole === "LEADER" && params.hasGuildGameLink)
    );
}

/**
 * Sanitizes short untrusted fields interpolated inside delimited XML-like prompt tags.
 */
export function sanitizePromptField(
    value: string | null | undefined,
    maxLength: number,
    fallback: string
): string {
    if (typeof value !== "string") {
        return fallback;
    }

    const cleaned = value
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        .replace(/```+/g, "")
        .replace(/[<>]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, maxLength)
        .trim();

    return cleaned.length > 0 ? cleaned : fallback;
}

/**
 * Truncates and neutralizes closing XML tags inside longer untrusted context blocks.
 */
export function truncatePromptContext(
    value: string | null | undefined,
    maxLength: number
): string {
    if (typeof value !== "string") {
        return "";
    }

    const cleaned = value
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
        .replace(/<\//g, "< /")
        .trim();

    if (cleaned.length <= maxLength) {
        return cleaned;
    }

    const suffix = "\n[...contexto truncado]";
    const sliceLimit = Math.max(0, maxLength - suffix.length);
    return `${cleaned.slice(0, sliceLimit).trimEnd()}${suffix}`;
}

export const generatedContractItemSchema = z.object({
    sequence_order: z
        .number({ error: "Ordem de sequência inválida." })
        .int("Ordem de sequência deve ser inteira.")
        .min(1, "Ordem de sequência deve começar em 1.")
        .max(
            NOTICE_BOARD_MAX_CONTRACTS,
            `Ordem de sequência não pode exceder ${NOTICE_BOARD_MAX_CONTRACTS}.`
        ),
    title: z
        .string({ error: "Título do contrato inválido." })
        .trim()
        .min(
            NOTICE_BOARD_CONTRACT_TITLE_MIN,
            `Título do contrato deve ter ao menos ${NOTICE_BOARD_CONTRACT_TITLE_MIN} caracteres.`
        )
        .max(
            NOTICE_BOARD_CONTRACT_TITLE_MAX,
            `Título do contrato deve ter no máximo ${NOTICE_BOARD_CONTRACT_TITLE_MAX} caracteres.`
        ),
    objective: z
        .string({ error: "Objetivo do contrato inválido." })
        .trim()
        .min(
            NOTICE_BOARD_CONTRACT_OBJECTIVE_MIN,
            `Objetivo do contrato deve ter ao menos ${NOTICE_BOARD_CONTRACT_OBJECTIVE_MIN} caracteres.`
        )
        .max(
            NOTICE_BOARD_CONTRACT_OBJECTIVE_MAX,
            `Objetivo do contrato deve ter no máximo ${NOTICE_BOARD_CONTRACT_OBJECTIVE_MAX} caracteres.`
        ),
    progress_percentage: z
        .number({ error: "Porcentagem de progresso inválida." })
        .int("Porcentagem de progresso deve ser inteira.")
        .min(1, "Porcentagem de progresso deve ser entre 1 e 100.")
        .max(100, "Porcentagem de progresso deve ser entre 1 e 100."),
});

export type GeneratedContract = z.infer<typeof generatedContractItemSchema>;

export const generatedContractsSchema = z
    .array(generatedContractItemSchema, {
        error: "A resposta da IA deve ser uma lista de contratos.",
    })
    .min(
        NOTICE_BOARD_MIN_CONTRACTS,
        `A IA deve retornar ao menos ${NOTICE_BOARD_MIN_CONTRACTS} contratos.`
    )
    .max(
        NOTICE_BOARD_MAX_CONTRACTS,
        `A IA deve retornar no máximo ${NOTICE_BOARD_MAX_CONTRACTS} contratos.`
    )
    .superRefine((items, ctx) => {
        let prevPercentage = 0;

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const expectedOrder = i + 1;

            if (item.sequence_order !== expectedOrder) {
                ctx.addIssue({
                    code: "custom",
                    path: [i, "sequence_order"],
                    message: `sequence_order deve ser contíguo (esperado ${expectedOrder}, recebido ${item.sequence_order}).`,
                });
            }

            if (item.progress_percentage <= prevPercentage) {
                ctx.addIssue({
                    code: "custom",
                    path: [i, "progress_percentage"],
                    message: "progress_percentage deve ser estritamente crescente entre os contratos.",
                });
            }

            prevPercentage = item.progress_percentage;
        }

        const last = items[items.length - 1];
        if (last && last.progress_percentage !== 100) {
            ctx.addIssue({
                code: "custom",
                path: [items.length - 1, "progress_percentage"],
                message: "O último contrato deve terminar exatamente em 100%.",
            });
        }
    });

/**
 * Validates raw parsed JSON returned by Gemini.
 * Sorts a shallow copy by sequence_order ONLY when every item has a unique finite integer sequence_order,
 * so unsorted valid arrays normalize cleanly while duplicates always fail validation.
 */
export function parseGeneratedContracts(
    raw: unknown
): { success: true; data: GeneratedContract[] } | { success: false; error: string } {
    let candidate: unknown = raw;

    if (Array.isArray(raw) && raw.length > 0) {
        const seenOrders = new Set<number>();
        let canSafelySort = true;

        for (const entry of raw) {
            if (typeof entry !== "object" || entry === null || !("sequence_order" in entry)) {
                canSafelySort = false;
                break;
            }
            const order = (entry as { sequence_order?: unknown }).sequence_order;
            if (typeof order !== "number" || !Number.isInteger(order) || !Number.isFinite(order)) {
                canSafelySort = false;
                break;
            }
            if (seenOrders.has(order)) {
                canSafelySort = false;
                break;
            }
            seenOrders.add(order);
        }

        if (canSafelySort) {
            candidate = [...raw].sort(
                (a, b) =>
                    (a as { sequence_order: number }).sequence_order -
                    (b as { sequence_order: number }).sequence_order
            );
        }
    }

    const parsed = generatedContractsSchema.safeParse(candidate);
    if (!parsed.success) {
        return {
            success: false,
            error:
                parsed.error.issues[0]?.message ||
                "Os contratos gerados pela IA não atenderam aos critérios de validação.",
        };
    }

    return { success: true, data: parsed.data };
}
