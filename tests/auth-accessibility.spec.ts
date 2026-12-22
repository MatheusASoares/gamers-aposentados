import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const AUTH_COMPONENTS_DIR = path.join(process.cwd(), "src", "components", "auth");

function readAuthComponent(filename: string): string {
    return fs.readFileSync(path.join(AUTH_COMPONENTS_DIR, filename), "utf8");
}

test.describe("Auth Components Accessibility & Microtext (UX04)", () => {
    test("no auth component uses sub-12px microtext classes", () => {
        const files = fs
            .readdirSync(AUTH_COMPONENTS_DIR)
            .filter((file) => file.endsWith(".tsx") || file.endsWith(".ts"));

        expect(files.length).toBeGreaterThan(0);

        for (const file of files) {
            const content = readAuthComponent(file);
            expect(content, `${file} contains forbidden microtext`).not.toMatch(
                /text-\[(?:9|10|11)px\]/,
            );
        }
    });

    test("login-modal associates labels, autocomplete, button types, and password toggle aria", () => {
        const content = readAuthComponent("login-modal.tsx");

        expect(content).toContain('htmlFor="login-modal-email"');
        expect(content).toContain('id="login-modal-email"');
        expect(content).toContain('autoComplete="email"');

        expect(content).toContain('htmlFor="login-modal-password"');
        expect(content).toContain('id="login-modal-password"');
        expect(content).toContain('autoComplete="current-password"');

        expect(content).toMatch(
            /onClick=\{\(\) => setShowPassword\(!showPassword\)\}[\s\S]*?aria-label=\{/,
        );
        expect(content).toContain("aria-pressed={showPassword}");
        expect(content).toContain('type="submit"');

        expect(content).toMatch(
            /<Button\s+type="button"\s+variant="outline"[\s\S]*?onClick=\{\(\) => signIn\("google"\)\}/,
        );
        expect(content).toMatch(
            /<button\s+type="button"\s+onClick=\{onSwitchToRegister\}/,
        );
    });

    test("register-modal associates labels, autocomplete, and button types", () => {
        const content = readAuthComponent("register-modal.tsx");

        expect(content).toContain('htmlFor="register-modal-username"');
        expect(content).toContain('id="register-modal-username"');
        expect(content).toContain('autoComplete="username"');

        expect(content).toContain('htmlFor="register-modal-email"');
        expect(content).toContain('id="register-modal-email"');
        expect(content).toContain('autoComplete="email"');

        expect(content).toContain('htmlFor="register-modal-password"');
        expect(content).toContain('id="register-modal-password"');
        expect(content).toContain('autoComplete="new-password"');

        expect(content).toContain('type="submit"');
        expect(content).toMatch(
            /<Button\s+type="button"\s+variant="outline"[\s\S]*?onClick=\{\(\) => signIn\("google"\)\}/,
        );
        expect(content).toMatch(
            /<button\s+type="button"\s+onClick=\{onSwitchToLogin\}/,
        );
    });

    test("login-form and register-form use next/link, autocomplete, and pending submit copy", () => {
        const loginForm = readAuthComponent("login-form.tsx");
        expect(loginForm).toContain('import Link from "next/link";');
        expect(loginForm).toContain('<Link\n                            href="/register"');
        expect(loginForm).not.toMatch(/<a\s+href="\/register"/);
        expect(loginForm).toContain('autoComplete="email"');
        expect(loginForm).toContain('autoComplete="current-password"');
        expect(loginForm).toMatch(/disabled=\{isPending\}>\s*\{isPending \? .+? : .+?\}/);

        const registerForm = readAuthComponent("register-form.tsx");
        expect(registerForm).toContain('import Link from "next/link";');
        expect(registerForm).toContain('<Link\n                            href="/login"');
        expect(registerForm).not.toMatch(/<a\s+href="\/login"/);
        expect(registerForm).toContain('autoComplete="username"');
        expect(registerForm).toContain('autoComplete="email"');
        expect(registerForm).toContain('autoComplete="new-password"');
        expect(registerForm).toMatch(/disabled=\{isPending\}>\s*\{isPending \? .+? : .+?\}/);
    });

    test("settings-modal keeps autocomplete, keyboard preventDefault, aria-pressed, and live regions", () => {
        const content = readAuthComponent("settings-modal.tsx");

        expect(content).not.toContain("text-[11px]");
        expect(content).toContain('autoComplete="name"');
        expect(content).toContain('autoComplete="username"');
        expect(content).toContain('autoComplete="current-password"');
        expect(content).toContain('autoComplete="new-password"');
        expect(content).toContain("e.preventDefault();");
        expect(content).toContain("aria-pressed={showCurrentPassword}");
        expect(content).toContain("aria-pressed={showPassword}");
        expect(content).toContain('role={profileMessage.type === "error" ? "alert" : "status"}');
        expect(content).toContain('role={passwordMessage.type === "error" ? "alert" : "status"}');
        expect(content).toContain('aria-live="polite"');
    });
});

test.describe("SettingsModal Theme Tokens (B2)", () => {
    test("uses semantic multi-theme tokens instead of hardcoded #bd0df2/#d856ff", () => {
        const content = readAuthComponent("settings-modal.tsx");

        expect(content).not.toMatch(/#(?:bd0df2|d856ff)\b/i);
        expect(content).toContain("border-[rgba(var(--theme-primary-rgb),0.4)]");
        expect(content).toContain("bg-[rgba(var(--theme-primary-rgb),0.15)]");
        expect(content).toContain("text-theme-primary");
        expect(content).toContain("hover:brightness-125");
    });
});
