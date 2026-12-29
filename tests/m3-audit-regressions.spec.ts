import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import {
    calculateSpecialProposalThresholds,
    personalGameInputSchema,
    rollPersonalQuestSchema,
} from "../src/lib/quest-validation";

const readSrc = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

test.describe("M3 Audit Regressions — C1–C3 (Security & APIs)", () => {
    test("C1: /api/games e /api/igdb exigem sessão (401)", async ({ request }) => {
        const gamesGet = await request.get("/api/games");
        expect(gamesGet.status()).toBe(401);

        const gamesDelete = await request.delete("/api/games", {
            data: {},
        });
        expect(gamesDelete.status()).toBe(401);

        const igdbPost = await request.post("/api/igdb", {
            data: { query: "Zelda" },
        });
        expect(igdbPost.status()).toBe(401);
    });

    test("C1 & C3: /api/igdb e /api/ai/hltb rejeitam payload inválido autenticado (400)", async ({
        page,
    }) => {
        const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        const password = "testPassword123";
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({
            data: {
                username: `m3_reg_${suffix}`,
                email: `m3_reg_${suffix}@e2e.local`,
                password: hashedPassword,
            },
        });

        try {
            await page.goto("/login", { waitUntil: "load" });
            await page.getByLabel("E-mail").fill(user.email!);
            await page.getByLabel("Senha").fill(password);
            await page.getByRole("button", { name: "Entrar" }).click();
            await expect(page.locator("body")).toContainText("Quest", { timeout: 15000 });

            const shortIgdb = await page.request.post("/api/igdb", {
                data: { query: "a" },
            });
            expect(shortIgdb.status()).toBe(400);

            const tooLongIgdb = await page.request.post("/api/igdb", {
                data: { query: "x".repeat(101) },
            });
            expect(tooLongIgdb.status()).toBe(400);

            const rawOverflowHltb = await page.request.post("/api/ai/hltb", {
                data: { titles: Array.from({ length: 21 }, (_, i) => `Game ${i}`) },
            });
            expect(rawOverflowHltb.status()).toBe(400);

            const invalidJsonDelete = await page.request.delete("/api/games", {
                headers: { "Content-Type": "application/json" },
                data: "{invalid",
            });
            expect(invalidJsonDelete.status()).toBe(400);
        } finally {
            await prisma.user.deleteMany({ where: { id: user.id } });
        }
    });

    test("C2 & C3: invariantes estruturais de auth, RBAC e chave Gemini em header", async () => {
        const personalActions = readSrc("src/app/lib/personal-quest-actions.ts");
        const poolActions = readSrc("src/app/lib/pool-actions.ts");
        const poolsApi = readSrc("src/lib/pools-api.ts");
        const randomizerPage = readSrc("src/app/(main)/randomizer/page.tsx");
        const hltbRoute = readSrc("src/app/api/ai/hltb/route.ts");

        // C2: getUserPersonalActiveQuests não aceita userId arbitrário
        const getActiveFn = personalActions.slice(
            personalActions.indexOf("export async function getUserPersonalActiveQuests"),
            personalActions.indexOf("export async function setPersonalActiveQuest"),
        );
        expect(getActiveFn).not.toContain("userId?:");
        expect(getActiveFn).toContain("session?.user?.id");

        // C2: sem bypass @test.com em pool-actions e sem role "ADMIN" em pools-api
        expect(poolActions).not.toContain("@test.com");
        expect(poolsApi).not.toContain('"ADMIN"');

        // C2: página alinha canAddGames/isLeader a activeGuild && myIsActive
        expect(randomizerPage).toContain("myIsActive");

        // C3: chave enviada via header x-goog-api-key (sem ?key= na URL) e cache só em hltb_time: null
        expect(hltbRoute).toContain("x-goog-api-key");
        expect(hltbRoute).not.toContain("?key=");
        expect(hltbRoute).toContain("hltb_time: null");
    });
});

