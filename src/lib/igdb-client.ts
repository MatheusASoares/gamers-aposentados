import { unstable_cache } from "next/cache";
import { sanitizeApicalypseQuery } from "@/lib/igdb-utils";

async function fetchNewTwitchToken(): Promise<string> {
    const clientId = process.env.IGDB_CLIENT_ID;
    const clientSecret = process.env.IGDB_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
        throw new Error("IGDB credentials are missing in environment variables.");
    }

    try {
        const response = await fetch(
            `https://id.twitch.tv/oauth2/token?client_id=${clientId}&client_secret=${clientSecret}&grant_type=client_credentials`,
            { method: "POST", cache: "no-store" },
        );

        if (!response.ok) {
            throw new Error(`Failed to fetch Twitch token: ${response.statusText}`);
        }

        const data = await response.json();
        return data.access_token;
    } catch (error) {
        console.error("Error authenticating with Twitch:", error);
        throw error;
    }
}

export const getTwitchToken = unstable_cache(
    async () => {
        return fetchNewTwitchToken();
    },
    ["igdb-twitch-token"],
    {
        revalidate: 86400, // Revalidate every 24 hours (86400 seconds)
    },
);

export { sanitizeApicalypseQuery };
