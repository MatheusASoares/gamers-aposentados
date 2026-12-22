import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import {
    BCRYPT_COST,
    REGISTER_CONFLICT_ERROR_MESSAGE,
    REGISTER_SUCCESS_MESSAGE,
} from "../src/lib/auth-validation";
import { InMemoryRateLimiter } from "../src/lib/rate-limiter";
import { REGISTER_RATE_LIMIT, registerUserAccount } from "../src/lib/register-user";

test.describe("M3 — registerUserAccount() acoplado ao código real (puro)", () => {
    test("1. Cadastro válido normaliza campos, usa BCRYPT_COST, cria apenas o usuário (sem guild_members) e retorna sucesso", async () => {
        const limiter = new InMemoryRateLimiter();
        const createdUsers: Array<{ username: string; email: string; password: string }> = [];
        let hashedWith = "";

        const result = await registerUserAccount(
            {
                username: "  Novo_Pilot.01  ",
                email: "  NOVO_PILOT@Example.COM ",
                password: "validPassword123",
            },
            {
                getClientIp: async () => "203.0.113.10",
                limiter,
                findExistingUser: async ({ email, username }) => {
                    expect(email).toBe("novo_pilot@example.com");
                    expect(username).toBe("Novo_Pilot.01");
                    return null;
                },
                hashPassword: async (password) => {
                    hashedWith = `cost-${BCRYPT_COST}:${password}`;
                    return hashedWith;
                },
                createUser: async (data) => {
                    createdUsers.push(data);
                    return { id: "user-created-1" };
                },
            },
        );

        expect(result).toEqual({ status: "success", message: REGISTER_SUCCESS_MESSAGE });
        expect(createdUsers).toEqual([
            {
                username: "Novo_Pilot.01",
                email: "novo_pilot@example.com",
                password: `cost-${BCRYPT_COST}:validPassword123`,
            },
        ]);
    });

    test("2. Payload inválido falha via RegisterSchema antes de consultar ou criar no banco", async () => {
        const limiter = new InMemoryRateLimiter();
        let findCalls = 0;
        let createCalls = 0;

        const invalidUsername = await registerUserAccount(
            {
                username: "bad name",
                email: "valid@example.com",
                password: "validPassword123",
            },
            {
                getClientIp: async () => "203.0.113.11",
                limiter,
                findExistingUser: async () => {
                    findCalls++;
                    return null;
                },
                createUser: async () => {
                    createCalls++;
                },
            },
        );
        expect(invalidUsername.status).toBe("error");

        const multibytePassword = await registerUserAccount(
            {
                username: "valid_user",
                email: "valid@example.com",
                password: "🎮".repeat(19),
            },
            {
                getClientIp: async () => "203.0.113.11",
                limiter,
                findExistingUser: async () => {
                    findCalls++;
                    return null;
                },
                createUser: async () => {
                    createCalls++;
                },
            },
        );
        expect(multibytePassword.status).toBe("error");
        expect(findCalls).toBe(0);
        expect(createCalls).toBe(0);
    });

    test("3. Usuário existente executa verifyDummyPassword e retorna conflito genérico sem criar conta", async () => {
        const limiter = new InMemoryRateLimiter();
        let dummyChecks = 0;
        let createCalls = 0;

        const result = await registerUserAccount(
            {
                username: "Matheus",
                email: "matheus@example.com",
                password: "validPassword123",
            },
            {
                getClientIp: async () => "203.0.113.12",
                limiter,
                findExistingUser: async () => ({ id: "existing-1" }),
                verifyDummyPassword: async () => {
                    dummyChecks++;
                    return false;
                },
                createUser: async () => {
                    createCalls++;
                },
            },
        );

        expect(result).toEqual({ status: "error", message: REGISTER_CONFLICT_ERROR_MESSAGE });
        expect(dummyChecks).toBe(1);
        expect(createCalls).toBe(0);
    });

    test("4. Colisão P2002 em createUser retorna mensagem genérica de conflito", async () => {
        const limiter = new InMemoryRateLimiter();

        const result = await registerUserAccount(
            {
                username: "race_user",
                email: "race@example.com",
                password: "validPassword123",
            },
            {
                getClientIp: async () => "203.0.113.13",
                limiter,
                findExistingUser: async () => null,
                hashPassword: async () => "hashed-value",
                createUser: async () => {
                    throw { code: "P2002", meta: { target: ["username"] } };
                },
            },
        );

        expect(result).toEqual({ status: "error", message: REGISTER_CONFLICT_ERROR_MESSAGE });
    });

    test("5. Exceder limite de cadastros por IP bloqueia antes de acessar o banco", async () => {
        const limiter = new InMemoryRateLimiter();
        let findCalls = 0;

        for (let i = 0; i < REGISTER_RATE_LIMIT; i++) {
            await registerUserAccount(
                {
                    username: `rate_user_${i}`,
                    email: `rate${i}@example.com`,
                    password: "validPassword123",
                },
                {
                    getClientIp: async () => "203.0.113.14",
                    limiter,
                    findExistingUser: async () => {
                        findCalls++;
                        return null;
                    },
                    hashPassword: async () => "hashed-value",
                    createUser: async () => ({ id: `u-${i}` }),
                },
            );
        }

        const blocked = await registerUserAccount(
            {
                username: "rate_user_blocked",
                email: "blocked@example.com",
                password: "validPassword123",
            },
            {
                getClientIp: async () => "203.0.113.14",
                limiter,
                findExistingUser: async () => {
                    findCalls++;
                    return null;
                },
                hashPassword: async () => "hashed-value",
                createUser: async () => ({ id: "u-blocked" }),
            },
        );

        expect(blocked.status).toBe("error");
        expect(findCalls).toBe(REGISTER_RATE_LIMIT);
    });

    test("6. actions.ts delega register() para registerUserAccount com checagem case-insensitive e sem guildMember", () => {
        const actionsSrc = fs.readFileSync(
            path.join(process.cwd(), "src/app/lib/actions.ts"),
            "utf8",
        );
        const registerStart = actionsSrc.indexOf("export async function register(");
        const registerEnd = actionsSrc.indexOf("export async function authenticate(");
        expect(registerStart).toBeGreaterThan(-1);
        expect(registerEnd).toBeGreaterThan(registerStart);

        const registerBlock = actionsSrc.slice(registerStart, registerEnd);
        expect(registerBlock).toContain("registerUserAccount(");
        expect(registerBlock).toContain("authRateLimiter");
        expect(registerBlock).toContain("BCRYPT_COST");
        expect(registerBlock).toContain("DUMMY_BCRYPT_HASH");
        expect(registerBlock).toContain('{ email: { equals: email, mode: "insensitive" } }');
        expect(registerBlock).toContain('{ username: { equals: username, mode: "insensitive" } }');
        expect(registerBlock).not.toContain("guildMember");
    });
});

