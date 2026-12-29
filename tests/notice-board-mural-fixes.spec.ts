import { test, expect } from "@playwright/test";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import {
    calculateCampaignProgressPercentage,
    type ContractProgressSummary,
} from "../src/lib/notice-board-utils";

test.describe("Notice Board — Cálculo Cumulativo de Progresso (Unitário)", () => {
    const buildManualContracts = (
        statuses: Array<"COMPLETED" | "AVAILABLE" | "LOCKED">,
        userId = "user-1",
    ): ContractProgressSummary[] => {
        const milestones = [25, 50, 75, 100];
        return milestones.map((pct, idx) => ({
            progress_percentage: pct,
            user_progresses: [{ user_id: userId, status: statuses[idx] ?? "LOCKED" }],
        }));
    };

    test("retorna porcentagens cumulativas exatas na trilha manual de 4 capítulos sem somar", () => {
        expect(
            calculateCampaignProgressPercentage(
                buildManualContracts(["AVAILABLE", "LOCKED", "LOCKED", "LOCKED"]),
                "user-1",
            ),
        ).toBe(0);

        expect(
            calculateCampaignProgressPercentage(
                buildManualContracts(["COMPLETED", "AVAILABLE", "LOCKED", "LOCKED"]),
                "user-1",
            ),
        ).toBe(25);

        // Regressão: soma incorreta retornava 25 + 50 = 75%
        expect(
            calculateCampaignProgressPercentage(
                buildManualContracts(["COMPLETED", "COMPLETED", "AVAILABLE", "LOCKED"]),
                "user-1",
            ),
        ).toBe(50);

        // Regressão: soma incorreta retornava 25 + 50 + 75 = 150% (clamped em 100%)
        expect(
            calculateCampaignProgressPercentage(
                buildManualContracts(["COMPLETED", "COMPLETED", "COMPLETED", "AVAILABLE"]),
                "user-1",
            ),
        ).toBe(75);

        // Regressão: soma incorreta retornava 25 + 50 + 75 + 100 = 250%
        expect(
            calculateCampaignProgressPercentage(
                buildManualContracts(["COMPLETED", "COMPLETED", "COMPLETED", "COMPLETED"]),
                "user-1",
            ),
        ).toBe(100);
    });

    test("retorna 50% ao concluir 4 de 8 contratos de IA (não 124% -> 100%)", () => {
        const aiMilestones = [12, 25, 37, 50, 62, 75, 88, 100];
        const contracts: ContractProgressSummary[] = aiMilestones.map((pct, idx) => ({
            progress_percentage: pct,
            user_progresses: [
                {
                    user_id: "user-ai",
                    status: idx < 4 ? "COMPLETED" : idx === 4 ? "AVAILABLE" : "LOCKED",
                },
            ],
        }));

        expect(calculateCampaignProgressPercentage(contracts, "user-ai")).toBe(50);
    });

    test("isola progresso por currentUserId e trata edge cases (vazio, desordenado, clamp)", () => {
        expect(calculateCampaignProgressPercentage([], "user-1")).toBe(0);

        const multiUserContracts: ContractProgressSummary[] = [
            {
                progress_percentage: 75,
                user_progresses: [
                    { user_id: "other-user", status: "COMPLETED" },
                    { user_id: "target-user", status: "LOCKED" },
                ],
            },
            {
                progress_percentage: 25,
                user_progresses: [
                    { user_id: "other-user", status: "COMPLETED" },
                    { user_id: "target-user", status: "COMPLETED" },
                ],
            },
        ];

        expect(calculateCampaignProgressPercentage(multiUserContracts, "target-user")).toBe(25);
        expect(calculateCampaignProgressPercentage(multiUserContracts, "other-user")).toBe(75);
        expect(calculateCampaignProgressPercentage(multiUserContracts, "unknown-user")).toBe(0);

        expect(
            calculateCampaignProgressPercentage(
                [{ progress_percentage: 140, user_progresses: [{ user_id: "u", status: "COMPLETED" }] }],
                "u",
            ),
        ).toBe(100);
    });
});

