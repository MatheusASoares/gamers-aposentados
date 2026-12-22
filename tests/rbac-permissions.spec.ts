import { test, expect } from "@playwright/test";
import { prisma } from "../src/lib/prisma";
import { isGuildMaster } from "../src/lib/permissions";
import { RANDOMIZER_PLAYER_EMAILS } from "../src/lib/randomizer-players";

test.describe("RBAC Permissions and Roles Suite", () => {
    test("Guild Masters require authoritative GUILD_MASTER role regardless of email", () => {
        for (const email of RANDOMIZER_PLAYER_EMAILS) {
            expect(isGuildMaster({ email, role: "GUILD_MASTER" })).toBe(true);
            expect(isGuildMaster({ email, role: "MEMBER" })).toBe(false);
            expect(isGuildMaster({ email })).toBe(false);
        }

        expect(isGuildMaster(null)).toBe(false);
        expect(isGuildMaster(undefined)).toBe(false);
    });

    test("New Member is recognized as MEMBER and NOT Guild Master", () => {
        const memberUser = {
            id: "user-member-123",
            email: "jogador_comunidade@gmail.com",
            role: "MEMBER" as const,
        };

        expect(isGuildMaster(memberUser)).toBe(false);
    });

    test("Database User role defaults to MEMBER for new registrations", async () => {
        const testEmail = `new_member_${Date.now()}@gamers.com`;
        const newUser = await prisma.user.create({
            data: {
                email: testEmail,
                username: `gamer_${Date.now()}`,
            },
        });

        expect(newUser.role).toBe("MEMBER");
        expect(newUser.notice_board_tokens).toBe(2);

        // Cleanup
        await prisma.user.delete({ where: { id: newUser.id } });
    });

    test("Security: @test.com email never grants Guild Master in any environment", () => {
        const originalEnv = process.env.NODE_ENV;
        const envs: Array<string | undefined> = [
            "production",
            "staging",
            "development",
            "test",
            undefined,
        ];

        try {
            for (const env of envs) {
                if (env === undefined) {
                    delete (process.env as { NODE_ENV?: string }).NODE_ENV;
                } else {
                    (process.env as { NODE_ENV?: string }).NODE_ENV = env;
                }

                const attackerUser = {
                    id: "attacker-id",
                    email: "attacker@test.com",
                    role: "MEMBER" as const,
                };

                expect(isGuildMaster(attackerUser)).toBe(false);
                expect(isGuildMaster({ email: "attacker@test.com" })).toBe(false);
            }

            (process.env as { NODE_ENV?: string }).NODE_ENV = "production";

            // Official emails only have access when role is explicitly GUILD_MASTER
            expect(
                isGuildMaster({ email: "matheus31also@gmail.com", role: "GUILD_MASTER" }),
            ).toBe(true);
            expect(
                isGuildMaster({ email: "lucasedu17gomes@gmail.com", role: "GUILD_MASTER" }),
            ).toBe(true);
            expect(isGuildMaster({ email: "matheus31also@gmail.com" })).toBe(false);
            expect(isGuildMaster({ email: "lucasedu17gomes@gmail.com", role: "MEMBER" })).toBe(
                false,
            );
        } finally {
            if (originalEnv === undefined) {
                delete (process.env as { NODE_ENV?: string }).NODE_ENV;
            } else {
                (process.env as { NODE_ENV?: string }).NODE_ENV = originalEnv;
            }
        }
    });
});
