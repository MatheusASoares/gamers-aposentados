import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
    INITIAL_REGISTER_STATE,
    REGISTER_SUCCESS_MESSAGE,
} from "../src/lib/auth-validation";

const ROOT_DIR = process.cwd();

function readSrc(relativePath: string): string {
    return fs.readFileSync(path.join(ROOT_DIR, relativePath), "utf8");
}

test.describe("Auth Modals UX & Flow (UX03)", () => {
    test("register() returns structured state without abrupt redirect('/login')", () => {
        expect(INITIAL_REGISTER_STATE).toEqual({ status: "idle" });
        expect(REGISTER_SUCCESS_MESSAGE).toBe(
            "Conta criada com sucesso! Entre com seu e-mail e senha.",
        );

        const actionsSrc = readSrc("src/app/lib/actions.ts");
        const registerStart = actionsSrc.indexOf("export async function register(");
        const registerEnd = actionsSrc.indexOf("export async function authenticate(");
        expect(registerStart).toBeGreaterThan(-1);
        expect(registerEnd).toBeGreaterThan(registerStart);

        const registerBlock = actionsSrc.slice(registerStart, registerEnd);
        expect(actionsSrc).not.toContain('import { redirect } from "next/navigation"');
        expect(registerBlock).not.toContain('redirect("/login")');
        expect(registerBlock).toContain("registerUserAccount(");

        const registerHelperSrc = readSrc("src/lib/register-user.ts");
        expect(registerHelperSrc).not.toContain('redirect("/login")');
        expect(registerHelperSrc).toContain('status: "error"');
        expect(registerHelperSrc).toContain('status: "success"');
        expect(registerHelperSrc).toContain("REGISTER_SUCCESS_MESSAGE");
    });

    test("LoginModal removes broken SVG data URI and dead link, expands errors, and resets on reopen", () => {
        const content = readSrc("src/components/auth/login-modal.tsx");

        expect(content).not.toContain("data:image/svg+xml;base64,...");
        expect(content).not.toContain('href="#"');
        expect(content).not.toContain("Esqueceu a senha?");
        expect(content).not.toMatch(/flex h-4 items-end/);
        expect(content).toContain("min-h-[1.25rem]");
        expect(content).toContain('role="alert"');
        expect(content).toContain('role="status"');
        expect(content).toContain("notice?: string | null;");
        expect(content).toMatch(/\{open && \(\s*<LoginModalForm/);
    });

    test("RegisterModal switches with success feedback, expands errors, and resets on reopen", () => {
        const content = readSrc("src/components/auth/register-modal.tsx");

        expect(content).toContain("INITIAL_REGISTER_STATE");
        expect(content).toContain("onRegistrationSuccess");
        expect(content).toContain("handledSuccessRef");
        expect(content).not.toMatch(/flex h-4 items-end/);
        expect(content).toContain("min-h-[1.25rem]");
        expect(content).toContain('role="alert"');
        expect(content).toContain('role="status"');
        expect(content).not.toContain('redirect("/login")');
        expect(content).toMatch(/\{open && \(\s*<RegisterModalForm/);
    });

    test("AuthButtons and BuildsLotteryClient pass notice and clear it on close", () => {
        const authButtons = readSrc("src/components/layout/auth-buttons.tsx");
        expect(authButtons).toContain("loginNotice");
        expect(authButtons).toContain("setLoginNotice(null)");
        expect(authButtons).toContain("notice={loginNotice}");
        expect(authButtons).toContain("onRegistrationSuccess={(message) => openLogin(message)}");

        const buildsLottery = readSrc("src/components/builds-lottery/BuildsLotteryClient.tsx");
        expect(buildsLottery).toContain("loginNotice");
        expect(buildsLottery).toContain("setLoginNotice(null)");
        expect(buildsLottery).toContain("notice={loginNotice}");
        expect(buildsLottery).toContain("onRegistrationSuccess={(message) => {");
    });

    test("LoginForm and RegisterForm expand multi-line errors and RegisterForm navigates on success", () => {
        const loginForm = readSrc("src/components/auth/login-form.tsx");
        expect(loginForm).not.toMatch(/flex h-8 items-end/);
        expect(loginForm).toContain("min-h-[1.25rem]");
        expect(loginForm).toContain('role="alert"');

        const registerForm = readSrc("src/components/auth/register-form.tsx");
        expect(registerForm).not.toMatch(/flex h-8 items-end/);
        expect(registerForm).toContain("min-h-[1.25rem]");
        expect(registerForm).toContain("INITIAL_REGISTER_STATE");
        expect(registerForm).toContain('router.push("/login")');
        expect(registerForm).toContain('role="alert"');
        expect(registerForm).toContain('role="status"');
    });
});
