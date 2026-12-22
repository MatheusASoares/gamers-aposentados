"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import {
    BCRYPT_COST,
    ChangePasswordSchema,
    UpdateProfileSchema,
    USERNAME_TAKEN_ERROR_MESSAGE,
    type ChangePasswordInput,
    type UpdateProfileInput,
    getUniqueConstraintConflictMessage,
    isPrismaUniqueConstraintError,
} from "@/lib/auth-validation";
import { revalidatePath } from "next/cache";
import { del } from "@vercel/blob";
import { updateUserProfileImage } from "@/lib/profile-image";
import { authRateLimiter } from "@/lib/rate-limiter";
import type { GameSearchResult } from "@/components/ui/game-autocomplete";

export async function updateProfileImage(imageUrl: string) {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Não autorizado." };

    return updateUserProfileImage(
        { userId: session.user.id, imageUrl },
        {
            getCurrentImage: async (userId) => {
                const user = await prisma.user.findUnique({
                    where: { id: userId },
                    select: { image: true },
                });
                return user?.image;
            },
            saveNewImage: async (userId, nextImageUrl) => {
                await prisma.user.update({
                    where: { id: userId },
                    data: { image: nextImageUrl },
                });
            },
            deleteBlob: async (blobUrl) => {
                await del(blobUrl);
            },
            revalidateProfile: () => revalidatePath("/profile"),
        },
    );
}

export async function updateProfile(data: UpdateProfileInput) {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Não autorizado." };

    const validatedFields = UpdateProfileSchema.safeParse(data);
    if (!validatedFields.success) {
        return {
            success: false,
            error: validatedFields.error.issues[0]?.message || "Campos inválidos.",
        };
    }

    const { name, username } = validatedFields.data;

    try {
        // Check if username is taken by a different user (case-insensitive)
        const existingUser = await prisma.user.findFirst({
            where: {
                username: { equals: username, mode: "insensitive" },
                id: { not: session.user.id },
            },
        });

        if (existingUser) return { success: false, error: USERNAME_TAKEN_ERROR_MESSAGE };

        await prisma.user.update({
            where: { id: session.user.id },
            data: { name, username },
        });

        revalidatePath("/profile");
        return { success: true };
    } catch (error) {
        if (isPrismaUniqueConstraintError(error)) {
            return {
                success: false,
                error: getUniqueConstraintConflictMessage(error, "profile"),
            };
        }
        console.error("Failed to update profile", error);
        return { success: false, error: "Não foi possível atualizar o perfil." };
    }
}

export async function changePassword(data: ChangePasswordInput) {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Não autorizado." };

    const rl = authRateLimiter.check(`change-pwd:user:${session.user.id}`, 5, 900);
    if (!rl.success) {
        const minutes = Math.max(1, Math.ceil(rl.resetSeconds / 60));
        return {
            success: false,
            error: `Muitas tentativas de alteração de senha. Tente novamente em ${minutes} minuto${minutes > 1 ? "s" : ""}.`,
        };
    }

    const validatedFields = ChangePasswordSchema.safeParse(data);
    if (!validatedFields.success) {
        return {
            success: false,
            error: validatedFields.error.issues[0]?.message || "Formato de senha inválido.",
        };
    }

    const { currentPassword, newPassword } = validatedFields.data;

    try {
        const user = await prisma.user.findUnique({
            where: { id: session.user.id },
            select: { password: true },
        });

        if (!user) {
            return { success: false, error: "Usuário não encontrado." };
        }

        // Se o usuário possui senha definida, exigir e validar a senha atual; contas OAuth sem senha podem definir a inicial
        if (user.password) {
            if (!currentPassword) {
                return { success: false, error: "A senha atual é obrigatória." };
            }
            const isMatch = await bcrypt.compare(currentPassword, user.password);
            if (!isMatch) {
                return { success: false, error: "A senha atual informada está incorreta." };
            }
        }

        const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_COST);
        await prisma.user.update({
            where: { id: session.user.id },
            data: {
                password: hashedPassword,
                token_version: { increment: 1 },
            },
        });

        return { success: true };
    } catch (error) {
        console.error("Failed to change password", error);
        return { success: false, error: "Falha ao alterar a senha." };
    }
}

async function setFavoriteGamesBase(
    candidates: GameSearchResult[],
    field: "favoriteGames" | "favoriteGamesYear",
    baseErrorMessage: string,
) {
    const session = await auth();

    if (!session?.user?.id) return { success: false, error: "Unauthorized" };

    if (!Array.isArray(candidates) || candidates.length > 3) {
        console.error(`[${field}] Invalid candidates array`, candidates);
        return { success: false, error: baseErrorMessage };
    }

    // Deduplicate candidates to avoid duplicates in the same request
    const uniqueCandidates: GameSearchResult[] = [];
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();

    for (const candidate of candidates) {
        if (!candidate.id || !candidate.nome) continue;
        if (seenIds.has(candidate.id) || seenNames.has(candidate.nome)) continue;
        seenIds.add(candidate.id);
        seenNames.add(candidate.nome);
        uniqueCandidates.push(candidate);
    }

    try {
        const games = [];
        for (const candidate of uniqueCandidates) {
            let game = await prisma.game.findFirst({
                where: {
                    OR: [{ igdb_id: candidate.id }, { title: candidate.nome }],
                },
            });

            if (!game) {
                try {
                    game = await prisma.game.create({
                        data: {
                            igdb_id: candidate.id,
                            title: candidate.nome,
                            cover_url: candidate.imageUrl,
                            quest_type: "SIDE_QUEST", // Default tier for generic imports
                            nominated_by_id: session.user.id,
                        },
                    });
                } catch (createError: unknown) {
                    // Handle concurrent insert by another request (Unique constraint violation P2002)
                    if (
                        createError &&
                        typeof createError === "object" &&
                        "code" in createError &&
                        createError.code === "P2002"
                    ) {
                        game = await prisma.game.findFirst({
                            where: {
                                OR: [{ igdb_id: candidate.id }, { title: candidate.nome }],
                            },
                        });
                        if (!game) {
                            throw createError; // Re-throw if it still doesn't exist
                        }
                    } else {
                        throw createError;
                    }
                }
            } else if (!game.igdb_id || (!game.cover_url && candidate.imageUrl)) {
                // Update igdb_id and/or cover if missing
                game = await prisma.game.update({
                    where: { id: game.id },
                    data: {
                        igdb_id: game.igdb_id ? undefined : candidate.id,
                        cover_url: !game.cover_url ? candidate.imageUrl : undefined,
                    },
                });
            }

            games.push({ id: game.id });
        }

        await prisma.user.update({
            where: { id: session.user.id },
            data: {
                [field]: {
                    set: games,
                },
            },
        });

        revalidatePath("/profile");
        return { success: true };
    } catch (error) {
        console.error(`Failed to set ${field}`, error);
        return { success: false, error: `Failed to set ${field}` };
    }
}

export async function setFavoriteGames(candidates: GameSearchResult[]) {
    return setFavoriteGamesBase(
        candidates,
        "favoriteGames",
        "You can select up to 3 favorite games maximum.",
    );
}

export async function setFavoriteGamesOfYear(candidates: GameSearchResult[]) {
    return setFavoriteGamesBase(
        candidates,
        "favoriteGamesYear",
        "You can select up to 3 favorite games maximum for the year.",
    );
}
