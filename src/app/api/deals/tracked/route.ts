// src/app/api/deals/tracked/route.ts

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { z } from "zod";
import { DealsService } from "@/services/deals/dealsService";

const TrackedItemSchema = z.object({
    id: z.string().min(1).max(120),
    title: z.string().min(1).max(255),
    slug: z.string().max(255).optional().default(""),
    steamAppId: z.number().int().positive().nullable().optional().default(null),
    coverImage: z.string().max(1000).nullable().optional().default(null),
    addedAt: z.string().max(100).optional().default(""),
});

const TrackedDealsRequestSchema = z.object({
    items: z.array(TrackedItemSchema).max(100, "Máximo de 100 itens por requisição"),
});

export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json().catch(() => ({}));

        if (body?.items === undefined) {
            return NextResponse.json(
                { items: [], hasAllTimeLow: false, allTimeLowCount: 0 },
                { status: 200 },
            );
        }

        const parsed = TrackedDealsRequestSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Payload inválido" },
                { status: 400 },
            );
        }

        const data = await DealsService.getTrackedDealsStatus(parsed.data.items);

        return NextResponse.json(data, {
            headers: {
                "Cache-Control": "no-store, no-cache, must-revalidate",
            },
        });
    } catch (err) {
        console.error("[API /api/deals/tracked] Error:", err);
        return NextResponse.json(
            { error: "Failed to resolve tracked deals", details: String(err) },
            { status: 500 },
        );
    }
}
