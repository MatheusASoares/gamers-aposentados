import { NextResponse } from "next/server";
import { z } from "zod";
import { searchGamesIGDB } from "@/app/lib/igdb";
import { auth } from "@/auth";
import { igdbRateLimiter } from "@/lib/rate-limiter";

const IgdbSearchSchema = z.object({
    query: z
        .string({ message: "Query is required" })
        .trim()
        .min(2, "Query deve ter no mínimo 2 caracteres.")
        .max(100, "Query deve ter no máximo 100 caracteres."),
});

export async function POST(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const rl = igdbRateLimiter.check(`igdb:user:${session.user.id}`, 30, 60);
        if (!rl.success) {
            return NextResponse.json(
                { error: "Limite de buscas na IGDB excedido. Aguarde alguns segundos." },
                {
                    status: 429,
                    headers: { "Retry-After": String(rl.resetSeconds) },
                },
            );
        }

        const body = await request.json().catch(() => null);
        const parsed = IgdbSearchSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Query inválida." },
                { status: 400 },
            );
        }

        const data = await searchGamesIGDB(parsed.data.query);
        return NextResponse.json(data);
    } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        console.error("IGDB API Route Error:", errorMessage);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 },
        );
    }
}
