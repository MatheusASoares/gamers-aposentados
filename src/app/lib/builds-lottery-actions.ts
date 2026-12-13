"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
    CreateChallengeInputSchema,
    RespondChallengeInputSchema,
    RollSnapshotSchema,
    SaveBuildInputSchema,
    UpdateSavedBuildInputSchema,
} from "@/lib/builds-lottery/validators";
import type {
    BuildChallengeDTO,
    CatalogSystemModel,
    ChallengeMemberOption,
    RollSnapshot,
    SavedBuildDTO,
    SupportedGameId,
} from "@/types/builds-lottery";

function generateShareCode(): string {
    return randomBytes(5).toString("hex").toUpperCase();
}

function parseSnapshotSafe(raw: unknown): RollSnapshot | null {
    const parsed = RollSnapshotSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
}

function mapSavedBuild(row: {
    id: string;
    user_id: string;
    game_id: string;
    patch_version: string;
    season_label: string;
    system_model: string;
    roll_snapshot: Prisma.JsonValue;
    is_chaos_mode: boolean;
    character_name: string;
    custom_title: string;
    notes: string | null;
    external_url: string | null;
    status: "THEORYCRAFTING" | "PLAYING" | "COMPLETED" | "DROPPED";
    share_code: string;
    source_challenge_id: string | null;
    created_at: Date;
    updated_at: Date;
}): SavedBuildDTO | null {
    const snapshot = parseSnapshotSafe(row.roll_snapshot);
    if (!snapshot) return null;

    return {
        id: row.id,
        userId: row.user_id,
        gameId: row.game_id as SupportedGameId,
        patchVersion: row.patch_version,
        seasonLabel: row.season_label,
        systemModel: row.system_model as CatalogSystemModel,
        rollSnapshot: snapshot,
        isChaosMode: row.is_chaos_mode,
        characterName: row.character_name,
        customTitle: row.custom_title,
        notes: row.notes,
        externalUrl: row.external_url,
        status: row.status,
        shareCode: row.share_code,
        sourceChallengeId: row.source_challenge_id,
        createdAt: row.created_at.toISOString(),
        updatedAt: row.updated_at.toISOString(),
    };
}

function mapChallenge(row: {
    id: string;
    challenger_id: string;
    recipient_id: string;
    guild_id: string | null;
    game_id: string;
    patch_version: string;
    season_label: string;
    system_model: string;
    roll_snapshot: Prisma.JsonValue;
    is_chaos_mode: boolean;
    character_name: string;
    challenger_note: string | null;
    status: "PENDING" | "ACCEPTED" | "COMPLETED" | "DECLINED";
    share_code: string;
    accepted_at: Date | null;
    completed_at: Date | null;
    proof_note: string | null;
    created_at: Date;
    updated_at: Date;
    challenger: {
        id: string;
        name: string | null;
        username: string | null;
        image: string | null;
        equipped_frame: string | null;
    };
    recipient: {
        id: string;
        name: string | null;
        username: string | null;
        image: string | null;
        equipped_frame: string | null;
    };
}): BuildChallengeDTO | null {
    const snapshot = parseSnapshotSafe(row.roll_snapshot);
    if (!snapshot) return null;

    return {
        id: row.id,
        challengerId: row.challenger_id,
        recipientId: row.recipient_id,
        guildId: row.guild_id,
        challenger: {
            id: row.challenger.id,
            name: row.challenger.name,
            username: row.challenger.username,
            image: row.challenger.image,
            equippedFrame: row.challenger.equipped_frame,
        },
        recipient: {
            id: row.recipient.id,
            name: row.recipient.name,
            username: row.recipient.username,
            image: row.recipient.image,
            equippedFrame: row.recipient.equipped_frame,
        },
        gameId: row.game_id as SupportedGameId,
        patchVersion: row.patch_version,
        seasonLabel: row.season_label,
        systemModel: row.system_model as CatalogSystemModel,
        rollSnapshot: snapshot,
        isChaosMode: row.is_chaos_mode,
        characterName: row.character_name,
        challengerNote: row.challenger_note,
        status: row.status,
        shareCode: row.share_code,
        acceptedAt: row.accepted_at ? row.accepted_at.toISOString() : null,
        completedAt: row.completed_at ? row.completed_at.toISOString() : null,
        proofNote: row.proof_note,
        createdAt: row.created_at.toISOString(),
        updatedAt: row.updated_at.toISOString(),
    };
}

