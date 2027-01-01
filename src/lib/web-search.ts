export interface WebSearchResult {
    title: string;
    url: string;
    content: string;
    publishedAt?: string;
}

export interface TavilySearchOptions {
    maxResults?: number;
    topic?: "general" | "news";
    searchDepth?: "basic" | "advanced";
    includeDomains?: string[];
    timeoutMs?: number;
}

export interface SteamNewsOptions {
    count?: number;
    maxLength?: number;
    timeoutMs?: number;
}

const DEFAULT_TAVILY_TIMEOUT_MS = 8_000;
const DEFAULT_STEAM_NEWS_TIMEOUT_MS = 8_000;
const TAVILY_COOLDOWN_MS = 15 * 60 * 1000;
const MAX_ITEM_CONTENT_CHARS = 1_600;

let tavilyCooldownUntil: number | null = null;

export function isTavilyConfigured(): boolean {
    return Boolean(process.env.TAVILY_API_KEY?.trim());
}

export function resetWebSearchStateForTests(): void {
    tavilyCooldownUntil = null;
}

export function normalizeHttpsUrl(raw: unknown): string | null {
    if (typeof raw !== "string") return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;

    let parsed: URL;
    try {
        parsed = new URL(trimmed);
    } catch {
        return null;
    }

    if (parsed.protocol === "http:") {
        parsed.protocol = "https:";
    }

    if (parsed.protocol !== "https:") {
        return null;
    }

    return parsed.toString();
}

export function stripMarkupToPlainText(raw: string): string {
    if (!raw) return "";

    return raw
        .replace(/\[img\][\s\S]*?\[\/img\]/gi, " ")
        .replace(/\[previewyoutube=[^\]]*\][\s\S]*?\[\/previewyoutube\]/gi, " ")
        .replace(/\[url=[^\]]*\]/gi, "")
        .replace(/\[\/?url\]/gi, "")
        .replace(/\[\/?(?:h[1-6]|b|i|u|s|strike|spoiler|list|olist|\*|code|quote|noparse|table|tr|th|td|hr|carousel|dynamiclink)[^\]]*\]/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&nbsp;/gi, " ")
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

interface TavilyApiResponse {
    results?: Array<{
        title?: unknown;
        url?: unknown;
        content?: unknown;
        published_date?: unknown;
    }>;
}

export async function searchWebTavily(
    query: string,
    options: TavilySearchOptions = {},
    fetchImpl: typeof fetch = fetch
): Promise<WebSearchResult[]> {
    const apiKey = process.env.TAVILY_API_KEY?.trim();
    if (!apiKey) return [];

    if (tavilyCooldownUntil !== null && Date.now() < tavilyCooldownUntil) {
        console.warn("[WebSearch] Tavily em cooldown por limite de cota. Usando fallback.");
        return [];
    }

    const trimmedQuery = query.trim();
    if (!trimmedQuery) return [];

    const maxResults = Math.min(Math.max(options.maxResults ?? 5, 1), 10);
    const timeoutMs = options.timeoutMs ?? DEFAULT_TAVILY_TIMEOUT_MS;
    const payload: Record<string, unknown> = {
        query: trimmedQuery,
        max_results: maxResults,
        topic: options.topic ?? "general",
        search_depth: options.searchDepth ?? "basic",
        include_answer: false,
    };

    if (options.includeDomains && options.includeDomains.length > 0) {
        payload.include_domains = options.includeDomains;
    }

    try {
        const response = await fetchImpl("https://api.tavily.com/search", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(timeoutMs),
        });

        if (response.status === 429 || response.status === 432) {
            tavilyCooldownUntil = Date.now() + TAVILY_COOLDOWN_MS;
            console.warn(
                `[WebSearch] Tavily atingiu limite (HTTP ${response.status}). Cooldown ativado por 15 min.`
            );
            return [];
        }

        if (!response.ok) {
            console.warn(`[WebSearch] Tavily falhou com HTTP ${response.status}.`);
            return [];
        }

        const data = (await response.json()) as TavilyApiResponse;
        const items = Array.isArray(data?.results) ? data.results : [];
        const results: WebSearchResult[] = [];

        for (const item of items) {
            const url = normalizeHttpsUrl(item?.url);
            if (!url) continue;

            const title =
                typeof item?.title === "string" ? stripMarkupToPlainText(item.title).slice(0, 200) : "";
            const content =
                typeof item?.content === "string"
                    ? stripMarkupToPlainText(item.content).slice(0, MAX_ITEM_CONTENT_CHARS)
                    : "";
            if (!title && !content) continue;

            const publishedAt =
                typeof item?.published_date === "string" && item.published_date.trim()
                    ? item.published_date.trim().slice(0, 32)
                    : undefined;

            results.push({ title: title || url, url, content, publishedAt });
        }

        return results;
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn(`[WebSearch] Erro ao consultar Tavily: ${message}`);
        return [];
    }
}