test.describe("Notice Board — Regressão E2E (Barra, Auto-Scroll Selector, Badge e Clear Contracts)", () => {
    let createdUserIds: string[] = [];
    let createdGuildIds: string[] = [];
    let createdGameIds: string[] = [];

    const setupScenario = async (params: {
        email: string;
        username: string;
        userRole?: "MEMBER" | "GUILD_MASTER";
        guildRole?: "MEMBER" | "LEADER";
    }) => {
        const { email, username, userRole = "MEMBER", guildRole = "MEMBER" } = params;
        const passwordHash = await bcrypt.hash("testpass123", 10);
        const user = await prisma.user.create({
            data: {
                email,
                username,
                name: username,
                password: passwordHash,
                role: userRole,
            },
        });
        createdUserIds.push(user.id);

        const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const guild = await prisma.guild.create({
            data: {
                name: `Guild NB ${suffix}`,
                slug: `guild-nb-${suffix}`,
                invite_code: `NB${suffix.slice(-6)}`,
                owner_id: user.id,
                members: {
                    create: {
                        user_id: user.id,
                        role: guildRole,
                        is_active: true,
                    },
                },
            },
        });
        createdGuildIds.push(guild.id);

        const game = await prisma.game.create({
            data: {
                title: `NoticeBoardFixTest ${suffix}`,
                quest_type: "MAIN_QUEST",
                hltb_time: 20,
                nominated_by_id: user.id,
            },
        });
        createdGameIds.push(game.id);

        await prisma.gameProgress.create({
            data: {
                user_id: user.id,
                game_id: game.id,
                status: "ACTIVE",
                progress_percentage: 50,
            },
        });

        const milestones = [
            { sequence_order: 1, title: "Capítulo 1", objective: "Obj 1", progress_percentage: 25, status: "COMPLETED" as const },
            { sequence_order: 2, title: "Capítulo 2", objective: "Obj 2", progress_percentage: 50, status: "COMPLETED" as const },
            { sequence_order: 3, title: "Capítulo 3", objective: "Obj 3", progress_percentage: 75, status: "AVAILABLE" as const },
            { sequence_order: 4, title: "Capítulo 4", objective: "Obj 4", progress_percentage: 100, status: "LOCKED" as const },
        ];

        for (const m of milestones) {
            const contract = await prisma.campaignContract.create({
                data: {
                    game_id: game.id,
                    guild_id: guild.id,
                    sequence_order: m.sequence_order,
                    title: m.title,
                    objective: m.objective,
                    daily_atomic_quest: "",
                    progress_percentage: m.progress_percentage,
                },
            });

            await prisma.campaignContractProgress.create({
                data: {
                    user_id: user.id,
                    contract_id: contract.id,
                    status: m.status,
                },
            });
        }

        return { user, guild, game };
    };

    test.afterEach(async () => {
        if (createdGameIds.length > 0) {
            await prisma.campaignContractProgress.deleteMany({
                where: { contract: { game_id: { in: createdGameIds } } },
            });
            await prisma.campaignContract.deleteMany({
                where: { game_id: { in: createdGameIds } },
            });
            await prisma.gameProgress.deleteMany({
                where: { game_id: { in: createdGameIds } },
            });
            await prisma.game.deleteMany({
                where: { id: { in: createdGameIds } },
            });
        }
        if (createdGuildIds.length > 0) {
            await prisma.guildMember.deleteMany({
                where: { guild_id: { in: createdGuildIds } },
            });
            await prisma.guild.deleteMany({
                where: { id: { in: createdGuildIds } },
            });
        }
        if (createdUserIds.length > 0) {
            await prisma.user.deleteMany({
                where: { id: { in: createdUserIds } },
            });
        }

        createdUserIds = [];
        createdGuildIds = [];
        createdGameIds = [];
    });

    test("Membro comum vê 50% cumulativo, badges sem '+', data-active-card='true' e NÃO vê Clear Contracts", async ({
        page,
    }) => {
        const suffix = Date.now();
        const email = `member_nb_${suffix}@e2e.local`;
        const username = `member_nb_${suffix}`;

        await setupScenario({ email, username, userRole: "MEMBER", guildRole: "MEMBER" });

        await page.goto("/login", { waitUntil: "load" });
        await page.getByLabel("E-mail").fill(email);
        await page.getByLabel("Senha").fill("testpass123");
        await page.getByRole("button", { name: "Entrar" }).click();
        await expect(page.getByRole("link", { name: "Notice Board" })).toBeVisible({
            timeout: 15000,
        });

        await page.goto("/board", { waitUntil: "load" });

        // 1. Barra de progresso cumulativa deve exibir exatamente 50% (não 75% nem 100%)
        const progressBar = page.getByRole("progressbar").first();
        await expect(progressBar).toBeVisible({ timeout: 15000 });
        await expect(progressBar).toHaveAttribute("aria-valuenow", "50");

        // 2. Cards exibem porcentagem cumulativa sem o sinal '+'
        await expect(page.getByText("25% Total", { exact: true })).toBeVisible();
        await expect(page.getByText("50% Total", { exact: true })).toBeVisible();
        await expect(page.getByText("75% Total", { exact: true })).toBeVisible();
        await expect(page.getByText("100% Total", { exact: true })).toBeVisible();
        await expect(page.getByText("+25% Total")).toHaveCount(0);
        await expect(page.getByText("+50% Total")).toHaveCount(0);

        // 3. Atributo data-active-card alinhado com o seletor do useEffect
        await expect(page.locator('[data-active-card="true"]')).toHaveCount(1);
        await expect(page.locator('[data-active-card="true"]')).toContainText("CONTRACT #3");
        await expect(page.locator('[data-active-card="false"]')).toHaveCount(3);

        // 4. Botão Clear Contracts NÃO deve ser exibido para membros comuns
        await expect(page.getByRole("button", { name: /Clear Contracts/i })).toHaveCount(0);
    });

    test("UserRole.GUILD_MASTER vê o botão Clear Contracts no mural sem depender de @test.com", async ({
        page,
    }) => {
        const suffix = Date.now();
        const email = `gm_nb_${suffix}@e2e.local`;
        const username = `gm_nb_${suffix}`;

        await setupScenario({ email, username, userRole: "GUILD_MASTER", guildRole: "MEMBER" });

        await page.goto("/login", { waitUntil: "load" });
        await page.getByLabel("E-mail").fill(email);
        await page.getByLabel("Senha").fill("testpass123");
        await page.getByRole("button", { name: "Entrar" }).click();
        await expect(page.getByRole("link", { name: "Notice Board" })).toBeVisible({
            timeout: 15000,
        });

        await page.goto("/board", { waitUntil: "load" });

        await expect(page.getByRole("button", { name: /Clear Contracts/i })).toBeVisible({
            timeout: 15000,
        });
    });

    test("GuildRole.LEADER da guilda ativa vê o botão Clear Contracts no mural sem depender de @test.com", async ({
        page,
    }) => {
        const suffix = Date.now();
        const email = `leader_nb_${suffix}@e2e.local`;
        const username = `leader_nb_${suffix}`;

        await setupScenario({ email, username, userRole: "MEMBER", guildRole: "LEADER" });

        await page.goto("/login", { waitUntil: "load" });
        await page.getByLabel("E-mail").fill(email);
        await page.getByLabel("Senha").fill("testpass123");
        await page.getByRole("button", { name: "Entrar" }).click();
        await expect(page.getByRole("link", { name: "Notice Board" })).toBeVisible({
            timeout: 15000,
        });

        await page.goto("/board", { waitUntil: "load" });

        await expect(page.getByRole("button", { name: /Clear Contracts/i })).toBeVisible({
            timeout: 15000,
        });
    });
});
