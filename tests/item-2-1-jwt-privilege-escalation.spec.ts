import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { hydrateTokenFromDatabase, type SyncableJwtToken } from "../src/lib/jwt-session-sync";

test.describe("Item 2.1 — Bloqueio de Escalação de Privilégio no Callback JWT", () => {
  const readSrc = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf-8");

  test("verificação estrutural: auth.config.ts não confia no payload session e auth.ts re-hidrata do PostgreSQL", () => {
    const authConfigSrc = readSrc("src/auth.config.ts");
    const authSrc = readSrc("src/auth.ts");

    expect(authConfigSrc).not.toContain('trigger === "update"');
    expect(authConfigSrc).not.toContain("s?.role");
    expect(authConfigSrc).not.toContain("s?.notice_board_tokens");
    expect(authConfigSrc).not.toContain("s?.ai_cooldown_until");
    expect(authConfigSrc).not.toContain("session?.user");

    expect(authSrc).toContain("hydrateTokenFromDatabase");
    expect(authSrc).toContain('params.trigger === "update"');
    expect(authSrc).not.toContain("params.session.");
  });

  test("hydrateTokenFromDatabase sobrescreve claims adulteradas com a verdade do PostgreSQL e reflete edições legítimas", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const cooldownUntil = new Date(Date.now() + 86400000);
    const createdUser = await prisma.user.create({
      data: {
        email: `sec21_${suffix}@testdomain.com`,
        username: `victim_${suffix}`,
        name: "Membro Comum",
        role: "MEMBER",
        notice_board_tokens: 1,
        ai_cooldown_until: cooldownUntil,
        equipped_title: "Aposentado Novato",
      },
    });

    try {
      const forgedToken: SyncableJwtToken = {
        sub: createdUser.id,
        role: "GUILD_MASTER",
        notice_board_tokens: 999,
        ai_cooldown_until: null,
        equipped_title: "Mestre Lendário",
        username: "hacked_user",
        token_version: createdUser.token_version,
      };

      const hydrated = await hydrateTokenFromDatabase(forgedToken);
      expect(hydrated).not.toBeNull();
      if (!hydrated) throw new Error("Expected hydrated token");
      expect(hydrated.role).toBe("MEMBER");
      expect(hydrated.notice_board_tokens).toBe(1);
      expect(hydrated.ai_cooldown_until).toBe(cooldownUntil.toISOString());
      expect(hydrated.equipped_title).toBe("Aposentado Novato");
      expect(hydrated.username).toBe(`victim_${suffix}`);

      // Atualização legítima previamente persistida no PostgreSQL é refletida sem aceitar role do cliente
      await prisma.user.update({
        where: { id: createdUser.id },
        data: {
          equipped_title: "Caçador de Backlog",
          image: "/uploads/avatar.png",
        },
      });

      const refreshed = await hydrateTokenFromDatabase(hydrated);
      expect(refreshed).not.toBeNull();
      if (!refreshed) throw new Error("Expected refreshed token");
      expect(refreshed.equipped_title).toBe("Caçador de Backlog");
      expect(refreshed.image).toBe("/uploads/avatar.png");
      expect(refreshed.role).toBe("MEMBER");
    } finally {
      await prisma.user.deleteMany({ where: { id: createdUser.id } });
    }
  });
});
