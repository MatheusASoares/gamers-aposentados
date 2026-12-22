import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
    REGISTER_CONFLICT_ERROR_MESSAGE,
    USERNAME_TAKEN_ERROR_MESSAGE,
} from "../src/lib/auth-validation";
import { formatCredentialsRateLimitMessage } from "../src/lib/credentials-rate-limit";

const ROOT_DIR = process.cwd();
const AUTH_COMPONENTS_DIR = path.join(ROOT_DIR, "src", "components", "auth");

function readFile(relativePath: string): string {
    return fs.readFileSync(path.join(ROOT_DIR, relativePath), "utf8");
}

test.describe("Auth PT-BR Localization (UX05)", () => {
    test("auth UI components contain no leftover English user-facing strings", () => {
        const forbiddenStrings = [
            "Login to Adventure",
            "Enter your credentials",
            "Forgot Password?",
            "Hide password",
            "Show password",
            "Join the Guild",
            "Warrior Name",
            "Guild Email",
            "Secret Code",
            "Start My Adventure",
            "Or continue with",
            "Or join with",
            "Don&apos;t have an account?",
            "Already have an account?",
            "Signed in as",
            "Sign Out",
            "Sign Up",
            "Logging in...",
            "Creating account...",
            "Creating Account...",
        ];

        const files = fs
            .readdirSync(AUTH_COMPONENTS_DIR)
            .filter((file) => file.endsWith(".tsx") || file.endsWith(".ts"));

        expect(files.length).toBeGreaterThan(0);

        for (const file of files) {
            const content = fs.readFileSync(path.join(AUTH_COMPONENTS_DIR, file), "utf8");
            for (const text of forbiddenStrings) {
                expect(content, `${file} still contains "${text}"`).not.toContain(text);
            }
        }
    });

    test("M1 server actions, upload API, and helpers contain no leftover English error messages", () => {
        const forbiddenErrors = [
            "Invalid credentials.",
            "Something went wrong.",
            "Failed to register user.",
            "Too many registration attempts",
            "Too many login attempts",
            "Unable to complete registration",
            "Username is already taken",
            'error: "Failed to update profile"',
            "Invalid fields",
            "Unauthorized",
        ];

        const fullFiles = [
            "src/app/lib/actions.ts",
            "src/app/api/upload/route.ts",
            "src/lib/auth-validation.ts",
            "src/lib/credentials-rate-limit.ts",
            "src/lib/register-user.ts",
            "src/lib/upload-handler.ts",
        ];

        for (const relPath of fullFiles) {
            const content = readFile(relPath);
            for (const text of forbiddenErrors) {
                expect(content, `${relPath} still contains "${text}"`).not.toContain(text);
            }
        }

        // Check only M1 section of user-actions.ts (before M7 boundary setFavoriteGamesBase)
        const userActions = readFile("src/app/lib/user-actions.ts");
        const boundaryIndex = userActions.indexOf("async function setFavoriteGamesBase");
        expect(boundaryIndex).toBeGreaterThan(0);
        const m1Section = userActions.slice(0, boundaryIndex);

        for (const text of forbiddenErrors) {
            expect(m1Section, `user-actions.ts (M1) still contains "${text}"`).not.toContain(text);
        }
    });

    test("shared PT-BR message exports match expected natural Portuguese copy", () => {
        expect(REGISTER_CONFLICT_ERROR_MESSAGE).toBe(
            "Não foi possível concluir o cadastro com os dados informados.",
        );
        expect(USERNAME_TAKEN_ERROR_MESSAGE).toBe("Este nome de usuário já está em uso.");
        expect(formatCredentialsRateLimitMessage("ip", 60)).toBe(
            "Muitas tentativas de login. Tente novamente em 1 minuto.",
        );
        expect(formatCredentialsRateLimitMessage("ip", 121)).toBe(
            "Muitas tentativas de login. Tente novamente em 3 minutos.",
        );
        expect(formatCredentialsRateLimitMessage("email", 10)).toBe(
            "Muitas tentativas de login sem sucesso para esta conta. Tente novamente em 1 minuto.",
        );
        expect(formatCredentialsRateLimitMessage("email", 900)).toBe(
            "Muitas tentativas de login sem sucesso para esta conta. Tente novamente em 15 minutos.",
        );
    });
});
