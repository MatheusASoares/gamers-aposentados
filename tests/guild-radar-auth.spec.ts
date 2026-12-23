import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
    loadOtherGuildsRadar,
    loadAllGuildsForSelector,
    type AuthSessionLike,
    type RadarGuildQueryRow,
    type GuildSelectorItemDTO,
} from "../src/lib/guild-radar-auth";

const sampleGuildRows: RadarGuildQueryRow[] = [
    {
        id: "guild-alpha",
        name: "Alpha",
        slug: "alpha",
        level: 5,
        equipped_emblem: "shield",
        quest_mode: "MAIN_AND_SIDE",
        members: [
            { user: { name: "Alice", username: "alice", image: null, level: 4 } },
            { user: { name: null, username: "bob", image: "/bob.png", level: null } },
            { user: { name: null, username: null, image: null, level: 0 } },
        ],
        pools: [
            {
                id: "pool-main-new",
                type: "MAIN_QUEST",
                winner_game: { id: "game-1", title: "Main Game", cover_url: "/m.png" },
            },
            {
                id: "pool-side-new",
                type: "SIDE_QUEST",
                winner_game: { id: "game-2", title: "Side Game", cover_url: null },
            },
        ],
    },
    {
        id: "guild-beta",
        name: "Beta",
        slug: "beta",
        level: 2,
        equipped_emblem: null,
        quest_mode: "ONLY_MAIN",
        members: [
            { user: { name: "Carol", username: "carol", image: null, level: 2 } },
        ],
        pools: [
            {
                id: "pool-beta-main",
                type: "MAIN_QUEST",
                winner_game: { id: "game-3", title: "Beta Main", cover_url: null },
            },
            {
                id: "pool-beta-side",
                type: "SIDE_QUEST",
                winner_game: { id: "game-4", title: "Beta Side Ignored", cover_url: null },
            },
        ],
    },
];

const sampleSelectorGuilds: GuildSelectorItemDTO[] = [
    { id: "guild-alpha", name: "Alpha", slug: "alpha", level: 5 },
    { id: "guild-beta", name: "Beta", slug: "beta", level: 2 },
];

test.describe("C1 — Autorização e Projeção Segura do Radar e Seletor de Guildas", () => {
    test("loadOtherGuildsRadar retorna [] sem consultar o banco quando não autenticado", async () => {
        const unauthenticatedSessions: Array<AuthSessionLike | null> = [
            null,
            {},
            { user: {} },
            { user: { id: "" } },
        ];

        for (const session of unauthenticatedSessions) {
            let dbCalls = 0;
            const result = await loadOtherGuildsRadar(
                {
                    getSession: async () => session,
                    findGuilds: async () => {
                        dbCalls += 1;
                        return sampleGuildRows;
                    },
                },
                "guild-current"
            );

            expect(result).toEqual([]);
            expect(dbCalls).toBe(0);
        }
    });

    test("loadAllGuildsForSelector retorna [] sem consultar o banco quando não autenticado", async () => {
        const unauthenticatedSessions: Array<AuthSessionLike | null> = [
            null,
            { user: {} },
        ];

        for (const session of unauthenticatedSessions) {
            let dbCalls = 0;
            const result = await loadAllGuildsForSelector({
                getSession: async () => session,
                findGuilds: async () => {
                    dbCalls += 1;
                    return sampleSelectorGuilds;
                },
            });

            expect(result).toEqual([]);
            expect(dbCalls).toBe(0);
        }
    });

    test("loadOtherGuildsRadar aplica filtro currentGuildId, respeita quest_mode e omite IDs internos", async () => {
        const capturedWheres: Array<{ id: { not: string } } | undefined> = [];

        const resultWithFilter = await loadOtherGuildsRadar(
            {
                getSession: async () => ({ user: { id: "user-123" } }),
                findGuilds: async (where) => {
                    capturedWheres.push(where);
                    return sampleGuildRows;
                },
            },
            "guild-current"
        );

        const resultWithoutFilter = await loadOtherGuildsRadar({
            getSession: async () => ({ user: { id: "user-123" } }),
            findGuilds: async (where) => {
                capturedWheres.push(where);
                return sampleGuildRows;
            },
        });

        expect(capturedWheres[0]).toEqual({ id: { not: "guild-current" } });
        expect(capturedWheres[1]).toBeUndefined();
        expect(resultWithoutFilter).toHaveLength(2);

        const [alpha, beta] = resultWithFilter;
        expect(alpha.activeGames.map((g) => g.questType)).toEqual(["MAIN", "SIDE"]);
        expect(beta.activeGames.map((g) => g.questType)).toEqual(["MAIN"]);

        expect(alpha.members).toEqual([
            { name: "Alice", image: null, level: 4 },
            { name: "bob", image: "/bob.png", level: 1 },
            { name: "Gamer", image: null, level: 1 },
        ]);

        for (const guild of resultWithFilter) {
            for (const member of guild.members) {
                expect("id" in member).toBe(false);
                expect("userId" in member).toBe(false);
            }
        }
    });

    test("loadAllGuildsForSelector retorna lista leve quando autenticado", async () => {
        let dbCalls = 0;
        const result = await loadAllGuildsForSelector({
            getSession: async () => ({ user: { id: "user-123" } }),
            findGuilds: async () => {
                dbCalls += 1;
                return sampleSelectorGuilds;
            },
        });

        expect(dbCalls).toBe(1);
        expect(result).toEqual(sampleSelectorGuilds);
    });

    test("guild-actions.ts exige auth() antes de consultar prisma.guild.findMany e não expõe m.id", () => {
        const guildSrc = fs.readFileSync(
            path.join(process.cwd(), "src/app/lib/guild-actions.ts"),
            "utf-8"
        );

        const radarStart = guildSrc.indexOf("export async function getOtherGuildsRadar");
        const selectorStart = guildSrc.indexOf("export async function getAllGuildsForSelector");
        expect(radarStart).toBeGreaterThan(-1);
        expect(selectorStart).toBeGreaterThan(radarStart);

        const radarBlock = guildSrc.slice(radarStart, selectorStart);
        const selectorBlock = guildSrc.slice(selectorStart);

        const radarAuthIdx = radarBlock.indexOf("await auth()");
        const radarGuardIdx = radarBlock.indexOf("if (!session?.user?.id)");
        const radarQueryIdx = radarBlock.indexOf("prisma.guild.findMany");
        expect(radarAuthIdx).toBeGreaterThan(-1);
        expect(radarGuardIdx).toBeGreaterThan(radarAuthIdx);
        expect(radarQueryIdx).toBeGreaterThan(radarGuardIdx);
        expect(radarBlock).toMatch(/members:\s*\{[\s\S]*?select:\s*\{/);
        expect(radarBlock).not.toContain("m.id");

        const selectorAuthIdx = selectorBlock.indexOf("await auth()");
        const selectorGuardIdx = selectorBlock.indexOf("if (!session?.user?.id)");
        const selectorQueryIdx = selectorBlock.indexOf("prisma.guild.findMany");
        expect(selectorAuthIdx).toBeGreaterThan(-1);
        expect(selectorGuardIdx).toBeGreaterThan(selectorAuthIdx);
        expect(selectorQueryIdx).toBeGreaterThan(selectorGuardIdx);
    });
});