interface SteamNewsApiResponse {
    appnews?: {
        newsitems?: Array<{
            title?: unknown;
            url?: unknown;
            contents?: unknown;
            date?: unknown;
        }>;
    };
}

function mapSteamNewsItems(data: SteamNewsApiResponse): WebSearchResult[] {
    const items = Array.isArray(data?.appnews?.newsitems) ? data.appnews.newsitems : [];
    const results: WebSearchResult[] = [];

    for (const item of items) {
        const url = normalizeHttpsUrl(item?.url);
        if (!url) continue;

        const title =
            typeof item?.title === "string" ? stripMarkupToPlainText(item.title).slice(0, 200) : "";
        const content =
            typeof item?.contents === "string"
                ? stripMarkupToPlainText(item.contents).slice(0, MAX_ITEM_CONTENT_CHARS)
                : "";
        if (!title && !content) continue;

        let publishedAt: string | undefined;
        if (typeof item?.date === "number" && Number.isFinite(item.date) && item.date > 0) {
            publishedAt = new Date(item.date * 1000).toISOString().slice(0, 10);
        }

        results.push({ title: title || url, url, content, publishedAt });
    }

    return results;
}

export async function fetchSteamAppNews(
    appId: number,
    options: SteamNewsOptions = {},
    fetchImpl: typeof fetch = fetch
): Promise<WebSearchResult[]> {
    if (!Number.isInteger(appId) || appId <= 0) return [];

    const count = Math.min(Math.max(options.count ?? 8, 1), 20);
    const maxLength = Math.min(Math.max(options.maxLength ?? 1800, 200), 5000);
    const timeoutMs = options.timeoutMs ?? DEFAULT_STEAM_NEWS_TIMEOUT_MS;

    const baseParams = `appid=${appId}&count=${count}&maxlength=${maxLength}&format=json`;
    const urls = [
        `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?${baseParams}&feeds=steam_community_announcements`,
        `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?${baseParams}`,
    ];

    for (const endpoint of urls) {
        try {
            const response = await fetchImpl(endpoint, {
                method: "GET",
                headers: { Accept: "application/json" },
                signal: AbortSignal.timeout(timeoutMs),
            });

            if (!response.ok) {
                console.warn(
                    `[WebSearch] Steam News API falhou para appId=${appId} (HTTP ${response.status}).`
                );
                continue;
            }

            const data = (await response.json()) as SteamNewsApiResponse;
            const parsed = mapSteamNewsItems(data);
            if (parsed.length > 0) {
                return parsed;
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.warn(`[WebSearch] Erro ao consultar Steam News appId=${appId}: ${message}`);
        }
    }

    return [];
}

export function formatWebSearchContext(results: WebSearchResult[], maxChars: number): string {
    if (!results.length || maxChars <= 0) return "";

    const formatted = results
        .map((item, idx) => {
            const datePart = item.publishedAt ? ` (${item.publishedAt})` : "";
            const header = `[${idx + 1}] ${item.title}${datePart} — ${item.url}`;
            const body = item.content.replace(/<\//g, "< /").trim();
            return body ? `${header}\n${body}` : header;
        })
        .join("\n\n")
        .replace(/<\//g, "< /")
        .trim();

    if (formatted.length <= maxChars) {
        return formatted;
    }

    const suffix = "\n[...contexto truncado]";
    const sliceLimit = Math.max(0, maxChars - suffix.length);
    return `${formatted.slice(0, sliceLimit).trimEnd()}${suffix}`;
}