export async function getMySavedBuilds(): Promise<{ builds: SavedBuildDTO[]; dbReady: boolean }> {
    const session = await auth();
    if (!session?.user?.id) {
        return { builds: [], dbReady: true };
    }

    try {
        const rows = await prisma.savedBuild.findMany({
            where: { user_id: session.user.id },
            orderBy: { created_at: "desc" },
            take: 100,
        });

        const builds = rows
            .map(mapSavedBuild)
            .filter((b): b is SavedBuildDTO => b !== null);

        return { builds, dbReady: true };
    } catch (error) {
        console.error("Failed to fetch saved builds:", error);
        return { builds: [], dbReady: false };
    }
}

export async function saveBuildToGrimoire(rawInput: unknown) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false as const, error: "Faça login para salvar no seu Grimório." };
    }

    const parsed = SaveBuildInputSchema.safeParse(rawInput);
    if (!parsed.success) {
        return {
            success: false as const,
            error: parsed.error.issues[0]?.message || "Dados inválidos para salvar a build.",
        };
    }

    const { snapshot, customTitle, characterName, notes, externalUrl, status, sourceChallengeId } =
        parsed.data;

    try {
        const created = await prisma.savedBuild.create({
            data: {
                user_id: session.user.id,
                game_id: snapshot.gameId,
                patch_version: snapshot.patchVersion,
                season_label: snapshot.seasonLabel,
                system_model: snapshot.systemModel,
                roll_snapshot: snapshot as unknown as Prisma.InputJsonValue,
                is_chaos_mode: Boolean(snapshot.chaosModifier),
                character_name: characterName,
                custom_title: customTitle,
                notes: notes || null,
                external_url: externalUrl || null,
                status,
                share_code: generateShareCode(),
                source_challenge_id: sourceChallengeId ?? null,
            },
        });

        const dto = mapSavedBuild(created);
        revalidatePath("/builds-lottery");
        return { success: true as const, build: dto };
    } catch (error) {
        console.error("Failed to save build to grimoire:", error);
        return {
            success: false as const,
            error: "Não foi possível salvar no banco de dados. Verifique se a migration foi aplicada.",
        };
    }
}

export async function updateSavedBuild(rawInput: unknown) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false as const, error: "Usuário não autenticado." };
    }

    const parsed = UpdateSavedBuildInputSchema.safeParse(rawInput);
    if (!parsed.success) {
        return {
            success: false as const,
            error: parsed.error.issues[0]?.message || "Dados inválidos.",
        };
    }

    const { id, customTitle, notes, externalUrl, status } = parsed.data;

    try {
        const existing = await prisma.savedBuild.findUnique({
            where: { id },
            select: { user_id: true },
        });
        if (!existing || existing.user_id !== session.user.id) {
            return { success: false as const, error: "Build não encontrada ou sem permissão." };
        }

        const updated = await prisma.savedBuild.update({
            where: { id },
            data: {
                custom_title: customTitle,
                notes: notes || null,
                external_url: externalUrl || null,
                status,
            },
        });

        revalidatePath("/builds-lottery");
        return { success: true as const, build: mapSavedBuild(updated) };
    } catch (error) {
        console.error("Failed to update saved build:", error);
        return { success: false as const, error: "Erro ao atualizar build no Grimório." };
    }
}

export async function deleteSavedBuild(id: string) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false as const, error: "Usuário não autenticado." };
    }

    try {
        const existing = await prisma.savedBuild.findUnique({
            where: { id },
            select: { user_id: true },
        });
        if (!existing || existing.user_id !== session.user.id) {
            return { success: false as const, error: "Build não encontrada ou sem permissão." };
        }

        await prisma.savedBuild.delete({ where: { id } });
        revalidatePath("/builds-lottery");
        return { success: true as const };
    } catch (error) {
        console.error("Failed to delete saved build:", error);
        return { success: false as const, error: "Erro ao remover build do Grimório." };
    }
}

