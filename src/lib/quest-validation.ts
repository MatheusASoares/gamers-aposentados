import { z } from "zod";
import type { QuestType } from "@prisma/client";

/**
 * Schema de validação para atualização de progresso de quests (0% a 100%)
 */
export const updateQuestProgressSchema = z.object({
    gameId: z.string().min(1, "O ID do jogo é obrigatório."),
    percentage: z
        .number({ message: "A porcentagem de progresso deve ser um número." })
        .int("A porcentagem de progresso deve ser um número inteiro.")
        .min(0, "A porcentagem de progresso deve ser no mínimo 0%.")
        .max(100, "A porcentagem de progresso deve ser no máximo 100%."),
});

export type UpdateQuestProgressInput = z.infer<typeof updateQuestProgressSchema>;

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
