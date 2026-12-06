import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { uploadRateLimiter } from "../src/lib/rate-limiter";

test.describe("Item 2.8 — Hardening de Infraestrutura e Defense-in-Depth", () => {
  const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

  test("next.config.ts define todos os Security Headers obrigatórios", () => {
    const configSrc = readSrc("next.config.ts");
    expect(configSrc).toContain("async headers()");
    for (const header of [
      "X-Frame-Options",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "Strict-Transport-Security",
      "Content-Security-Policy",
    ]) {
      expect(configSrc).toContain(header);
    }
    expect(configSrc).toContain("https://*.isthereanydeal.com");
    expect(configSrc).toContain("https://*.steamstatic.com");
  });

  test("rate-limiter, upload, user-actions e 9 APIs aplicam anti-spoofing, rate limit e ocultam details internos", () => {
    const rlSrc = readSrc("src/lib/rate-limiter.ts");
    expect(rlSrc).toContain("x-vercel-forwarded-for");
    expect(rlSrc).toContain("parts[parts.length - 1]");
    expect(rlSrc).toContain("export const uploadRateLimiter");

    const uploadSrc = readSrc("src/app/api/upload/route.ts");
    expect(uploadSrc).toContain("uploadRateLimiter.check");
    expect(uploadSrc).toContain("rawFile instanceof File");
    expect(uploadSrc).toContain('error: "Falha ao enviar arquivo."');
    expect(uploadSrc).not.toContain("error instanceof Error ? error.message");

    const userSrc = readSrc("src/app/lib/user-actions.ts");
    expect(userSrc).toContain("authRateLimiter.check(`change-pwd:user:${session.user.id}`");
    expect(userSrc).toContain("currentPassword: z.string().optional()");

    const errorRoutes = [
      "src/app/api/ai/hltb/route.ts",
      "src/app/api/deals/compare/route.ts",
      "src/app/api/deals/favorites/route.ts",
      "src/app/api/deals/featured/route.ts",
      "src/app/api/deals/owned/route.ts",
      "src/app/api/deals/reviews/route.ts",
      "src/app/api/deals/search/route.ts",
      "src/app/api/deals/tracked/route.ts",
      "src/app/api/igdb/route.ts",
    ];
    for (const route of errorRoutes) {
      const src = readSrc(route);
      expect(src, `${route} não deve vazar details: String(err)`).not.toContain("details: String(err)");
      expect(src, `${route} não deve vazar details: errorMessage`).not.toContain("details: errorMessage");
      expect(src, `${route} não deve vazar details: lastError`).not.toContain("details: lastError");
    }
  });

  test("uploadRateLimiter permite 10 uploads por minuto e bloqueia o 11º", () => {
    const key = `test-upload-${Date.now()}`;
    uploadRateLimiter.reset(key);

    for (let i = 0; i < 10; i++) {
      expect(uploadRateLimiter.check(key, 10, 60).success).toBe(true);
    }
    expect(uploadRateLimiter.check(key, 10, 60).success).toBe(false);
    uploadRateLimiter.reset(key);
  });
});