export async function getMyBuildChallenges(): Promise<{
    received: BuildChallengeDTO[];
    sent: BuildChallengeDTO[];
    dbReady: boolean;
}> {
    const session = await auth();
    if (!session?.user?.id) {
        return { received: [], sent: [], dbReady: true };
    }

    try {
        const userSelect = {
            id: true,
            name: true,
            username: true,
            image: true,
            equipped_frame: true,
        };

        const [receivedRows, sentRows] = await Promise.all([
            prisma.buildChallenge.findMany({
                where: { recipient_id: session.user.id },
                include: { challenger: { select: userSelect }, recipient: { select: userSelect } },
                orderBy: { created_at: "desc" },
                take: 50,
            }),
            prisma.buildChallenge.findMany({
                where: { challenger_id: session.user.id },
                include: { challenger: { select: userSelect }, recipient: { select: userSelect } },
                orderBy: { created_at: "desc" },
                take: 50,
            }),
        ]);

        return {
            received: receivedRows
                .map(mapChallenge)
                .filter((c): c is BuildChallengeDTO => c !== null),
            sent: sentRows
                .map(mapChallenge)
                .filter((c): c is BuildChallengeDTO => c !== null),
            dbReady: true,
        };
    } catch (error) {
        console.error("Failed to fetch build challenges:", error);
        return { received: [], sent: [], dbReady: false };
    }
}

export async function getChallengeableMembers(
    activeGuildId?: string | null,
): Promise<ChallengeMemberOption[]> {
    const session = await auth();
    if (!session?.user?.id) return [];

    try {
        const seenIds = new Set<string>([session.user.id]);
        const options: ChallengeMemberOption[] = [];

        if (activeGuildId) {
            const guildMembers = await prisma.guildMember.findMany({
                where: { guild_id: activeGuildId },
                include: {
                    user: {
                        select: { id: true, name: true, username: true, image: true },
                    },
                },
            });

            for (const gm of guildMembers) {
                if (seenIds.has(gm.user.id)) continue;
                seenIds.add(gm.user.id);
                options.push({
                    userId: gm.user.id,
                    name: gm.user.name || gm.user.username || "Membro",
                    username: gm.user.username,
                    image: gm.user.image,
                    source: "guild",
                });
            }
        }

        const otherUsers = await prisma.user.findMany({
            where: { id: { notIn: Array.from(seenIds) } },
            select: { id: true, name: true, username: true, image: true },
            orderBy: { created_at: "desc" },
            take: 30,
        });

        for (const u of otherUsers) {
            options.push({
                userId: u.id,
                name: u.name || u.username || "Jogador",
                username: u.username,
                image: u.image,
                source: "platform",
            });
        }

        return options;
    } catch (error) {
        console.error("Failed to load challengeable members:", error);
        return [];
    }
}

export async function createBuildChallenge(rawInput: unknown) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false as const, error: "Faça login para desafiar um membro." };
    }

    const parsed = CreateChallengeInputSchema.safeParse(rawInput);
    if (!parsed.success) {
        return {
            success: false as const,
            error: parsed.error.issues[0]?.message || "Dados inválidos para desafio.",
        };
    }

    const { recipientId, guildId, snapshot, characterName, challengerNote } = parsed.data;
    if (recipientId === session.user.id) {
        return { success: false as const, error: "Você não pode desafiar a si mesmo." };
    }

    try {
        const recipient = await prisma.user.findUnique({
            where: { id: recipientId },
            select: { id: true },
        });
        if (!recipient) {
            return { success: false as const, error: "Membro destinatário não encontrado." };
        }

        const userSelect = {
            id: true,
            name: true,
            username: true,
            image: true,
            equipped_frame: true,
        };

        const created = await prisma.buildChallenge.create({
            data: {
                challenger_id: session.user.id,
                recipient_id: recipientId,
                guild_id: guildId ?? null,
                game_id: snapshot.gameId,
                patch_version: snapshot.patchVersion,
                season_label: snapshot.seasonLabel,
                system_model: snapshot.systemModel,
                roll_snapshot: snapshot as unknown as Prisma.InputJsonValue,
                is_chaos_mode: Boolean(snapshot.chaosModifier),
                character_name: characterName,
                challenger_note: challengerNote || null,
                status: "PENDING",
                share_code: generateShareCode(),
            },
            include: {
                challenger: { select: userSelect },
                recipient: { select: userSelect },
            },
        });

        revalidatePath("/builds-lottery");
        return { success: true as const, challenge: mapChallenge(created) };
    } catch (error) {
        console.error("Failed to create build challenge:", error);
        return {
            success: false as const,
            error: "Não foi possível enviar o desafio. Verifique se a migration foi aplicada.",
        };
    }
}

