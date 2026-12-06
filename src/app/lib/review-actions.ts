"use server";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

import { z } from "zod";

import { calculateReviewXP, recalculateUserXPAndLevel } from "./xp-engine";
import { recalculateUserGuildsXPAndLevelCore as recalculateUserGuildsXPAndLevel } from "@/lib/guild-gamification-sync";
import { isValidScreenshotUrl } from "@/lib/file-validation";

const screenshotUrlSchema = z.string().refine(
    (url) => isValidScreenshotUrl(url),
    {
        message: "URL de screenshot não permitida. Apenas imagens enviadas pelo sistema ou de provedores autorizados são aceitas.",
    }
);

const baseReviewSchema = z.object({
    rating: z.number().int("A nota deve ser um número inteiro").min(0, "A nota deve ser no mínimo 0").max(10, "A nota deve ser no máximo 10"),
    difficulty: z.number().int("A dificuldade deve ser um número inteiro").min(1, "A dificuldade deve ser no mínimo 1").max(5, "A dificuldade deve ser no máximo 5").optional(),
    hoursPlayed: z.number().int("Horas jogadas devem ser um número inteiro").min(0, "Horas jogadas não podem ser negativas").max(10000, "Horas jogadas inválidas").optional(),
    reviewText: z.string().max(10000, "A review deve ter no máximo 10.000 caracteres").optional(),
    screenshots: z.array(screenshotUrlSchema).max(10, "Máximo de 10 screenshots por review").optional(),
});


const createReviewSchema = baseReviewSchema.extend({
    gameId: z.string().min(1, "O ID do jogo é obrigatório"),
});

type CreateReviewParams = z.infer<typeof createReviewSchema>;

export async function createReview(params: CreateReviewParams) {
    try {
        const session = await auth();

        if (!session?.user?.id) {
            return { success: false, error: "Usuário não autenticado" };
        }

        const validation = createReviewSchema.safeParse(params);
        if (!validation.success) {
            return {
                success: false,
                error: validation.error.issues[0]?.message || "Dados inválidos."
            };
        }

        const userId = session.user.id;
        const { gameId, rating, difficulty, hoursPlayed, reviewText, screenshots } = validation.data;

        const completedProgress = await prisma.gameProgress.findUnique({
            where: {
                user_id_game_id: {
                    user_id: userId,
                    game_id: gameId,
                },
            },
            select: { status: true },
        });

        if (!completedProgress || completedProgress.status !== "COMPLETED") {
            return { success: false, error: "Você só pode avaliar jogos que concluiu." };
        }

        // Verifica se o usuário já fez review deste jogo (regra de negócio opcional, mas boa)
        const existingReview = await prisma.review.findFirst({
            where: {
                user_id: userId,
                game_id: gameId,
            },
        });

        if (existingReview) {
            return { success: false, error: "Você já avaliou este jogo." };
        }

        const validScreenshots = screenshots || [];

        const review = await prisma.review.create({
            data: {
                rating,
                difficulty,
                hours_played: hoursPlayed,
                review_text: reviewText,
                screenshots: validScreenshots,
                game_id: gameId,
                user_id: userId,
            },
        });

        const xpBonus = calculateReviewXP({ reviewText, screenshots: validScreenshots });
        await recalculateUserXPAndLevel(userId);
        await recalculateUserGuildsXPAndLevel(userId);

        revalidatePath("/guild");
        revalidatePath("/reviews");
        revalidatePath("/profile");
        revalidatePath("/");
        
        return { success: true, review, xpEarned: xpBonus };
    } catch (error: unknown) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            return { success: false, error: "Você já avaliou este jogo." };
        }
        console.error("[createReview] Erro catastrófico:", error);
        const errorMessage = error instanceof Error ? error.message : "Servidor indisponível";
        return { 
            success: false, 
            error: "Erro inesperado ao salvar review: " + errorMessage 
        };
    }
}


export async function deleteReview(reviewId: string) {
    const session = await auth();

    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    try {
        const review = await prisma.review.findUnique({
            where: { id: reviewId },
        });

        if (!review) {
            return { success: false, error: "Review não encontrada." };
        }

        if (review.user_id !== session.user.id) {
            return { success: false, error: "Você não tem permissão para deletar esta review." };
        }

        await prisma.review.delete({
            where: { id: reviewId },
        });

        await recalculateUserXPAndLevel(session.user.id);
        await recalculateUserGuildsXPAndLevel(session.user.id);

        revalidatePath("/guild");
        revalidatePath("/reviews");
        revalidatePath("/profile");
        revalidatePath("/");
        return { success: true };
    } catch (error: unknown) {
        console.error("Erro ao deletar review:", error);
        return { success: false, error: "Erro interno ao deletar a review" };
    }
}

const updateReviewSchema = baseReviewSchema.extend({
    reviewId: z.string().min(1, "O ID da review é obrigatório"),
});

type UpdateReviewParams = z.infer<typeof updateReviewSchema>;


export async function updateReview(params: UpdateReviewParams) {
    const session = await auth();

    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    const validation = updateReviewSchema.safeParse(params);
    if (!validation.success) {
        return {
            success: false,
            error: validation.error.issues[0]?.message || "Dados inválidos."
        };
    }

    const { reviewId, rating, difficulty, hoursPlayed, reviewText, screenshots } = validation.data;

    try {
        const review = await prisma.review.findUnique({
            where: { id: reviewId },
        });

        if (!review) {
            return { success: false, error: "Review não encontrada." };
        }

        if (review.user_id !== session.user.id) {
            return { success: false, error: "Você não tem permissão para editar esta review." };
        }

        const validScreenshots = screenshots || [];

        const updatedReview = await prisma.review.update({
            where: { id: reviewId },
            data: {
                rating,
                difficulty,
                hours_played: hoursPlayed,
                review_text: reviewText,
                screenshots: validScreenshots,
            },
        });

        await recalculateUserXPAndLevel(session.user.id);
        await recalculateUserGuildsXPAndLevel(session.user.id);

        revalidatePath("/guild");
        revalidatePath("/reviews");
        revalidatePath("/profile");
        revalidatePath("/");
        return { success: true, review: updatedReview };
    } catch (error: unknown) {
        console.error("Erro ao atualizar review:", error);
        return { success: false, error: "Erro interno ao atualizar a review" };
    }
}
