"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { generateContractsForGame } from "@/services/notice-board-service";
import { recalculateUserXPAndLevel } from "@/app/lib/xp-engine";
import {
    recalculateGuildsXPForUsersCore as recalculateGuildsXPForUsers,
    recalculateUserGuildsXPAndLevelCore as recalculateUserGuildsXPAndLevel,
} from "@/lib/guild-gamification-sync";
import {
    completeContractForUser,
    ensureUserContractProgress,
    uncompleteContractForUser,
} from "@/services/notice-board-progression";
import { getActiveGuild } from "@/app/lib/guild-actions";
import {
    clearNoticeBoardCore,
    generateManualNoticeBoardCore,
    generateNoticeBoardCore,
    type NoticeBoardActionResult,
} from "@/lib/notice-board-core";
import {
    getSafeNoticeBoardErrorMessage,
    parseContractProgressId,
    parseNoticeBoardGameId,
} from "@/lib/notice-board-validation";

export { ensureUserContractProgress };
export type { NoticeBoardActionResult };

export async function generateNoticeBoardAction(gameId: string): Promise<NoticeBoardActionResult> {
    const parsedGameId = parseNoticeBoardGameId(gameId);
    if (!parsedGameId.success) {
        return { success: false, error: parsedGameId.error };
    }

    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    const activeGuild = await getActiveGuild();
    const result = await generateNoticeBoardCore({
        userId: session.user.id,
        gameId: parsedGameId.data,
        activeGuild,
        generateContracts: generateContractsForGame,
    });

    if (result.success) {
        revalidatePath("/");
        revalidatePath("/board");
    }

    return result;
}

/**
 * Cria uma trilha manual/clássica de 4 capítulos para qualquer jogo sem nenhum consumo de IA ou tokens.
 */
export async function generateManualNoticeBoardAction(
    gameId: string,
): Promise<NoticeBoardActionResult> {
    const parsedGameId = parseNoticeBoardGameId(gameId);
    if (!parsedGameId.success) {
        return { success: false, error: parsedGameId.error };
    }

    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    const activeGuild = await getActiveGuild();
    const result = await generateManualNoticeBoardCore({
        userId: session.user.id,
        gameId: parsedGameId.data,
        activeGuild,
    });

    if (result.success) {
        revalidatePath("/");
        revalidatePath("/board");
    }

    return result;
}

export async function clearNoticeBoardAction(gameId: string): Promise<NoticeBoardActionResult> {
    const parsedGameId = parseNoticeBoardGameId(gameId);
    if (!parsedGameId.success) {
        return { success: false, error: parsedGameId.error };
    }

    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    const activeGuild = await getActiveGuild();
    const result = await clearNoticeBoardCore({
        userId: session.user.id,
        gameId: parsedGameId.data,
        activeGuild,
    });

    if (!result.success) {
        return result;
    }

    if (result.affectedUserIds.length > 0) {
        for (const uid of result.affectedUserIds) {
            await recalculateUserXPAndLevel(uid);
        }
        await recalculateGuildsXPForUsers(result.affectedUserIds);
    }

    revalidatePath("/");
    revalidatePath("/board");
    revalidatePath("/quests");
    revalidatePath("/profile");
    revalidatePath("/guild");
    return { success: true };
}

export async function completeContractAction(
    contractProgressId: string,
): Promise<NoticeBoardActionResult> {
    const parsedProgressId = parseContractProgressId(contractProgressId);
    if (!parsedProgressId.success) {
        return { success: false, error: parsedProgressId.error };
    }
    const validProgressId = parsedProgressId.data;

    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    const userId = session.user.id;

    try {
        const result = await completeContractForUser({
            userId,
            contractProgressId: validProgressId,
        });

        if (result.isGameFinished) {
            await recalculateUserXPAndLevel(userId);
        }
        await recalculateUserGuildsXPAndLevel(userId);

        revalidatePath("/");
        revalidatePath("/board");
        revalidatePath("/quests");
        revalidatePath("/profile");
        revalidatePath("/guild");
        return { success: true };
    } catch (error) {
        console.error("Erro em completeContractAction:", error);
        return {
            success: false,
            error: getSafeNoticeBoardErrorMessage(error, "Falha ao completar contrato."),
        };
    }
}

export async function uncompleteContractAction(
    contractProgressId: string,
): Promise<NoticeBoardActionResult> {
    const parsedProgressId = parseContractProgressId(contractProgressId);
    if (!parsedProgressId.success) {
        return { success: false, error: parsedProgressId.error };
    }
    const validProgressId = parsedProgressId.data;

    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Usuário não autenticado" };
    }

    const userId = session.user.id;

    try {
        // Consultar guilda ativa antes da transação para não segurar lock FOR UPDATE durante I/O extra
        const activeGuild = await getActiveGuild();
        const result = await uncompleteContractForUser({
            userId,
            contractProgressId: validProgressId,
            maxActiveQuests: activeGuild?.maxActiveQuests,
        });

        if (result.wasCompleted && !result.isStillFinished) {
            await recalculateUserXPAndLevel(userId);
        }
        await recalculateUserGuildsXPAndLevel(userId);

        revalidatePath("/");
        revalidatePath("/board");
        revalidatePath("/quests");
        revalidatePath("/profile");
        revalidatePath("/guild");
        return { success: true };
    } catch (error) {
        console.error("Erro em uncompleteContractAction:", error);
        return {
            success: false,
            error: getSafeNoticeBoardErrorMessage(error, "Falha ao desfazer compleção."),
        };
    }
}
