import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { resolveGuildCosmetic } from "../src/lib/constants/guild-rewards";
import { resolveUnlockedGuildCosmetic } from "../src/lib/guild-gamification-utils";
import { findGuildRewardByIdentifier } from "../src/lib/guild-gamification-auth";

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
}

test.describe("M2 · B1 — Fonte única de cosméticos, brasão 3D em /invite/[code] e limpeza de código morto", () => {
  test("resolveGuildCosmetic resolve todas as categorias por name (case-insensitive), id e assetUrl", () => {
    expect(resolveGuildCosmetic("BANNER", "bastião de night city")?.id).toBe("guild-banner-3");
    expect(resolveGuildCosmetic("BANNER", "guild-banner-3")?.id).toBe("guild-banner-3");
    expect(resolveGuildCosmetic("BANNER", "/assets/guild/banners/night-city.jpg")?.id).toBe(
      "guild-banner-3"
    );

    expect(resolveGuildCosmetic("EMBLEM", "  ESCUDO DO CAVALEIRO DE ASTORA  ")?.id).toBe(
      "guild-emblem-1"
    );
    expect(resolveGuildCosmetic("EMBLEM", "guild-emblem-5")?.id).toBe("guild-emblem-5");
    expect(resolveGuildCosmetic("EMBLEM", "/assets/guild/emblems/hadouken-swords.png")?.id).toBe(
      "guild-emblem-5"
    );

    expect(resolveGuildCosmetic("TITLE", "agentes da foxhound")?.id).toBe("guild-title-4");
    expect(resolveGuildCosmetic("TITLE", "guild-title-4")?.id).toBe("guild-title-4");

    expect(resolveGuildCosmetic("MASCOT", "808")?.id).toBe("guild-mascot-2");
    expect(resolveGuildCosmetic("MASCOT", "guild-mascot-6")?.id).toBe("guild-mascot-6");
    expect(resolveGuildCosmetic("MASCOT", "/assets/guild/mascots/makar-korok.png")?.id).toBe(
      "guild-mascot-6"
    );
  });

  test("resolveGuildCosmetic rejeita substring frouxa, vazio, tipo divergente e bloqueia acima do nível", () => {
    expect(resolveGuildCosmetic("MASCOT", "korok")).toBeNull();
    expect(resolveGuildCosmetic("BANNER", "Night")).toBeNull();
    expect(resolveGuildCosmetic("EMBLEM", "   ")).toBeNull();
    expect(resolveGuildCosmetic("EMBLEM", null)).toBeNull();
    expect(resolveGuildCosmetic("EMBLEM", undefined)).toBeNull();
    expect(resolveGuildCosmetic("BANNER", "808")).toBeNull();

    // Gate de nível + blindagem contra NaN / < 1
    expect(resolveGuildCosmetic("MASCOT", "808", { guildLevel: 1 })).toBeNull();
    expect(resolveGuildCosmetic("MASCOT", "808", { guildLevel: 0 })).toBeNull();
    expect(resolveGuildCosmetic("MASCOT", "808", { guildLevel: Number.NaN })).toBeNull();
    expect(resolveGuildCosmetic("MASCOT", "808", { guildLevel: 2 })?.id).toBe("guild-mascot-2");

    // Fallback respeitando nível
    expect(
      resolveGuildCosmetic("MASCOT", null, { guildLevel: 1, fallbackToUnlocked: true })
    ).toBeNull();
    expect(
      resolveGuildCosmetic("MASCOT", null, { guildLevel: 2, fallbackToUnlocked: true })?.id
    ).toBe("guild-mascot-2");
    expect(
      resolveGuildCosmetic("BANNER", null, { guildLevel: 2, fallbackToUnlocked: true })
    ).toBeNull();
    expect(
      resolveGuildCosmetic("BANNER", null, { guildLevel: 3, fallbackToUnlocked: true })?.id
    ).toBe("guild-banner-3");
    expect(
      resolveGuildCosmetic("EMBLEM", null, { guildLevel: 1, fallbackToUnlocked: true })?.id
    ).toBe("guild-emblem-1");
  });

  test("wrappers resolveUnlockedGuildCosmetic e findGuildRewardByIdentifier delegam consistentemente", () => {
    expect(resolveUnlockedGuildCosmetic("BANNER", "guild-banner-3", 2)).toBeNull();
    expect(resolveUnlockedGuildCosmetic("BANNER", "guild-banner-3", 3)?.id).toBe("guild-banner-3");
    expect(resolveUnlockedGuildCosmetic("MASCOT", null, 2, { fallbackToUnlocked: true })?.id).toBe(
      "guild-mascot-2"
    );

    expect(findGuildRewardByIdentifier("EMBLEM", "guild-emblem-1")?.name).toBe(
      "Escudo do Cavaleiro de Astora"
    );
    expect(findGuildRewardByIdentifier("EMBLEM", "inexistente")).toBeUndefined();
  });

  test("componentes mortos foram removidos e não há referências em src/", () => {
    expect(
      fs.existsSync(path.resolve(process.cwd(), "src/components/guild/GuildCustomizerModal.tsx"))
    ).toBe(false);
    expect(
      fs.existsSync(path.resolve(process.cwd(), "src/components/guild/GuildRewardsShowcase.tsx"))
    ).toBe(false);

    const filesToCheck: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) filesToCheck.push(full);
      }
    };
    walk(path.resolve(process.cwd(), "src"));

    const refs: string[] = [];
    for (const file of filesToCheck) {
      const content = fs.readFileSync(file, "utf8");
      if (/GuildCustomizerModal|GuildRewardsShowcase/.test(content)) {
        refs.push(path.relative(process.cwd(), file));
      }
    }
    expect(refs).toEqual([]);
  });

  test("props órfãs foram removidas de GuildHeader, GuildMascotCompanion e GuildRewardsCustomizationModule", () => {
    const headerSrc = readRepoFile("src/components/guild/GuildHeader.tsx");
    const mascotSrc = readRepoFile("src/components/guild/GuildMascotCompanion.tsx");
    const wardrobeSrc = readRepoFile("src/components/guild/GuildRewardsCustomizationModule.tsx");
    const guildPageSrc = readRepoFile("src/app/(main)/guild/page.tsx");
    const dashboardWidgetSrc = readRepoFile("src/components/dashboard/GuildDashboardWidget.tsx");

    expect(headerSrc).not.toContain("currentUserId");
    expect(mascotSrc).not.toContain("guildLevel");
    expect(wardrobeSrc).not.toContain("guildName");

    const guildHeaderUsage = guildPageSrc.match(/<GuildHeader[\s\S]*?\/>/)?.[0] ?? "";
    const guildMascotUsage = guildPageSrc.match(/<GuildMascotCompanion[\s\S]*?\/>/)?.[0] ?? "";
    const guildWardrobeUsage =
      guildPageSrc.match(/<GuildRewardsCustomizationModule[\s\S]*?\/>/)?.[0] ?? "";

    expect(guildHeaderUsage).not.toContain("currentUserId=");
    expect(guildWardrobeUsage).not.toContain("guildName=");
    expect(guildMascotUsage).not.toContain("guildLevel=");
    expect(dashboardWidgetSrc).not.toContain("guildLevel={guild.level}");
  });

  test("arquivos M2 usam resolveGuildCosmetic sem lookup duplicado e /invite/[code] renderiza brasão 3D", () => {
    const inviteSrc = readRepoFile("src/app/(main)/invite/[code]/page.tsx");
    const guildPageSrc = readRepoFile("src/app/(main)/guild/page.tsx");
    const headerSrc = readRepoFile("src/components/guild/GuildHeader.tsx");
    const switcherSrc = readRepoFile("src/components/guild/GuildSwitcher.tsx");
    const wardrobeSrc = readRepoFile("src/components/guild/GuildRewardsCustomizationModule.tsx");

    for (const src of [inviteSrc, guildPageSrc, headerSrc, switcherSrc, wardrobeSrc]) {
      expect(src).toContain("resolveGuildCosmetic");
      expect(src).not.toContain("GUILD_REWARDS_CATALOG.find(");
    }

    // Brasão 3D em /invite/[code]
    expect(inviteSrc).toContain("emblemItem?.assetUrl");
    expect(inviteSrc).toContain("src={emblemItem.assetUrl}");
    expect(inviteSrc).toContain("object-contain");
    expect(inviteSrc).toContain("titleItem?.cssClass");
  });
});