test.describe("Multi-Tenancy: Auth Registration & Guild Isolation (Audit Bug 1.1)", () => {
    const timestamp = Date.now();
    let founderGuildId: string;
    let initialFounderMemberCount: number;

    test.beforeAll(async () => {
        // Garantir que a guilda dos Fundadores existe
        let founderGuild = await prisma.guild.findFirst({
            where: { slug: { in: ["fundadores", "aposentados"] } },
            include: { members: true },
        });

        if (!founderGuild) {
            // Se for ambiente local vazio, cria guilda mock dos fundadores
            const owner = await prisma.user.create({
                data: {
                    name: `Founder Owner ${timestamp}`,
                    email: `founder-owner-${timestamp}@test.com`,
                    level: 10,
                },
            });
            founderGuild = await prisma.guild.create({
                data: {
                    name: "Aposentados",
                    slug: "aposentados",
                    invite_code: `FND${Math.floor(1000 + Math.random() * 9000)}`,
                    owner_id: owner.id,
                    members: {
                        create: {
                            user_id: owner.id,
                            role: "LEADER",
                            is_active: true,
                        },
                    },
                },
                include: { members: true },
            });
        }

        founderGuildId = founderGuild.id;
        initialFounderMemberCount = founderGuild.members.length;
    });

    test("1. Novo cadastro via registerUserAccount() NÃO é associado à guilda dos Fundadores e bloqueia duplicidade case-insensitive", async () => {
        const limiter = new InMemoryRateLimiter();
        const username = `newuser_${timestamp}`;
        const email = `newuser_${timestamp}@test.com`;
        const deps = {
            getClientIp: async () => "127.0.0.1",
            limiter,
            findExistingUser: ({ email: e, username: u }: { email: string; username: string }) =>
                prisma.user.findFirst({
                    where: {
                        OR: [
                            { email: { equals: e, mode: "insensitive" } },
                            { username: { equals: u, mode: "insensitive" } },
                        ],
                    },
                    select: { id: true },
                }),
            createUser: (data: { username: string; email: string; password: string }) =>
                prisma.user.create({ data }),
        };

        const res = await registerUserAccount(
            { username, email, password: "validPassword123" },
            deps,
        );
        expect(res).toEqual({ status: "success", message: REGISTER_SUCCESS_MESSAGE });

        const newUser = await prisma.user.findUnique({ where: { email } });
        expect(newUser).not.toBeNull();
        try {
            // Verificar que o novo usuário NÃO possui nenhum registro na tabela guild_members
            const memberships = await prisma.guildMember.findMany({
                where: { user_id: newUser!.id },
            });
            expect(memberships.length).toBe(0);

            // Colisão case-insensitive de username retorna conflito genérico
            const duplicate = await registerUserAccount(
                {
                    username: username.toUpperCase(),
                    email: `other_${timestamp}@test.com`,
                    password: "validPassword123",
                },
                deps,
            );
            expect(duplicate).toEqual({
                status: "error",
                message: REGISTER_CONFLICT_ERROR_MESSAGE,
            });
        } finally {
            await prisma.user.deleteMany({ where: { email } });
        }
    });

    test("2. Cadastros consecutivos via registerUserAccount() não alteram a contagem de membros da guilda dos Fundadores", async () => {
        const limiter = new InMemoryRateLimiter();
        const emailA = `pilotA_${timestamp}@test.com`;
        const emailB = `pilotB_${timestamp}@test.com`;
        const normalizedEmails = [emailA.toLowerCase(), emailB.toLowerCase()];
        const deps = {
            getClientIp: async () => "127.0.0.1",
            limiter,
            findExistingUser: ({ email: e, username: u }: { email: string; username: string }) =>
                prisma.user.findFirst({
                    where: {
                        OR: [
                            { email: { equals: e, mode: "insensitive" } },
                            { username: { equals: u, mode: "insensitive" } },
                        ],
                    },
                    select: { id: true },
                }),
            createUser: (data: { username: string; email: string; password: string }) =>
                prisma.user.create({ data }),
        };

        try {
            const resA = await registerUserAccount(
                { username: `pilotA_${timestamp}`, email: emailA, password: "validPassword123" },
                deps,
            );
            const resB = await registerUserAccount(
                { username: `pilotB_${timestamp}`, email: emailB, password: "validPassword123" },
                deps,
            );
            expect(resA.status).toBe("success");
            expect(resB.status).toBe("success");

            const users = await prisma.user.findMany({
                where: { email: { in: normalizedEmails } },
                select: { id: true },
            });
            const createdIds = users.map((u) => u.id);
            expect(createdIds.length).toBe(2);

            // Verificar membros da guilda dos Fundadores
            const currentFounderMembers = await prisma.guildMember.findMany({
                where: { guild_id: founderGuildId },
            });

            expect(currentFounderMembers.length).toBe(initialFounderMemberCount);
            expect(currentFounderMembers.some((m) => createdIds.includes(m.user_id))).toBe(false);
        } finally {
            await prisma.user.deleteMany({
                where: { email: { in: normalizedEmails } },
            });
        }
    });

    test("3. Usuário recém-registrado resolve guilda ativa como NULL (acionando Onboarding)", async () => {
        const standaloneUser = await prisma.user.create({
            data: {
                username: `standalone_${timestamp}`,
                email: `standalone_${timestamp}@test.com`,
            },
        });

        // Simulação da lógica de getActiveGuild:
        // 1. Sem cookie
        // 2. Fallback Fundadores: busca se o usuário é membro
        const isFounderMember = await prisma.guildMember.findFirst({
            where: {
                user_id: standaloneUser.id,
                guild: { slug: { in: ["fundadores", "aposentados"] } },
            },
        });
        expect(isFounderMember).toBeNull();

        // 3. Fallback Qualquer guilda
        const anyMembership = await prisma.guildMember.findFirst({
            where: { user_id: standaloneUser.id },
        });
        expect(anyMembership).toBeNull();

        // Limpeza
        await prisma.user.delete({ where: { id: standaloneUser.id } });
    });

    test("4. Novo usuário pode fundar sua própria guilda sem afetar nenhuma outra", async () => {
        const squadLeader = await prisma.user.create({
            data: {
                username: `leader_${timestamp}`,
                email: `leader_${timestamp}@test.com`,
            },
        });

        // Fundar guilda própria
        const newGuild = await prisma.guild.create({
            data: {
                name: `Esquadrão Alfa ${timestamp}`,
                slug: `esquadrao-alfa-${timestamp}`,
                invite_code: `ALF${Math.floor(1000 + Math.random() * 9000)}`,
                owner_id: squadLeader.id,
                members: {
                    create: {
                        user_id: squadLeader.id,
                        role: "LEADER",
                        is_active: true,
                    },
                },
            },
            include: { members: true },
        });

        expect(newGuild.members.length).toBe(1);
        expect(newGuild.members[0].user_id).toBe(squadLeader.id);
        expect(newGuild.members[0].role).toBe("LEADER");

        // Membros dos fundadores continuam intactos
        const founderMembers = await prisma.guildMember.findMany({
            where: { guild_id: founderGuildId },
        });
        expect(founderMembers.length).toBe(initialFounderMemberCount);
        expect(founderMembers.some((m) => m.user_id === squadLeader.id)).toBe(false);

        // Limpeza
        await prisma.guild.delete({ where: { id: newGuild.id } });
        await prisma.user.delete({ where: { id: squadLeader.id } });
    });
});

