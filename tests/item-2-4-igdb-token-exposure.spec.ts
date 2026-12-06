import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

function collectSourceFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      files.push(fullPath);
    }
  }
  return files;
}

test.describe("Item 2.4 — Remoção da Exposição Pública do Token Twitch/IGDB", () => {
  const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

  test("nenhum módulo 'use server' exporta getTwitchToken ou sanitizeApicalypseQuery", () => {
    const srcFiles = collectSourceFiles(path.join(process.cwd(), "src"));

    for (const filePath of srcFiles) {
      const content = fs.readFileSync(filePath, "utf-8");
      const trimmed = content.trimStart();

      if (trimmed.startsWith('"use server"') || trimmed.startsWith("'use server'")) {
        expect(
          content,
          `Arquivo 'use server' ${path.relative(process.cwd(), filePath)} não deve exportar getTwitchToken`
        ).not.toMatch(/\bexport\s+(?:(?:const|let|var|async\s+function|function)\s+getTwitchToken\b|\{[^}]*\bgetTwitchToken\b)/);
        expect(
          content,
          `Arquivo 'use server' ${path.relative(process.cwd(), filePath)} não deve exportar sanitizeApicalypseQuery`
        ).not.toMatch(/\bexport\s+(?:(?:const|let|var|function)\s+sanitizeApicalypseQuery\b|\{[^}]*\bsanitizeApicalypseQuery\b)/);
      }

      if (trimmed.startsWith('"use client"') || trimmed.startsWith("'use client'")) {
        expect(content).not.toContain("igdb-client");
        expect(content).not.toContain("app/lib/igdb");
      }
    }

    const igdbSrc = readSrc("src/app/lib/igdb.ts");
    const igdbClientSrc = readSrc("src/lib/igdb-client.ts");
    const backfillSrc = readSrc("src/app/lib/backfill-art.ts");

    expect(igdbSrc).not.toContain('"use server"');
    expect(igdbSrc).not.toContain("export const getTwitchToken");
    expect(igdbSrc).not.toContain("export { sanitizeApicalypseQuery }");
    expect(igdbSrc).toContain('from "@/lib/igdb-client"');

    expect(igdbClientSrc).not.toContain('"use server"');
    expect(igdbClientSrc).toContain("export const getTwitchToken");
    expect(igdbClientSrc).toContain("export { sanitizeApicalypseQuery }");

    expect(backfillSrc).toContain('from "@/lib/igdb-client"');
    expect(backfillSrc).not.toContain('from "@/app/lib/igdb"');
  });
});
