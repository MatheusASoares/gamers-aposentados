import { z } from "zod";
import type { QuestType } from "@prisma/client";
import { isValidScreenshotUrl } from "./file-validation";

/**
 * Erro de regra de negócio seguro para exibição ao usuário (evita vazamento de erros Prisma).
 */
export class QuestDomainError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "QuestDomainError";
    }
}

/**
 * URL de imagem opcional validada contra a allowlist de screenshots/covers seguros.
 */
export const optionalScreenshotUrlSchema = z
    .string()
    .trim()
    .refine((u) => u === "" || isValidScreenshotUrl(u), {
        message: "URL de imagem inválida ou não permitida.",
    })
    .nullable()
    .optional();

/**
 * Schema de validação para identificador de jogo em ações de quest
 */
export const questGameIdSchema = z
    .string({ message: "O ID do jogo é obrigatório." })
    .trim()
    .min(1, "O ID do jogo é obrigatório.")
    .max(100, "ID do jogo inválido.");

/**
 * Schema de validação para atualização de progresso de quests (0% a 100%)
 */
export const updateQuestProgressSchema = z.object({
    gameId: questGameIdSchema,
    percentage: z
        .number({ message: "A porcentagem de progresso deve ser um número." })
        .int("A porcentagem de progresso deve ser um número inteiro.")
        .min(0, "A porcentagem de progresso deve ser no mínimo 0%.")
        .max(100, "A porcentagem de progresso deve ser no máximo 100%."),
});

export type UpdateQuestProgressInput = z.infer<typeof updateQuestProgressSchema>;

/**
 * Schema de validação para entrada de jogo pessoal (setPersonalActiveQuest / rollPersonalQuest).
 */
export const personalGameInputSchema = z.object({
    title: z
        .string({ message: "O título do jogo é obrigatório." })
        .trim()
        .min(1, "O título do jogo é obrigatório.")
        .max(200, "Título do jogo muito longo."),
    igdb_id: z
        .union([z.string(), z.number()])
        .transform((val) => String(val).trim())
        .refine((val) => val.length <= 100, "ID da IGDB inválido.")
        .nullable()
        .optional(),
    cover_url: optionalScreenshotUrlSchema,
    artwork_url: optionalScreenshotUrlSchema,
    quest_type: z.enum(["MAIN_QUEST", "SIDE_QUEST"]),
    hltb_time: z
        .number()
        .finite()
        .min(0, "Tempo HLTB inválido.")
        .max(2000, "Tempo HLTB inválido.")
        .nullable()
        .optional(),
    platform: z.string().trim().max(100, "Plataforma inválida.").nullable().optional(),
});

/**
 * Schema de validação para sorteio solo de quests pessoais (2 a 4 candidatos únicos).
 */
export const rollPersonalQuestSchema = z.object({
    questType: z.enum(["MAIN_QUEST", "SIDE_QUEST"]),
    candidates: z
        .array(personalGameInputSchema)
        .min(2, "São necessários pelo menos 2 jogos para sortear.")
        .max(4, "O sorteio solo aceita no máximo 4 jogos.")
        .refine((items) => {
            const seenIgdb = new Set<string>();
            const seenTitles = new Set<string>();
            for (const item of items) {
                const normalizedTitle = item.title.trim().toLowerCase();
                if (seenTitles.has(normalizedTitle)) {
                    return false;
                }
                seenTitles.add(normalizedTitle);
                if (item.igdb_id && item.igdb_id.trim().length > 0) {
                    const normalizedIgdb = item.igdb_id.trim();
                    if (seenIgdb.has(normalizedIgdb)) {
                        return false;
                    }
                    seenIgdb.add(normalizedIgdb);
                }
            }
            return true;
        }, "Os jogos candidatos para o sorteio devem ser únicos."),
});

/**
 * Schema de validação para cada indicação em saveSelections.
 */
export const gameSelectionSchema = z.object({
    igdbId: z.string().trim().min(1, "ID do jogo inválido.").max(100, "ID do jogo inválido."),
    nome: z.string().trim().min(1, "Nome do jogo inválido.").max(200, "Nome do jogo muito longo."),
    imageUrl: z
        .string()
        .trim()
        .refine((u) => u === "" || isValidScreenshotUrl(u), {
            message: "URL de imagem inválida ou não permitida.",
        }),
});

/**
 * Schema de validação para entrada de jogo especial (proposeSpecialGame / insertSpecialGame).
 */
export const specialGameInputSchema = z.object({
    id: z.string().trim().min(1).max(100).optional(),
    igdbId: z.string().trim().max(100).nullable().optional(),
    nome: z
        .string({ message: "Nome do jogo é obrigatório." })
        .trim()
        .min(1, "Nome do jogo é obrigatório.")
        .max(200, "Nome do jogo muito longo."),
    imageUrl: optionalScreenshotUrlSchema,
});

/**
 * Calcula quórum de aprovação e limite de rejeição por maioria simples para Pausa Ativa.
 * - N = 1: aprova com 1, rejeita com 1
 * - N = 2: aprova com 2, rejeita com 1
 * - N = 3: aprova com 2, rejeita com 2
 * - N = 4: aprova com 3, rejeita com 2
 */
export function calculateSpecialProposalThresholds(activeMemberCount: number): {
    approvalQuorum: number;
    rejectThreshold: number;
} {
    const memberCount = Math.max(1, activeMemberCount);
    const approvalQuorum = memberCount === 1 ? 1 : Math.max(2, Math.floor(memberCount / 2) + 1);
    const rejectThreshold = Math.max(1, memberCount - approvalQuorum + 1);
    return { approvalQuorum, rejectThreshold };
}

interface ProgressWithQuestType {
    quest_type?: QuestType | null;
    game: { quest_type: QuestType };
}

/**
 * Resolve a categoria efetiva da jornada do usuário:
 * prioriza GameProgress.quest_type e faz fallback para Game.quest_type (registros legados).
 */
export function resolveProgressQuestType(progress: ProgressWithQuestType): QuestType {
    return progress.quest_type ?? progress.game.quest_type;
}

/**
 * Filtro Prisma (GameProgressWhereInput) por categoria efetiva, compatível com registros legados
 * em que GameProgress.quest_type é NULL.
 */
export function buildProgressQuestTypeWhere(questType: QuestType) {
    return {
        OR: [
            { quest_type: questType },
            { quest_type: null, game: { quest_type: questType } },
        ],
    };
}
