import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import {
    clearNoticeBoardCore,
    generateManualNoticeBoardCore,
    generateNoticeBoardCore,
    type NoticeBoardActiveGuildContext,
} from "../src/lib/notice-board-core";
import {
    NoticeBoardDomainError,
    getRecommendedContractRange,
    getSafeNoticeBoardErrorMessage,
    parseContractProgressId,
    parseGeneratedContracts,
    sanitizePromptField,
    truncatePromptContext,
    type GeneratedContract,
} from "../src/lib/notice-board-validation";
import {
    completeContractForUser,
    ensureUserContractProgress,
    uncompleteContractForUser,
} from "../src/services/notice-board-progression";

const readSrc = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

interface DbSnapshot {
    user: number;
    guild: number;
    guildMember: number;
    game: number;
    gameProgress: number;
    pool: number;
    poolEntry: number;
    campaignContract: number;
    campaignContractProgress: number;
}

async function takeDbSnapshot(): Promise<DbSnapshot> {
    const [
        user,
        guild,
        guildMember,
        game,
        gameProgress,
        pool,
        poolEntry,
        campaignContract,
        campaignContractProgress,
    ] = await Promise.all([
        prisma.user.count(),
        prisma.guild.count(),
        prisma.guildMember.count(),
        prisma.game.count(),
        prisma.gameProgress.count(),
        prisma.pool.count(),
        prisma.poolEntry.count(),
        prisma.campaignContract.count(),
        prisma.campaignContractProgress.count(),
    ]);
    return {
        user,
        guild,
        guildMember,
        game,
        gameProgress,
        pool,
        poolEntry,
        campaignContract,
        campaignContractProgress,
    };
}

const sampleContracts: GeneratedContract[] = [
    {
        sequence_order: 1,
        title: "Capítulo 1: Prólogo",
        objective: "Concluir o prólogo e chegar ao acampamento inicial.",
        progress_percentage: 33,
    },
    {
        sequence_order: 2,
        title: "Capítulo 2: Ruínas",
        objective: "Explorar as ruínas antigas e derrotar o guardião.",
        progress_percentage: 66,
    },
    {
        sequence_order: 3,
        title: "Capítulo 3: Final",
        objective: "Derrotar o chefe final e encerrar a campanha principal.",
        progress_percentage: 100,
    },
];

let snapshotBefore: DbSnapshot;

test.beforeAll(async () => {
    snapshotBefore = await takeDbSnapshot();
});

test.afterAll(async () => {
    const snapshotAfter = await takeDbSnapshot();
    expect(snapshotAfter, "SNAPSHOT_DELTA deve ser 0 ao final da suíte M4").toEqual(snapshotBefore);
});

