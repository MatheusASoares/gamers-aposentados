import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

export function getGeminiClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not set in environment variables");
    }
    if (!cachedClient || cachedApiKey !== apiKey) {
        cachedClient = new GoogleGenAI({ apiKey });
        cachedApiKey = apiKey;
    }
    return cachedClient;
}

export function resetGeminiClientForTests(): void {
    cachedClient = null;
    cachedApiKey = null;
}
