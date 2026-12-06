import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { isValidScreenshotUrl } from "../src/lib/file-validation";

test.describe("Item 2.6 — Allowlist de Cosméticos e URLs de Avatar", () => {
  const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

  test("verificação estrutural: equip* e updateProfileImage aplicam allowlist estrita (fail-closed)", () => {
    const gamifSrc = readSrc("src/app/lib/gamification-actions.ts");
    const guildGamifSrc = readSrc("src/app/lib/guild-gamification-actions.ts");
    const userSrc = readSrc("src/app/lib/user-actions.ts");

    expect(gamifSrc).toContain("if (!frameItem)");
    expect(gamifSrc).toContain("if (!bannerItem)");
    expect(gamifSrc).toContain("if (!themeItem)");
    expect(gamifSrc).not.toContain("if (frameItem && user");
    expect(gamifSrc).not.toContain("if (bannerItem && user");
    expect(gamifSrc).not.toContain("if (themeItem && user");

    expect(guildGamifSrc.match(/if \(!reward\)/g)?.length).toBe(4);
    expect(guildGamifSrc).not.toContain("if (reward && !isGuildRewardUnlocked");

    expect(userSrc).toContain("isValidScreenshotUrl(imageUrl)");
    expect(userSrc).not.toContain('imageUrl.startsWith("https://")');
  });

  test("isValidScreenshotUrl rejeita domínios externos arbitrários e aceita origens autorizadas", () => {
    expect(isValidScreenshotUrl("https://evil-tracker.com/pixel.png")).toBe(false);
    expect(isValidScreenshotUrl("http://evil.com/avatar.jpg")).toBe(false);
    expect(isValidScreenshotUrl("javascript:alert(1)")).toBe(false);
    expect(isValidScreenshotUrl("/uploads/../secret.png")).toBe(false);

    expect(
      isValidScreenshotUrl("https://abc.public.blob.vercel-storage.com/avatars/u.webp")
    ).toBe(true);
    expect(isValidScreenshotUrl("/uploads/avatars/u.png")).toBe(true);
    expect(
      isValidScreenshotUrl("https://images.igdb.com/igdb/image/upload/t_cover_big/abc.jpg")
    ).toBe(true);
  });
});