export async function respondToBuildChallenge(rawInput: unknown) {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false as const, error: "Usuário não autenticado." };
    }

    const parsed = RespondChallengeInputSchema.safeParse(rawInput);
    if (!parsed.success) {
        return {
            success: false as const,
            error: parsed.error.issues[0]?.message || "Dados inválidos.",
        };
    }

    const { challengeId, action, proofNote } = parsed.data;

    try {
        const challenge = await prisma.buildChallenge.findUnique({
            where: { id: challengeId },
        });
        if (!challenge || challenge.recipient_id !== session.user.id) {
            return { success: false as const, error: "Contrato não encontrado ou sem permissão." };
        }

        const nextStatus =
            action === "ACCEPT"
                ? "ACCEPTED"
                : action === "DECLINE"
                  ? "DECLINED"
                  : "COMPLETED";

        const userSelect = {
            id: true,
            name: true,
            username: true,
            image: true,
            equipped_frame: true,
        };

        const updated = await prisma.buildChallenge.update({
            where: { id: challengeId },
            data: {
                status: nextStatus,
                accepted_at: action === "ACCEPT" ? new Date() : challenge.accepted_at,
                completed_at: action === "COMPLETE" ? new Date() : challenge.completed_at,
                proof_note: proofNote !== undefined ? proofNote : challenge.proof_note,
            },
            include: {
                challenger: { select: userSelect },
                recipient: { select: userSelect },
            },
        });

        // When accepting a challenge, auto-create an entry in the recipient's Grimoire if none exists yet
        if (action === "ACCEPT") {
            const existingDerived = await prisma.savedBuild.findFirst({
                where: {
                    user_id: session.user.id,
                    source_challenge_id: challenge.id,
                },
                select: { id: true },
            });

            if (!existingDerived) {
                await prisma.savedBuild.create({
                    data: {
                        user_id: session.user.id,
                        game_id: challenge.game_id,
                        patch_version: challenge.patch_version,
                        season_label: challenge.season_label,
                        system_model: challenge.system_model,
                        roll_snapshot: challenge.roll_snapshot as Prisma.InputJsonValue,
                        is_chaos_mode: challenge.is_chaos_mode,
                        character_name: challenge.character_name,
                        custom_title: `Contrato: ${challenge.character_name}`,
                        notes: challenge.challenger_note
                            ? `Desafio recebido: "${challenge.challenger_note}"`
                            : "Desafio aceito na Roleta de Contrato.",
                        status: "PLAYING",
                        share_code: generateShareCode(),
                        source_challenge_id: challenge.id,
                    },
                });
            }
        }

        revalidatePath("/builds-lottery");
        return { success: true as const, challenge: mapChallenge(updated) };
    } catch (error) {
        console.error("Failed to respond to build challenge:", error);
        return { success: false as const, error: "Erro ao atualizar contrato de desafio." };
    }
}

export interface SharedBuildPreview {
    shareCode: string;
    sourceType: "saved_build" | "challenge";
    title: string;
    authorName: string;
    note: string | null;
    snapshot: RollSnapshot;
}

export async function getSharedBuildByCode(
    shareCode: string,
): Promise<SharedBuildPreview | null> {
    const cleanCode = shareCode.trim().toUpperCase();
    if (!cleanCode) return null;

    try {
        const saved = await prisma.savedBuild.findUnique({
            where: { share_code: cleanCode },
            include: {
                user: { select: { name: true, username: true } },
            },
        });
        if (saved) {
            const snapshot = parseSnapshotSafe(saved.roll_snapshot);
            if (!snapshot) return null;
            return {
                shareCode: saved.share_code,
                sourceType: "saved_build",
                title: saved.custom_title,
                authorName: saved.user.name || saved.user.username || "Membro da Guilda",
                note: saved.notes,
                snapshot,
            };
        }

        const challenge = await prisma.buildChallenge.findUnique({
            where: { share_code: cleanCode },
            include: {
                challenger: { select: { name: true, username: true } },
            },
        });
        if (challenge) {
            const snapshot = parseSnapshotSafe(challenge.roll_snapshot);
            if (!snapshot) return null;
            return {
                shareCode: challenge.share_code,
                sourceType: "challenge",
                title: `Contrato: ${challenge.character_name}`,
                authorName:
                    challenge.challenger.name ||
                    challenge.challenger.username ||
                    "Membro da Guilda",
                note: challenge.challenger_note,
                snapshot,
            };
        }

        return null;
    } catch (error) {
        console.error("Failed to fetch shared build by code:", error);
        return null;
    }
}
