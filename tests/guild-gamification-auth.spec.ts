import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
    executeBackfillGuildXP,
    executeEquipGuildCosmetics,
    type EquipGuildCosmeticsUpdateData,
    type GuildGamificationSessionLike,
} from "../src/lib/guild-gamification-auth";

test.describe("C2 — RBAC DB-first em runBackfillGuildXP e Blindagem de equipGuildCosmeticsAction", () => {
    test("executeBackfillGuildXP bloqueia sem sessão sem consultar banco ou recalcular", async () => {
        const unauthenticated: Array<GuildGamificationSessionLike | null> = [
            null,
            {},
            { user: {} },
            { user: { id: "" } },
        ];

        for (const session of unauthenticated) {
            let roleLookups = 0;
            let recalcs = 0;

            const result = await executeBackfillGuildXP({
                getSession: async () => session,
                findUserRole: async () => {
                    roleLookups += 1;
                    return { id: "user-1", role: "GUILD_MASTER" };
                },
                recalculateAllGuilds: async () => {
                    recalcs += 1;
                    return { count: 3 };
                },
            });

            expect(result.success).toBe(false);
            expect(roleLookups).toBe(0);
            expect(recalcs).toBe(0);
        }
    });

    test("executeBackfillGuildXP exige role GUILD_MASTER no banco e ignora e-mail legado ou JWT stale", async () => {
        const nonMasterCases: Array<{ email: string; sessionRole: string }> = [
            { email: "attacker@test.com", sessionRole: "MEMBER" },
            { email: "matheus31also@gmail.com", sessionRole: "GUILD_MASTER" },
            { email: "lucasedu17gomes@gmail.com", sessionRole: "GUILD_MASTER" },
        ];

        for (const testCase of nonMasterCases) {
            let recalcs = 0;

            const result = await executeBackfillGuildXP({
                getSession: async () => ({
                    user: { id: "user-member", email: testCase.email, role: testCase.sessionRole },
                }),
                findUserRole: async () => ({ id: "user-member", role: "MEMBER" }),
                recalculateAllGuilds: async () => {
                    recalcs += 1;
                    return { count: 99 };
                },
            });

            expect(result.success).toBe(false);
            expect(result.error).toContain("Unauthorized");
            expect(recalcs).toBe(0);
        }

        let missingUserRecalcs = 0;
        const missingUserResult = await executeBackfillGuildXP({
            getSession: async () => ({ user: { id: "deleted-user", role: "GUILD_MASTER" } }),
            findUserRole: async () => null,
            recalculateAllGuilds: async () => {
                missingUserRecalcs += 1;
                return { count: 1 };
            },
        });
        expect(missingUserResult.success).toBe(false);
        expect(missingUserRecalcs).toBe(0);
    });

    test("executeBackfillGuildXP permite GUILD_MASTER DB-first e revalida rotas", async () => {
        let revalidated = 0;
        let recalcs = 0;

        const result = await executeBackfillGuildXP({
            getSession: async () => ({ user: { id: "master-1", role: "MEMBER" } }),
            findUserRole: async () => ({ id: "master-1", role: "GUILD_MASTER" }),
            recalculateAllGuilds: async () => {
                recalcs += 1;
                return { count: 4 };
            },
            revalidatePaths: () => {
                revalidated += 1;
            },
        });

        expect(result).toEqual({ success: true, count: 4 });
        expect(recalcs).toBe(1);
        expect(revalidated).toBe(1);
    });

    test("executeBackfillGuildXP não vaza error.message bruto ao cliente", async () => {
        const logged: unknown[] = [];
        const result = await executeBackfillGuildXP({
            getSession: async () => ({ user: { id: "master-1" } }),
            findUserRole: async () => ({ id: "master-1", role: "GUILD_MASTER" }),
            recalculateAllGuilds: async () => {
                throw new Error("DATABASE_URL secret stack prisma crash");
            },
            logError: (err) => {
                logged.push(err);
            },
        });

        expect(result.success).toBe(false);
        expect(result.error).toBe("Erro interno ao recalcular XP das guildas.");
        expect(result.error).not.toContain("DATABASE_URL");
        expect(logged).toHaveLength(1);
    });

    test("executeEquipGuildCosmetics bloqueia usuário não autenticado sem tocar no banco", async () => {
        let membershipCalls = 0;
        let updateCalls = 0;

        const result = await executeEquipGuildCosmetics(
            { guildId: "guild-a", banner: "guild-banner-3" },
            {
                getSession: async () => null,
                getFallbackActiveGuildId: async () => "guild-a",
                findGuildMembership: async () => {
                    membershipCalls += 1;
                    return null;
                },
                updateGuildCosmetics: async () => {
                    updateCalls += 1;
                },
            }
        );

        expect(result).toEqual({ success: false, error: "Usuário não autenticado" });
        expect(membershipCalls).toBe(0);
        expect(updateCalls).toBe(0);
    });

    test("executeEquipGuildCosmetics impede alteração multi-aba quando usuário não é LEADER da guilda alvo", async () => {
        let fallbackCalls = 0;
        let updateCalls = 0;

        const memberResult = await executeEquipGuildCosmetics(
            { guildId: "guild-a", banner: "guild-banner-3" },
            {
                getSession: async () => ({ user: { id: "user-1" } }),
                getFallbackActiveGuildId: async () => {
                    fallbackCalls += 1;
                    return "guild-b";
                },
                findGuildMembership: async (guildId) =>
                    guildId === "guild-b"
                        ? { role: "LEADER", guild: { id: "guild-b", level: 25 } }
                        : { role: "MEMBER", guild: { id: "guild-a", level: 25 } },
                updateGuildCosmetics: async () => {
                    updateCalls += 1;
                },
            }
        );

        expect(memberResult.success).toBe(false);
        expect(memberResult.error).toContain("Líderes");
        expect(fallbackCalls).toBe(0);
        expect(updateCalls).toBe(0);

        const outsiderResult = await executeEquipGuildCosmetics(
            { guildId: "guild-c", emblem: "guild-emblem-1" },
            {
                getSession: async () => ({ user: { id: "user-1" } }),
                getFallbackActiveGuildId: async () => {
                    fallbackCalls += 1;
                    return "guild-b";
                },
                findGuildMembership: async () => null,
                updateGuildCosmetics: async () => {
                    updateCalls += 1;
                },
            }
        );

        expect(outsiderResult.success).toBe(false);
        expect(fallbackCalls).toBe(0);
        expect(updateCalls).toBe(0);
    });

    test("executeEquipGuildCosmetics altera exclusivamente o guildId explícito sem consultar fallback", async () => {
        let fallbackCalls = 0;
        const updates: Array<{ guildId: string; data: EquipGuildCosmeticsUpdateData }> = [];

        const result = await executeEquipGuildCosmetics(
            { guildId: "guild-a", banner: "/assets/guild/banners/night-city.jpg" },
            {
                getSession: async () => ({ user: { id: "user-1" } }),
                getFallbackActiveGuildId: async () => {
                    fallbackCalls += 1;
                    return "guild-b";
                },
                findGuildMembership: async (guildId) => ({
                    role: guildId === "guild-a" ? "LEADER" : "MEMBER",
                    guild: { id: guildId, level: 10 },
                }),
                updateGuildCosmetics: async (guildId, data) => {
                    updates.push({ guildId, data });
                },
            }
        );

        expect(result).toEqual({ success: true });
        expect(fallbackCalls).toBe(0);
        expect(updates).toEqual([
            {
                guildId: "guild-a",
                data: { equipped_banner: "Bastião de Night City" },
            },
        ]);
    });

    test("executeEquipGuildCosmetics rejeita guildId vazio explícito sem fallback e aceita fallback apenas quando undefined", async () => {
        let fallbackCalls = 0;
        let updateCalls = 0;

        const blankResult = await executeEquipGuildCosmetics(
            { guildId: "   ", emblem: "guild-emblem-1" },
            {
                getSession: async () => ({ user: { id: "user-1" } }),
                getFallbackActiveGuildId: async () => {
                    fallbackCalls += 1;
                    return "guild-b";
                },
                findGuildMembership: async () => ({
                    role: "LEADER",
                    guild: { id: "guild-b", level: 10 },
                }),
                updateGuildCosmetics: async () => {
                    updateCalls += 1;
                },
            }
        );

        expect(blankResult).toEqual({ success: false, error: "Guilda inválida." });
        expect(fallbackCalls).toBe(0);
        expect(updateCalls).toBe(0);

        const updatedGuildIds: string[] = [];
        const fallbackResult = await executeEquipGuildCosmetics(
            { emblem: "guild-emblem-1" },
            {
                getSession: async () => ({ user: { id: "user-1" } }),
                getFallbackActiveGuildId: async () => {
                    fallbackCalls += 1;
                    return "guild-b";
                },
                findGuildMembership: async (guildId) => ({
                    role: "LEADER",
                    guild: { id: guildId, level: 10 },
                }),
                updateGuildCosmetics: async (guildId) => {
                    updatedGuildIds.push(guildId);
                },
            }
        );

        expect(fallbackResult).toEqual({ success: true });
        expect(fallbackCalls).toBe(1);
        expect(updatedGuildIds).toEqual(["guild-b"]);
    });

    test("executeEquipGuildCosmetics normaliza assetUrl/id para reward.name canônico e preserva null/Guilda Recruta", async () => {
        const updates: EquipGuildCosmeticsUpdateData[] = [];

        const normalizedResult = await executeEquipGuildCosmetics(
            {
                guildId: "guild-a",
                banner: "/assets/guild/banners/night-city.jpg",
                emblem: "/assets/guild/emblems/astora-shield.png",
                title: "guild-title-4",
                mascot: "guild-mascot-2",
            },
            {
                getSession: async () => ({ user: { id: "user-1" } }),
                getFallbackActiveGuildId: async () => null,
                findGuildMembership: async () => ({
                    role: "LEADER",
                    guild: { id: "guild-a", level: 25 },
                }),
                updateGuildCosmetics: async (_guildId, data) => {
                    updates.push(data);
                },
            }
        );

        expect(normalizedResult).toEqual({ success: true });
        expect(updates[0]).toEqual({
            equipped_banner: "Bastião de Night City",
            equipped_emblem: "Escudo do Cavaleiro de Astora",
            equipped_title: "Agentes da Foxhound",
            equipped_mascot: "808",
        });

        const resetResult = await executeEquipGuildCosmetics(
            {
                guildId: "guild-a",
                banner: null,
                emblem: null,
                title: "Guilda Recruta",
                mascot: null,
            },
            {
                getSession: async () => ({ user: { id: "user-1" } }),
                getFallbackActiveGuildId: async () => null,
                findGuildMembership: async () => ({
                    role: "LEADER",
                    guild: { id: "guild-a", level: 1 },
                }),
                updateGuildCosmetics: async (_guildId, data) => {
                    updates.push(data);
                },
            }
        );

        expect(resetResult).toEqual({ success: true });
        expect(updates[1]).toEqual({
            equipped_banner: null,
            equipped_emblem: null,
            equipped_title: "Guilda Recruta",
            equipped_mascot: null,
        });
    });

    test("executeEquipGuildCosmetics bloqueia cosmético acima do nível da guilda e não vaza error.message", async () => {
        let updateCalls = 0;

        const lockedResult = await executeEquipGuildCosmetics(
            { guildId: "guild-low", banner: "guild-banner-3" },
            {
                getSession: async () => ({ user: { id: "user-1" } }),
                getFallbackActiveGuildId: async () => null,
                findGuildMembership: async () => ({
                    role: "LEADER",
                    guild: { id: "guild-low", level: 1 },
                }),
                updateGuildCosmetics: async () => {
                    updateCalls += 1;
                },
            }
        );

        expect(lockedResult.success).toBe(false);
        expect(lockedResult.error).toContain("Nível 3");
        expect(updateCalls).toBe(0);

        const logged: unknown[] = [];
        const internalErrorResult = await executeEquipGuildCosmetics(
            { guildId: "guild-a", emblem: "guild-emblem-1" },
            {
                getSession: async () => ({ user: { id: "user-1" } }),
                getFallbackActiveGuildId: async () => null,
                findGuildMembership: async () => ({
                    role: "LEADER",
                    guild: { id: "guild-a", level: 5 },
                }),
                updateGuildCosmetics: async () => {
                    throw new Error("prisma.guild.update failed with sensitive detail");
                },
                logError: (err) => {
                    logged.push(err);
                },
            }
        );

        expect(internalErrorResult).toEqual({
            success: false,
            error: "Erro interno ao equipar cosméticos da guilda.",
        });
        expect(internalErrorResult.error).not.toContain("prisma.guild.update");
        expect(logged).toHaveLength(1);
    });

    test("guardas estáticas confirmam RBAC DB-first, revalidatePath limpo e passagem de guildId", () => {
        const actionsSrc = fs.readFileSync(
            path.join(process.cwd(), "src/app/lib/guild-gamification-actions.ts"),
            "utf-8"
        );
        const pageSrc = fs.readFileSync(
            path.join(process.cwd(), "src/app/(main)/guild/page.tsx"),
            "utf-8"
        );
        const moduleSrc = fs.readFileSync(
            path.join(process.cwd(), "src/components/guild/GuildRewardsCustomizationModule.tsx"),
            "utf-8"
        );

        expect(actionsSrc).not.toContain("isRandomizerPlayer");
        expect(actionsSrc).not.toContain("/(main)/guild");
        expect(actionsSrc).not.toContain("error.message");
        expect(actionsSrc).toContain("guild_id_user_id");
        expect(actionsSrc).toContain("prisma.user.findUnique");

        expect(pageSrc).toContain("guildId={activeGuild.id}");
        expect(moduleSrc).toContain("guildId: string;");
        expect(moduleSrc).toContain("} = { guildId };");
    });
});
