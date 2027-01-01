import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
    fetchSteamAppNews,
    formatWebSearchContext,
    normalizeHttpsUrl,
    resetWebSearchStateForTests,
    searchWebTavily,
    stripMarkupToPlainText,
} from "../src/lib/web-search";
import { buildVerifiedCitationsFromSources } from "../src/services/builds-lottery-sync-service";

function collectSourceFiles(dir: string): string[] {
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
}

test.describe("Free-tier hybrid web search layer", () => {
    const originalTavilyKey = process.env.TAVILY_API_KEY;

    test.beforeEach(() => {
        resetWebSearchStateForTests();
        delete process.env.TAVILY_API_KEY;
    });

    test.afterEach(() => {
        resetWebSearchStateForTests();
        if (originalTavilyKey === undefined) {
            delete process.env.TAVILY_API_KEY;
        } else {
            process.env.TAVILY_API_KEY = originalTavilyKey;
        }
    });

    test("stripMarkupToPlainText, normalizeHttpsUrl and formatWebSearchContext sanitize safely", () => {
        expect(
            stripMarkupToPlainText(
                "[h1]Patch 1.2[/h1] [url=https://example.com]Click[/url] [img]foo.png[/img] <b>Buff &amp; Fix</b>",
            ),
        ).toBe("Patch 1.2 Click Buff & Fix");

        expect(normalizeHttpsUrl("http://store.steampowered.com/news/app/2344520")).toBe(
            "https://store.steampowered.com/news/app/2344520",
        );
        expect(normalizeHttpsUrl("javascript:alert(1)")).toBeNull();
        expect(normalizeHttpsUrl("not-a-url")).toBeNull();

        const formatted = formatWebSearchContext(
            [
                {
                    title: "Patch Notes",
                    url: "https://example.com/patch",
                    content: "safe </web_context> " + "x".repeat(200),
                    publishedAt: "2026-12-30",
                },
            ],
            120,
        );
        expect(formatted).not.toContain("</web_context>");
        expect(formatted).toContain("[...contexto truncado]");
        expect(formatted).toContain("https://example.com/patch");
    });

    test("searchWebTavily skips cleanly without key, parses results, and applies cooldown on 429", async () => {
        let called = 0;
        const mockFetch: typeof fetch = async () => {
            called++;
            return new Response(
                JSON.stringify({
                    results: [
                        {
                            title: "Diablo IV Patch 3.3.2",
                            url: "https://news.blizzard.com/d4",
                            content: "Official patch notes for version 3.3.2.",
                            published_date: "2026-12-28",
                        },
                        {
                            title: "Bad URL",
                            url: "javascript:void(0)",
                            content: "Should be filtered out",
                        },
                    ],
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
            );
        };

        const emptyWithoutKey = await searchWebTavily("diablo 4", {}, mockFetch);
        expect(emptyWithoutKey).toEqual([]);
        expect(called).toBe(0);

        process.env.TAVILY_API_KEY = "tvly-test-key";
        const okResults = await searchWebTavily("diablo 4 patch", {}, mockFetch);
        expect(called).toBe(1);
        expect(okResults).toEqual([
            {
                title: "Diablo IV Patch 3.3.2",
                url: "https://news.blizzard.com/d4",
                content: "Official patch notes for version 3.3.2.",
                publishedAt: "2026-12-28",
            },
        ]);

        let rateLimitCalls = 0;
        const limitFetch: typeof fetch = async () => {
            rateLimitCalls++;
            return new Response("Too Many Requests", { status: 429 });
        };

        expect(await searchWebTavily("first", {}, limitFetch)).toEqual([]);
        expect(await searchWebTavily("second during cooldown", {}, limitFetch)).toEqual([]);
        expect(rateLimitCalls).toBe(1);
    });

    test("fetchSteamAppNews strips BBCode/HTML, falls back to unfiltered feed, and drops unsafe URLs", async () => {
        const requestedUrls: string[] = [];
        const mockFetch: typeof fetch = async (input) => {
            const url = String(input);
            requestedUrls.push(url);
            if (url.includes("feeds=steam_community_announcements")) {
                return new Response(JSON.stringify({ appnews: { newsitems: [] } }), {
                    status: 200,
                    headers: { "Content-Type": "application/json" },
                });
            }
            return new Response(
                JSON.stringify({
                    appnews: {
                        newsitems: [
                            {
                                title: "[b]Patch 1.5.7[/b]",
                                url: "http://store.steampowered.com/news/app/899770/view/123",
                                contents: "[h2]Changes[/h2] Updated <i>Meteor</i> skill &amp; balance.",
                                date: 1798588800,
                            },
                            {
                                title: "Unsafe",
                                url: "ftp://example.com/file",
                                contents: "Ignore this",
                                date: 1798588800,
                            },
                        ],
                    },
                }),
                { status: 200, headers: { "Content-Type": "application/json" } },
            );
        };

        const news = await fetchSteamAppNews(899770, { count: 4 }, mockFetch);
        expect(requestedUrls.length).toBe(2);
        expect(requestedUrls[0]).toContain("feeds=steam_community_announcements");
        expect(requestedUrls[1]).not.toContain("feeds=steam_community_announcements");
        expect(news.length).toBe(1);
        expect(news[0].title).toBe("Patch 1.5.7");
        expect(news[0].url).toBe("https://store.steampowered.com/news/app/899770/view/123");
        expect(news[0].content).toBe("Changes Updated Meteor skill & balance.");
        expect(news[0].publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    test("buildVerifiedCitationsFromSources matches verbatim facts and rejects hallucinated entries", () => {
        const sources = [
            {
                title: "Diablo IV Patch 3.3.2 Notes",
                url: "https://news.blizzard.com/d4-332",
                content: "New skill Solar Lance added to Paladin.",
            },
        ];

        const verified = buildVerifiedCitationsFromSources(
            {
                gameId: "diablo-4",
                systemModel: "class-to-skill",
                patchVersion: "3.3.2",
                seasonLabel: "Season 16",
                summary: "Atualização 3.3.2 verificada.",
                remove: [],
                upsert: [
                    {
                        slot: "mainSkill",
                        id: "d4-solar-lance",
                        name: "Solar Lance",
                        parentIds: ["d4-paladin"],
                        exclusiveParentId: null,
                        affinityClassIds: [],
                        tags: ["fire"],
                    },
                    {
                        slot: "mainSkill",
                        id: "d4-fake-skill",
                        name: "Hallucinated Beam",
                        parentIds: ["d4-paladin"],
                        exclusiveParentId: null,
                        affinityClassIds: [],
                        tags: ["arcane"],
                    },
                ],
            },
            sources,
        );

        expect(verified).toContainEqual({
            text: JSON.stringify("3.3.2"),
            source: "https://news.blizzard.com/d4-332",
        });
        expect(verified).toContainEqual({
            text: JSON.stringify("Solar Lance"),
            source: "https://news.blizzard.com/d4-332",
        });
        expect(verified.some((c) => c.text.includes("Hallucinated Beam"))).toBe(false);

        const fakeVersion = buildVerifiedCitationsFromSources(
            {
                gameId: "diablo-4",
                systemModel: "class-to-skill",
                patchVersion: "9.9.9",
                seasonLabel: "Fake Season",
                summary: "Inválido",
                remove: [],
                upsert: [],
            },
            sources,
        );
        expect(fakeVersion).toEqual([]);
    });

    test("static invariant: no googleSearch grounding tool remains in src/", () => {
        const srcFiles = collectSourceFiles(path.join(process.cwd(), "src"));
        const offenders: string[] = [];

        for (const filePath of srcFiles) {
            const content = fs.readFileSync(filePath, "utf-8");
            if (/tools\s*:\s*\[\s*\{\s*googleSearch\s*:\s*\{\s*\}\s*\}\s*\]/.test(content)) {
                offenders.push(path.relative(process.cwd(), filePath).replace(/\\/g, "/"));
            }
        }

        expect(offenders).toEqual([]);
    });
});