test.describe("M4 Audit Regressions — C1–C3 (Segurança, RBAC, IA & Concorrência)", () => {
    let createdUserIds: string[] = [];
    let createdGuildIds: string[] = [];
    let createdGameIds: string[] = [];

    const mkSuffix = () => `${Date.now()}_${Math.floor(Math.random() * 100000)}`;

    test.afterEach(async () => {
        if (createdGameIds.length > 0) {
            await prisma.poolEntry.deleteMany({ where: { game_id: { in: createdGameIds } } });
            await prisma.pool.deleteMany({ where: { winner_game_id: { in: createdGameIds } } });
            await prisma.campaignContractProgress.deleteMany({
                where: { contract: { game_id: { in: createdGameIds } } },
            });
            await prisma.campaignContract.deleteMany({
                where: { game_id: { in: createdGameIds } },
            });
            await prisma.gameProgress.deleteMany({ where: { game_id: { in: createdGameIds } } });
            await prisma.game.deleteMany({ where: { id: { in: createdGameIds } } });
        }
        if (createdGuildIds.length > 0) {
            await prisma.pool.deleteMany({ where: { guild_id: { in: createdGuildIds } } });
            await prisma.guildMember.deleteMany({ where: { guild_id: { in: createdGuildIds } } });
            await prisma.guild.deleteMany({ where: { id: { in: createdGuildIds } } });
        }
        if (createdUserIds.length > 0) {
            await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
        }
        createdUserIds = [];
        createdGuildIds = [];
        createdGameIds = [];
    });

    test("C1: Zod rejeita UUIDs inválidos e sanitiza erros técnicos", async () => {
        const resGen = await generateNoticeBoardCore({
            userId: "user-any",
            gameId: "not-a-uuid",
            activeGuild: null,
            generateContracts: async () => sampleContracts,
        });
        expect(resGen.success).toBe(false);

        const resManual = await generateManualNoticeBoardCore({
            userId: "user-any",
            gameId: "not-a-uuid",
            activeGuild: null,
        });
        expect(resManual.success).toBe(false);

        const resClear = await clearNoticeBoardCore({
            userId: "user-any",
            gameId: "not-a-uuid",
            activeGuild: null,
        });
        expect(resClear.success).toBe(false);

        expect(parseContractProgressId("invalid-id").success).toBe(false);

        expect(
            getSafeNoticeBoardErrorMessage(
                new NoticeBoardDomainError("Mensagem segura de domínio"),
                "Fallback",
            ),
        ).toBe("Mensagem segura de domínio");
        expect(
            getSafeNoticeBoardErrorMessage(new Error("prisma P2025 raw stack"), "Fallback seguro"),
        ).toBe("Fallback seguro");
    });

    test("C1 & C3: vínculo legítimo é exigido antes da reserva de token e da IA", async () => {
        const suffix = mkSuffix();
        const user = await prisma.user.create({
            data: {
                email: `m4_unlinked_${suffix}@e2e.local`,
                username: `m4_unlinked_${suffix}`,
                role: "MEMBER",
                notice_board_tokens: 2,
            },
        });
        createdUserIds.push(user.id);

        const game = await prisma.game.create({
            data: {
                title: `M4 Unlinked Game ${suffix}`,
                quest_type: "MAIN_QUEST",
                hltb_time: 20,
            },
        });
        createdGameIds.push(game.id);

        let generatorCalls = 0;
        const aiRes = await generateNoticeBoardCore({
            userId: user.id,
            gameId: game.id,
            activeGuild: null,
            generateContracts: async () => {
                generatorCalls++;
                return sampleContracts;
            },
        });
        expect(aiRes.success).toBe(false);
        expect(generatorCalls).toBe(0);

        const manualRes = await generateManualNoticeBoardCore({
            userId: user.id,
            gameId: game.id,
            activeGuild: null,
        });
        expect(manualRes.success).toBe(false);

        const afterUser = await prisma.user.findUnique({
            where: { id: user.id },
            select: { notice_board_tokens: true },
        });
        expect(afterUser?.notice_board_tokens).toBe(2);
    });

    test("C1: clearNoticeBoardCore aplica RBAC DB-first e bloqueia exclusão cross-tenant (C1-2 A)", async () => {
        const suffix = mkSuffix();
        const [memberA, leaderA, gm, outsiderB] = await Promise.all([
            prisma.user.create({
                data: {
                    email: `m4_mem_a_${suffix}@e2e.local`,
                    username: `m4_mem_a_${suffix}`,
                    role: "MEMBER",
                },
            }),
            prisma.user.create({
                data: {
                    email: `m4_lead_a_${suffix}@e2e.local`,
                    username: `m4_lead_a_${suffix}`,
                    role: "MEMBER",
                },
            }),
            prisma.user.create({
                data: {
                    email: `m4_gm_${suffix}@e2e.local`,
                    username: `m4_gm_${suffix}`,
                    role: "GUILD_MASTER",
                },
            }),
            prisma.user.create({
                data: {
                    email: `m4_out_b_${suffix}@e2e.local`,
                    username: `m4_out_b_${suffix}`,
                    role: "MEMBER",
                },
            }),
        ]);
        createdUserIds.push(memberA.id, leaderA.id, gm.id, outsiderB.id);

        const guildA = await prisma.guild.create({
            data: {
                name: `M4 Guild A ${suffix}`,
                slug: `m4-guild-a-${suffix}`,
                invite_code: `MA${suffix.slice(-6)}`,
                owner_id: leaderA.id,
                members: {
                    create: [
                        { user_id: leaderA.id, role: "LEADER", is_active: true },
                        { user_id: memberA.id, role: "MEMBER", is_active: true },
                    ],
                },
            },
        });
        createdGuildIds.push(guildA.id);

        const [linkedGame, unrelatedGame] = await Promise.all([
            prisma.game.create({
                data: { title: `M4 Linked ${suffix}`, quest_type: "MAIN_QUEST", hltb_time: 18 },
            }),
            prisma.game.create({
                data: { title: `M4 Unrelated ${suffix}`, quest_type: "MAIN_QUEST", hltb_time: 18 },
            }),
        ]);
        createdGameIds.push(linkedGame.id, unrelatedGame.id);

        await prisma.gameProgress.create({
            data: { user_id: leaderA.id, game_id: linkedGame.id, status: "ACTIVE" },
        });

        const contracts = await prisma.campaignContract.createManyAndReturn({
            data: sampleContracts.map((c) => ({
                game_id: linkedGame.id,
                guild_id: guildA.id,
                sequence_order: c.sequence_order,
                title: c.title,
                objective: c.objective,
                daily_atomic_quest: "",
                progress_percentage: c.progress_percentage,
            })),
        });

        const guildACtxMember: NoticeBoardActiveGuildContext = {
            id: guildA.id,
            myRole: "MEMBER",
            myIsActive: true,
            members: [{ userId: leaderA.id }, { userId: memberA.id }],
        };
        const guildACtxLeader: NoticeBoardActiveGuildContext = {
            ...guildACtxMember,
            myRole: "LEADER",
        };

        // MEMBER comum bloqueado
        const memClear = await clearNoticeBoardCore({
            userId: memberA.id,
            gameId: linkedGame.id,
            activeGuild: guildACtxMember,
        });
        expect(memClear.success).toBe(false);

        // LEADER em jogo sem vínculo com a guilda bloqueado
        const leaderUnrelated = await clearNoticeBoardCore({
            userId: leaderA.id,
            gameId: unrelatedGame.id,
            activeGuild: guildACtxLeader,
        });
        expect(leaderUnrelated.success).toBe(false);

        // Progresso COMPLETED de outsiderB bloqueia exclusão cross-tenant
        const outsiderProgress = await prisma.campaignContractProgress.create({
            data: {
                user_id: outsiderB.id,
                contract_id: contracts[0].id,
                status: "COMPLETED",
            },
        });
        const crossTenantBlocked = await clearNoticeBoardCore({
            userId: leaderA.id,
            gameId: linkedGame.id,
            activeGuild: guildACtxLeader,
        });
        expect(crossTenantBlocked.success).toBe(false);
        expect(
            await prisma.campaignContract.count({ where: { game_id: linkedGame.id } }),
        ).toBe(3);

        // Remover progresso cross-tenant -> LEADER limpa com sucesso
        await prisma.campaignContractProgress.delete({ where: { id: outsiderProgress.id } });
        const leaderClear = await clearNoticeBoardCore({
            userId: leaderA.id,
            gameId: linkedGame.id,
            activeGuild: guildACtxLeader,
        });
        expect(leaderClear.success).toBe(true);
        expect(
            await prisma.campaignContract.count({ where: { game_id: linkedGame.id } }),
        ).toBe(0);

        // GUILD_MASTER também possui permissão global
        const gmClear = await clearNoticeBoardCore({
            userId: gm.id,
            gameId: unrelatedGame.id,
            activeGuild: null,
        });
        expect(gmClear.success).toBe(true);
    });

    test("C2: parseGeneratedContracts, sanitização anti-injection e prompt factual SIDE_QUEST", () => {
        expect(parseGeneratedContracts(sampleContracts.slice(0, 2)).success).toBe(false);
        expect(
            parseGeneratedContracts(
                Array.from({ length: 13 }, (_, idx) => ({
                    sequence_order: idx + 1,
                    title: `Cap ${idx + 1}`,
                    objective: "Completar etapa principal com sucesso.",
                    progress_percentage: Math.min(100, (idx + 1) * 7),
                })),
            ).success,
        ).toBe(false);

        // Duplicado
        expect(
            parseGeneratedContracts([
                sampleContracts[0],
                { ...sampleContracts[1], sequence_order: 1 },
                sampleContracts[2],
            ]).success,
        ).toBe(false);

        // Pulo de sequence_order
        expect(
            parseGeneratedContracts([
                sampleContracts[0],
                { ...sampleContracts[1], sequence_order: 4 },
                { ...sampleContracts[2], sequence_order: 5 },
            ]).success,
        ).toBe(false);

        // progress_percentage não-monotônico
        expect(
            parseGeneratedContracts([
                { ...sampleContracts[0], progress_percentage: 50 },
                { ...sampleContracts[1], progress_percentage: 50 },
                sampleContracts[2],
            ]).success,
        ).toBe(false);

        // Último != 100
        expect(
            parseGeneratedContracts([
                sampleContracts[0],
                sampleContracts[1],
                { ...sampleContracts[2], progress_percentage: 90 },
            ]).success,
        ).toBe(false);

        // Válido desordenado normaliza corretamente
        const unsorted = parseGeneratedContracts([
            sampleContracts[2],
            sampleContracts[0],
            sampleContracts[1],
        ]);
        expect(unsorted.success).toBe(true);
        if (unsorted.success) {
            expect(unsorted.data.map((c) => c.sequence_order)).toEqual([1, 2, 3]);
        }

        // Sanitização e truncamento
        expect(sanitizePromptField("Title <script>```ignore\n\t", 20, "Fallback")).not.toMatch(
            /[<>`]/,
        );
        const truncated = truncatePromptContext("prefix </web_context> " + "a".repeat(200), 50);
        expect(truncated).not.toContain("</web_context>");
        expect(truncated).toContain("[...contexto truncado]");

        // Prompt factual de SIDE_QUEST e timeout em notice-board-service.ts
        const serviceSrc = readSrc("src/services/notice-board-service.ts");
        expect(serviceSrc).toContain("SIDE_QUEST é um jogo curto com menos de 10 horas");
        expect(serviceSrc).toContain("NÃO crie objetivos de missões secundárias/sidequests");
        expect(serviceSrc).toContain("withTimeout(");
        expect(serviceSrc).toContain("AbortSignal.timeout(");
    });

    test("C2: P2002 intra-batch sem contratos persistidos NÃO retorna cached: true e estorna token", async () => {
        const suffix = mkSuffix();
        const user = await prisma.user.create({
            data: {
                email: `m4_p2002_${suffix}@e2e.local`,
                username: `m4_p2002_${suffix}`,
                role: "MEMBER",
                notice_board_tokens: 2,
            },
        });
        createdUserIds.push(user.id);

        const game = await prisma.game.create({
            data: {
                title: `M4 P2002 Game ${suffix}`,
                quest_type: "MAIN_QUEST",
                hltb_time: 12,
                nominated_by_id: user.id,
            },
        });
        createdGameIds.push(game.id);

        await prisma.gameProgress.create({
            data: { user_id: user.id, game_id: game.id, status: "ACTIVE" },
        });

        const res = await generateNoticeBoardCore({
            userId: user.id,
            gameId: game.id,
            activeGuild: null,
            generateContracts: async () => {
                throw { code: "P2002", message: "Simulated intra-batch unique violation" };
            },
        });

        expect(res.success).toBe(false);
        const afterUser = await prisma.user.findUnique({
            where: { id: user.id },
            select: { notice_board_tokens: true },
        });
        expect(afterUser?.notice_board_tokens).toBe(2);
    });

    test("C3: chamadas concorrentes em generateManualNoticeBoardCore criam exatamente 4 contratos", async () => {
        const suffix = mkSuffix();
        const user = await prisma.user.create({
            data: {
                email: `m4_man_conc_${suffix}@e2e.local`,
                username: `m4_man_conc_${suffix}`,
                role: "MEMBER",
            },
        });
        createdUserIds.push(user.id);

        const game = await prisma.game.create({
            data: {
                title: `M4 Manual Conc ${suffix}`,
                quest_type: "MAIN_QUEST",
                hltb_time: 15,
            },
        });
        createdGameIds.push(game.id);

        await prisma.gameProgress.create({
            data: { user_id: user.id, game_id: game.id, status: "ACTIVE" },
        });

        const [r1, r2] = await Promise.all([
            generateManualNoticeBoardCore({ userId: user.id, gameId: game.id, activeGuild: null }),
            generateManualNoticeBoardCore({ userId: user.id, gameId: game.id, activeGuild: null }),
        ]);

        expect(r1.success).toBe(true);
        expect(r2.success).toBe(true);
        expect(await prisma.campaignContract.count({ where: { game_id: game.id } })).toBe(4);
    });
});

test.describe("M4 Audit Regressions — A1 & M1 (Progressão LIFO, Deadlock & Performance)", () => {
    let createdUserIds: string[] = [];
    let createdGameIds: string[] = [];

    const mkSuffix = () => `${Date.now()}_${Math.floor(Math.random() * 100000)}`;

    test.afterEach(async () => {
        if (createdGameIds.length > 0) {
            await prisma.campaignContractProgress.deleteMany({
                where: { contract: { game_id: { in: createdGameIds } } },
            });
            await prisma.campaignContract.deleteMany({
                where: { game_id: { in: createdGameIds } },
            });
            await prisma.gameProgress.deleteMany({ where: { game_id: { in: createdGameIds } } });
            await prisma.game.deleteMany({ where: { id: { in: createdGameIds } } });
        }
        if (createdUserIds.length > 0) {
            await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
        }
        createdUserIds = [];
        createdGameIds = [];
    });

    test("A1: complete/uncomplete respeitam GameProgress ACTIVE, LIFO, DROPPED e max_active_quests", async () => {
        const suffix = mkSuffix();
        const user = await prisma.user.create({
            data: { email: `m4_a1_${suffix}@e2e.local`, username: `m4_a1_${suffix}` },
        });
        createdUserIds.push(user.id);

        const [gameMain, otherMain] = await Promise.all([
            prisma.game.create({
                data: { title: `M4 A1 Main ${suffix}`, quest_type: "MAIN_QUEST", hltb_time: 20 },
            }),
            prisma.game.create({
                data: { title: `M4 A1 Other ${suffix}`, quest_type: "MAIN_QUEST", hltb_time: 20 },
            }),
        ]);
        createdGameIds.push(gameMain.id, otherMain.id);

        const contracts = await prisma.campaignContract.createManyAndReturn({
            data: sampleContracts.map((c) => ({
                game_id: gameMain.id,
                sequence_order: c.sequence_order,
                title: c.title,
                objective: c.objective,
                daily_atomic_quest: "",
                progress_percentage: c.progress_percentage,
            })),
        });
        const sortedContracts = [...contracts].sort((a, b) => a.sequence_order - b.sequence_order);

        const synced = await ensureUserContractProgress(user.id, gameMain.id);
        expect(synced.length).toBe(3);
        const pIds = sortedContracts.map(
            (c) => synced.find((s) => s.id === c.id)!.user_progresses[0].id,
        );

        // Sem GameProgress -> bloqueia (A1-1 A)
        await expect(
            completeContractForUser({ userId: user.id, contractProgressId: pIds[0] }),
        ).rejects.toThrow(/iniciar ou entrar/);

        // DROPPED -> bloqueia conclusão
        const gp = await prisma.gameProgress.create({
            data: { user_id: user.id, game_id: gameMain.id, status: "DROPPED" },
        });
        await expect(
            completeContractForUser({ userId: user.id, contractProgressId: pIds[0] }),
        ).rejects.toThrow(/DROPPED/);

        // Ativar e avançar #1 -> #2 -> #3
        await prisma.gameProgress.update({ where: { id: gp.id }, data: { status: "ACTIVE" } });
        await completeContractForUser({ userId: user.id, contractProgressId: pIds[0] });
        await completeContractForUser({ userId: user.id, contractProgressId: pIds[1] });

        // Trava LIFO: não pode desfazer #1 enquanto #2 está COMPLETED
        await expect(
            uncompleteContractForUser({ userId: user.id, contractProgressId: pIds[0] }),
        ).rejects.toThrow(/contratos posteriores/);

        const finalRes = await completeContractForUser({
            userId: user.id,
            contractProgressId: pIds[2],
        });
        expect(finalRes.isGameFinished).toBe(true);

        // Ocupar slot MAIN_QUEST com outro jogo -> bloqueia reversão COMPLETED -> ACTIVE (A1-2 A)
        await prisma.gameProgress.create({
            data: { user_id: user.id, game_id: otherMain.id, status: "ACTIVE" },
        });
        await expect(
            uncompleteContractForUser({
                userId: user.id,
                contractProgressId: pIds[2],
                maxActiveQuests: 2,
            }),
        ).rejects.toThrow(/ocupando o slot/);
    });

    test("A1: ensureUserContractProgress recupera deadlock em progresso parcial todo LOCKED", async () => {
        const suffix = mkSuffix();
        const user = await prisma.user.create({
            data: { email: `m4_deadlock_${suffix}@e2e.local`, username: `m4_deadlock_${suffix}` },
        });
        createdUserIds.push(user.id);

        const game = await prisma.game.create({
            data: { title: `M4 Deadlock ${suffix}`, quest_type: "MAIN_QUEST", hltb_time: 12 },
        });
        createdGameIds.push(game.id);

        const contracts = await prisma.campaignContract.createManyAndReturn({
            data: sampleContracts.map((c) => ({
                game_id: game.id,
                sequence_order: c.sequence_order,
                title: c.title,
                objective: c.objective,
                daily_atomic_quest: "",
                progress_percentage: c.progress_percentage,
            })),
        });
        const sorted = [...contracts].sort((a, b) => a.sequence_order - b.sequence_order);

        await prisma.campaignContractProgress.createMany({
            data: [
                { user_id: user.id, contract_id: sorted[0].id, status: "COMPLETED" },
                { user_id: user.id, contract_id: sorted[1].id, status: "LOCKED" },
            ],
        });

        const recovered = await ensureUserContractProgress(user.id, game.id);
        expect(recovered.map((c) => c.user_progresses[0]?.status)).toEqual([
            "COMPLETED",
            "AVAILABLE",
            "LOCKED",
        ]);
    });

    test("M1 & B1: invariantes de query única, índices, zero password select, zero @deprecated e NoticeBoardActionResult", () => {
        const boardPageSrc = readSrc("src/app/(main)/board/page.tsx");
        const actionsSrc = readSrc("src/app/lib/notice-board-actions.ts");
        const coreSrc = readSrc("src/lib/notice-board-core.ts");
        const clientSrc = readSrc("src/components/contracts/NoticeBoardMuralClient.tsx");
        const schemaSrc = readSrc("prisma/schema.prisma");

        // Zero query duplicada de campaignContract.findMany no SSR
        expect(boardPageSrc).not.toContain("campaignContract.findMany");

        // Zero leitura de password em M4
        expect(coreSrc).not.toMatch(/password/i);
        expect(actionsSrc).not.toMatch(/password/i);

        // Índices Prisma
        expect(schemaSrc).toContain("@@index([contract_id])");
        expect(schemaSrc).toContain("@@index([user_id, status])");

        // Zero imports @deprecated e presença de NoticeBoardActionResult
        for (const src of [boardPageSrc, actionsSrc, coreSrc, clientSrc]) {
            expect(src).not.toContain("isRandomizerPlayer");
            expect(src).not.toContain("RANDOMIZER_PLAYER_EMAILS");
        }
        expect(actionsSrc).toContain("NoticeBoardActionResult");
        expect(coreSrc).toContain("NoticeBoardActionResult");
        expect(clientSrc).toContain("NoticeBoardActionResult");
    });

    test("Turbopack: arquivos 'use server' não possuem bare export { ... } nem bare export type { ... }", () => {
        const collectSourceFiles = (dir: string): string[] => {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            const files: string[] = [];
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                if (entry.isDirectory()) {
                    files.push(...collectSourceFiles(fullPath));
                } else if (/\.(ts|tsx|js|jsx|mts|cts)$/.test(entry.name)) {
                    files.push(fullPath);
                }
            }
            return files;
        };

        const srcFiles = collectSourceFiles(path.join(process.cwd(), "src"));
        const violations: string[] = [];

        for (const filePath of srcFiles) {
            const content = fs.readFileSync(filePath, "utf-8");
            if (!/^\s*["']use server["'];?/m.test(content)) continue;

            const relPath = path.relative(process.cwd(), filePath).replace(/\\/g, "/");
            const bareExportRegex = /^\s*export\s+(?:type\s+)?\{[^}]*\}\s*;?\s*(?:\/\/.*)?$/gm;
            for (const match of content.matchAll(bareExportRegex)) {
                violations.push(`${relPath}: ${match[0].trim()}`);
            }
        }

        expect(violations).toEqual([]);
    });

    test("HLTB: getRecommendedContractRange calibra profundidade e libera lore consolidada em modo econômico", () => {
        expect(getRecommendedContractRange(52, true)).toMatchObject({ min: 10, max: 12 });
        expect(getRecommendedContractRange(30, true)).toMatchObject({ min: 8, max: 10 });
        expect(getRecommendedContractRange(15, true)).toMatchObject({ min: 6, max: 8 });
        expect(getRecommendedContractRange(6, false)).toMatchObject({ min: 4, max: 5 });
        expect(getRecommendedContractRange(null, true)).toMatchObject({ min: 6, max: 9 });
        expect(getRecommendedContractRange(null, false)).toMatchObject({ min: 4, max: 5 });

        const serviceSrc = readSrc("src/services/notice-board-service.ts");
        expect(serviceSrc).not.toContain(
            "Use apenas informações reais baseadas no contexto fornecido"
        );
        expect(serviceSrc).toContain("modo econômico");
        expect(serviceSrc).toContain("conhecimento amplamente consolidado");
    });
});

test.describe("M4 Audit Regressions — UX01–UX04 (E2E em /board)", () => {
    let createdUserIds: string[] = [];
    let createdGuildIds: string[] = [];
    let createdGameIds: string[] = [];

    test.afterEach(async () => {
        if (createdGameIds.length > 0) {
            await prisma.campaignContractProgress.deleteMany({
                where: { contract: { game_id: { in: createdGameIds } } },
            });
            await prisma.campaignContract.deleteMany({
                where: { game_id: { in: createdGameIds } },
            });
            await prisma.gameProgress.deleteMany({ where: { game_id: { in: createdGameIds } } });
            await prisma.game.deleteMany({ where: { id: { in: createdGameIds } } });
        }
        if (createdGuildIds.length > 0) {
            await prisma.guildMember.deleteMany({ where: { guild_id: { in: createdGuildIds } } });
            await prisma.guild.deleteMany({ where: { id: { in: createdGuildIds } } });
        }
        if (createdUserIds.length > 0) {
            await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
        }
        createdUserIds = [];
        createdGuildIds = [];
        createdGameIds = [];
    });

    test("UX01–UX04: spoiler blindado, headings h1→h2→h3, ONLY_MAIN, LIFO undo, zero purple leak e jargões claros", async ({
        page,
    }) => {
        const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const email = `m4_ux_${suffix}@e2e.local`;
        const passwordHash = await bcrypt.hash("testpass123", 10);

        const user = await prisma.user.create({
            data: {
                email,
                username: `m4_ux_${suffix}`,
                password: passwordHash,
                role: "MEMBER",
                equipped_theme: "theme-medieval",
            },
        });
        createdUserIds.push(user.id);

        const guild = await prisma.guild.create({
            data: {
                name: `M4 UX Guild ${suffix}`,
                slug: `m4-ux-guild-${suffix}`,
                invite_code: `UX${suffix.slice(-6)}`,
                owner_id: user.id,
                quest_mode: "ONLY_MAIN",
                members: { create: { user_id: user.id, role: "MEMBER", is_active: true } },
            },
        });
        createdGuildIds.push(guild.id);

        const mainGame = await prisma.game.create({
            data: {
                title: `M4 UX Main ${suffix}`,
                quest_type: "MAIN_QUEST",
                hltb_time: 24,
                platform: "PC",
                artwork_url: "https://images.igdb.com/igdb/image/upload/t_1080p/co49x5.jpg",
                nominated_by_id: user.id,
            },
        });
        createdGameIds.push(mainGame.id);

        await prisma.gameProgress.create({
            data: {
                user_id: user.id,
                game_id: mainGame.id,
                status: "ACTIVE",
                progress_percentage: 40,
            },
        });

        const fiveMilestones = [
            { order: 1, title: "Ato 1", pct: 20, status: "COMPLETED" as const },
            { order: 2, title: "Ato 2", pct: 40, status: "COMPLETED" as const },
            { order: 3, title: "Ato 3", pct: 60, status: "AVAILABLE" as const },
            { order: 4, title: "Ato 4", pct: 80, status: "LOCKED" as const },
            { order: 5, title: "Ato 5", pct: 100, status: "LOCKED" as const },
        ];
        for (const m of fiveMilestones) {
            const c = await prisma.campaignContract.create({
                data: {
                    game_id: mainGame.id,
                    guild_id: guild.id,
                    sequence_order: m.order,
                    title: m.title,
                    objective: `Objetivo secreto do ${m.title} para testar blur e acessibilidade.`,
                    daily_atomic_quest: "",
                    progress_percentage: m.pct,
                },
            });
            await prisma.campaignContractProgress.create({
                data: { user_id: user.id, contract_id: c.id, status: m.status },
            });
        }

        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto("/login", { waitUntil: "load" });
        await page.getByLabel("E-mail").fill(email);
        await page.getByLabel("Senha").fill("testpass123");
        await page.getByRole("button", { name: "Entrar" }).click();
        await expect(page.getByRole("link", { name: "Notice Board" })).toBeVisible({
            timeout: 15000,
        });

        await page.goto("/board", { waitUntil: "load" });
        await expect(page.getByRole("heading", { level: 1, name: "BOARD" })).toBeVisible({
            timeout: 15000,
        });

        // Identidade bilíngue preservada + jargão HLTB esclarecido
        await expect(page.getByText("Main Quest", { exact: true })).toBeVisible();
        await expect(page.getByText(/Tempo médio \(~24h\)/)).toBeVisible();

        // ONLY_MAIN sem Side Quest ativa omite lane vazia
        await expect(page.getByText("Side Quest", { exact: true })).toHaveCount(0);

        // Headings h1 -> h2 -> h3 sem salto
        const headingLevels = await page.evaluate(() =>
            Array.from(document.querySelectorAll("main h1, main h2, main h3, main h4")).map((el) =>
                Number(el.tagName.slice(1)),
            ),
        );
        expect(headingLevels.includes(1)).toBe(true);
        expect(headingLevels.includes(2)).toBe(true);
        expect(headingLevels.includes(3)).toBe(true);
        for (let i = 1; i < headingLevels.length; i++) {
            expect(headingLevels[i] - headingLevels[i - 1]).toBeLessThanOrEqual(1);
        }

        // Spoiler leak blindado com aria-hidden="true" e inert nos cards LOCKED
        const lockedCheck = await page.evaluate(() => {
            const blurred = Array.from(document.querySelectorAll(".blur-\\[6px\\]"));
            return blurred.map((el) => ({
                ariaHidden: el.getAttribute("aria-hidden"),
                inert: el.hasAttribute("inert"),
            }));
        });
        expect(lockedCheck.length).toBe(2);
        for (const item of lockedCheck) {
            expect(item.ariaHidden).toBe("true");
            expect(item.inert).toBe(true);
        }

        // 5 contratos -> controles do carrossel acessíveis
        await expect(page.getByText(/Contrato \d+ de 5/)).toBeVisible();
        await expect(page.getByRole("button", { name: "Anterior" })).toBeVisible();
        await expect(page.getByRole("button", { name: "Próximo" })).toBeVisible();

        // LIFO: 2 contratos COMPLETED, apenas 1 botão "Desfazer Compleção"
        await expect(page.getByRole("button", { name: /Desfazer Compleção/i })).toHaveCount(1);

        // Artwork com loading="lazy" e decoding="async"
        const imgAttrs = await page.evaluate(() => {
            const img = document.querySelector("main img");
            return img
                ? { loading: img.getAttribute("loading"), decoding: img.getAttribute("decoding") }
                : null;
        });
        expect(imgAttrs).toEqual({ loading: "lazy", decoding: "async" });

        // Zero purple leak em theme-medieval
        const purpleLeakCount = await page.evaluate(() => {
            const els = Array.from(document.querySelectorAll("main *"));
            let leaks = 0;
            for (const el of els) {
                const style = getComputedStyle(el);
                for (const prop of ["color", "backgroundColor", "borderColor"]) {
                    const val = style[prop as "color" | "backgroundColor" | "borderColor"] || "";
                    if (val.includes("189, 13, 242") || val.includes("217, 70, 239")) {
                        leaks++;
                    }
                }
            }
            return leaks;
        });
        expect(purpleLeakCount).toBe(0);

        // Zero alert() nativo no componente cliente
        const clientSrc = readSrc("src/components/contracts/NoticeBoardMuralClient.tsx");
        expect(clientSrc).not.toMatch(/\balert\s*\(/);
        expect(clientSrc).toContain('role="alert"');
        expect(clientSrc).toContain("Gratuito (sem IA)");
    });
});
