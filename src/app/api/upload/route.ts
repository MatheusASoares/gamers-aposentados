import { put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { uploadRateLimiter } from "@/lib/rate-limiter";
import { handleUploadRequest } from "@/lib/upload-handler";

export async function POST(request: NextRequest) {
    const result = await handleUploadRequest(request, {
        getUserId: async () => {
            const session = await auth();
            return session?.user?.id;
        },
        limiter: uploadRateLimiter,
        putBlob: (filename, buffer, options) => put(filename, buffer, options),
    });

    return NextResponse.json(result.body, { status: result.status });
}