test.describe("M3 Audit Regressions — A1–A2 (Domain, Quórum & CSPRNG)", () => {
    test("A2: calculateSpecialProposalThresholds aplica maioria simples correta (N=1..5)", async () => {
        expect(calculateSpecialProposalThresholds(1)).toEqual({
            approvalQuorum: 1,
            rejectThreshold: 1,
        });
        expect(calculateSpecialProposalThresholds(2)).toEqual({
            approvalQuorum: 2,
            rejectThreshold: 1,
        });
        expect(calculateSpecialProposalThresholds(3)).toEqual({
            approvalQuorum: 2,
            rejectThreshold: 2,
        });
        expect(calculateSpecialProposalThresholds(4)).toEqual({
            approvalQuorum: 3,
            rejectThreshold: 2,
        });
        expect(calculateSpecialProposalThresholds(5)).toEqual({
            approvalQuorum: 3,
            rejectThreshold: 3,
        });
    });

    test("A1: Zod bloqueia URL insegura e lista inválida em rollPersonalQuestSchema", async () => {
        const badUrl = personalGameInputSchema.safeParse({
            title: "Evil Game",
            cover_url: "javascript:alert(1)",
            quest_type: "MAIN_QUEST",
        });
        expect(badUrl.success).toBe(false);

        const tooFew = rollPersonalQuestSchema.safeParse({
            questType: "MAIN_QUEST",
            candidates: [{ title: "Only One", quest_type: "MAIN_QUEST" }],
        });
        expect(tooFew.success).toBe(false);

        const duplicate = rollPersonalQuestSchema.safeParse({
            questType: "MAIN_QUEST",
            candidates: [
                { title: "Hades", quest_type: "MAIN_QUEST" },
                { title: "hades", quest_type: "MAIN_QUEST" },
            ],
        });
        expect(duplicate.success).toBe(false);

        const tooMany = rollPersonalQuestSchema.safeParse({
            questType: "MAIN_QUEST",
            candidates: [1, 2, 3, 4, 5].map((n) => ({
                title: `Game ${n}`,
                quest_type: "MAIN_QUEST" as const,
            })),
        });
        expect(tooMany.success).toBe(false);
    });

    test("A1 & A2: CSPRNG (crypto.randomInt), locks FOR UPDATE e sem email em SpecialProposalDTO", async () => {
        const poolActions = readSrc("src/app/lib/pool-actions.ts");
        const personalActions = readSrc("src/app/lib/personal-quest-actions.ts");
        const specialActions = readSrc("src/app/lib/special-game-actions.ts");

        expect(poolActions).toContain("randomInt(");
        expect(poolActions).not.toContain("Math.random()");
        expect(personalActions).toContain("randomInt(");
        expect(personalActions).not.toContain("Math.random()");

        expect(personalActions).toContain("FOR UPDATE");
        expect(specialActions).toContain("FOR UPDATE");

        expect(specialActions).not.toContain("email: true");
        expect(specialActions).not.toContain("as unknown as SpecialProposalDTO[]");
    });
});

test.describe("M3 Audit Regressions — UX01–UX04 (A11y, Multi-Theme & Copy PT-BR)", () => {
    test("UX01–UX04: sem window.confirm, sem <main> aninhado, h1, ARIA e sem #bd0df2 hardcoded", async () => {
        const randomizerPage = readSrc("src/app/(main)/randomizer/page.tsx");
        const randomizerClient = readSrc("src/components/game/RandomizerClient.tsx");
        const header = readSrc("src/components/game/randomizer/RandomizerHeader.tsx");
        const specialCard = readSrc("src/components/game/randomizer/RandomizerSpecialGameCard.tsx");
        const rollOverlay = readSrc("src/components/game/randomizer/RandomizerRollOverlay.tsx");
        const personalHub = readSrc("src/components/game/PersonalQuestHub.tsx");
        const votingToast = readSrc("src/components/game/ActivePauseVotingToast.tsx");

        // UX01: sem <main> aninhado e com <h1>
        expect(randomizerPage).not.toContain("<main");
        expect(header).toContain("<h1");

        // UX03: sem window.confirm()
        expect(randomizerClient).not.toContain("window.confirm(");

        // UX04: sem "Lucas" hardcoded, sem transition-all, ARIA obrigatório
        expect(votingToast).not.toContain('"Lucas"');
        expect(specialCard).toContain('role="listbox"');
        expect(rollOverlay).toContain('role="dialog"');
        expect(rollOverlay).toContain("Escape");
        expect(personalHub).toContain('role="progressbar"');

        // UX02 & UX04: zero #bd0df2 hardcoded e zero transition-all nos componentes M3
        const gameComponentsDir = path.join(process.cwd(), "src/components/game");
        const walk = (dir: string): string[] =>
            fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
                const full = path.join(dir, entry.name);
                return entry.isDirectory() ? walk(full) : full.endsWith(".tsx") ? [full] : [];
            });

        for (const file of walk(gameComponentsDir)) {
            const content = fs.readFileSync(file, "utf-8");
            const basename = path.basename(file);
            // RandomizerRollOverlay e ThemedEmblemIcon mantêm #bd0df2 apenas no ramo cyberpunk (exceção oficial de marca)
            if (basename !== "RandomizerRollOverlay.tsx" && basename !== "ThemedEmblemIcon.tsx") {
                expect(content, `Hardcoded #bd0df2 em ${file}`).not.toContain("#bd0df2");
            }
            expect(content, `transition-all em ${file}`).not.toContain("transition-all");
        }
    });
});
