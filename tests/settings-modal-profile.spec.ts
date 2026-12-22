import { test, expect } from "@playwright/test";
import {
    PROFILE_SAVE_NETWORK_ERROR_MESSAGE,
    PROFILE_SAVE_SUCCESS_MESSAGE,
    UPLOAD_GENERIC_ERROR_MESSAGE,
    UPLOAD_INVALID_RESPONSE_MESSAGE,
    UPLOAD_NETWORK_ERROR_MESSAGE,
    resolveProfileFormValues,
    submitProfileChanges,
} from "../src/lib/settings-profile-submit";

const UPLOADED_URL =
    "https://abc123.public.blob.vercel-storage.com/avatars/user_1-1700000000000-new.webp";

function createTestFile(): File {
    return new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "avatar.png", {
        type: "image/png",
    });
}

test.describe("SettingsModal: Profile Submit & Session Sync (UX02)", () => {
    test("resolveProfileFormValues prefers session.user over stale user prop", () => {
        expect(
            resolveProfileFormValues(
                { name: "Nome Atualizado", username: "handle_novo" },
                { name: "Nome Antigo", username: "handle_antigo" },
            ),
        ).toEqual({
            name: "Nome Atualizado",
            username: "handle_novo",
        });

        expect(
            resolveProfileFormValues(
                { name: "", username: null },
                { name: "Fallback Name", username: "fallback_user" },
            ),
        ).toEqual({
            name: "Fallback Name",
            username: "fallback_user",
        });

        expect(resolveProfileFormValues(null, undefined)).toEqual({
            name: "",
            username: "",
        });
    });

    test("avatar + profile success calls updateSession exactly once with name, username, and image", async () => {
        const sessionUpdates: Array<Record<string, unknown>> = [];
        let uploadCalls = 0;
        let saveImageCalls = 0;
        let saveProfileCalls = 0;

        const result = await submitProfileChanges(
            { name: "Matheus", username: "matheus_ga", pendingFile: createTestFile() },
            {
                uploadFile: async (formData) => {
                    uploadCalls += 1;
                    expect(formData.get("file")).toBeTruthy();
                    return {
                        ok: true,
                        json: async () => ({ url: UPLOADED_URL }),
                    };
                },
                saveProfileImage: async (url) => {
                    saveImageCalls += 1;
                    expect(url).toBe(UPLOADED_URL);
                    return { success: true };
                },
                saveProfile: async (input) => {
                    saveProfileCalls += 1;
                    expect(input).toEqual({ name: "Matheus", username: "matheus_ga" });
                    return { success: true };
                },
                updateSession: async (data) => {
                    sessionUpdates.push(data);
                },
            },
        );

        expect(result).toEqual({
            success: true,
            message: PROFILE_SAVE_SUCCESS_MESSAGE,
            avatarSaved: true,
            uploadedImageUrl: UPLOADED_URL,
        });
        expect(uploadCalls).toBe(1);
        expect(saveImageCalls).toBe(1);
        expect(saveProfileCalls).toBe(1);
        expect(sessionUpdates).toHaveLength(1);
        expect(sessionUpdates[0]).toEqual({
            name: "Matheus",
            username: "matheus_ga",
            image: UPLOADED_URL,
        });
    });

    test("profile-only success skips upload and calls updateSession exactly once", async () => {
        const sessionUpdates: Array<Record<string, unknown>> = [];
        let uploadCalled = false;
        let saveImageCalled = false;

        const result = await submitProfileChanges(
            { name: "Matheus", username: "matheus_ga", pendingFile: null },
            {
                uploadFile: async () => {
                    uploadCalled = true;
                    return { ok: true, json: async () => ({ url: UPLOADED_URL }) };
                },
                saveProfileImage: async () => {
                    saveImageCalled = true;
                    return { success: true };
                },
                saveProfile: async () => ({ success: true }),
                updateSession: async (data) => {
                    sessionUpdates.push(data);
                },
            },
        );

        expect(result).toEqual({
            success: true,
            message: PROFILE_SAVE_SUCCESS_MESSAGE,
            avatarSaved: false,
            uploadedImageUrl: null,
        });
        expect(uploadCalled).toBe(false);
        expect(saveImageCalled).toBe(false);
        expect(sessionUpdates).toHaveLength(1);
        expect(sessionUpdates[0]).toEqual({
            name: "Matheus",
            username: "matheus_ga",
        });
    });

    test("uploadFile network error returns friendly PT-BR message without calling downstream actions", async () => {
        let saveImageCalled = false;
        let saveProfileCalled = false;
        let sessionUpdated = false;

        const result = await submitProfileChanges(
            { name: "Matheus", username: "matheus_ga", pendingFile: createTestFile() },
            {
                uploadFile: async () => {
                    throw new TypeError("Failed to fetch");
                },
                saveProfileImage: async () => {
                    saveImageCalled = true;
                    return { success: true };
                },
                saveProfile: async () => {
                    saveProfileCalled = true;
                    return { success: true };
                },
                updateSession: async () => {
                    sessionUpdated = true;
                },
            },
        );

        expect(result).toEqual({
            success: false,
            message: UPLOAD_NETWORK_ERROR_MESSAGE,
            avatarSaved: false,
            uploadedImageUrl: null,
        });
        expect(saveImageCalled).toBe(false);
        expect(saveProfileCalled).toBe(false);
        expect(sessionUpdated).toBe(false);
    });

    test("non-JSON upload responses and missing url are handled safely", async () => {
        const html502Result = await submitProfileChanges(
            { name: "Matheus", username: "matheus_ga", pendingFile: createTestFile() },
            {
                uploadFile: async () => ({
                    ok: false,
                    json: async () => {
                        throw new SyntaxError("Unexpected token < in JSON");
                    },
                }),
                saveProfileImage: async () => ({ success: true }),
                saveProfile: async () => ({ success: true }),
                updateSession: async () => {},
            },
        );

        expect(html502Result).toEqual({
            success: false,
            message: UPLOAD_GENERIC_ERROR_MESSAGE,
            avatarSaved: false,
            uploadedImageUrl: null,
        });

        const malformed200Result = await submitProfileChanges(
            { name: "Matheus", username: "matheus_ga", pendingFile: createTestFile() },
            {
                uploadFile: async () => ({
                    ok: true,
                    json: async () => {
                        throw new SyntaxError("Unexpected end of JSON input");
                    },
                }),
                saveProfileImage: async () => ({ success: true }),
                saveProfile: async () => ({ success: true }),
                updateSession: async () => {},
            },
        );

        expect(malformed200Result).toEqual({
            success: false,
            message: UPLOAD_INVALID_RESPONSE_MESSAGE,
            avatarSaved: false,
            uploadedImageUrl: null,
        });

        const missingUrlResult = await submitProfileChanges(
            { name: "Matheus", username: "matheus_ga", pendingFile: createTestFile() },
            {
                uploadFile: async () => ({
                    ok: true,
                    json: async () => ({}),
                }),
                saveProfileImage: async () => ({ success: true }),
                saveProfile: async () => ({ success: true }),
                updateSession: async () => {},
            },
        );

        expect(missingUrlResult).toEqual({
            success: false,
            message: UPLOAD_INVALID_RESPONSE_MESSAGE,
            avatarSaved: false,
            uploadedImageUrl: null,
        });
    });

    test("HTTP error JSON from upload surfaces server error and aborts", async () => {
        let saveImageCalled = false;
        let saveProfileCalled = false;
        let sessionUpdated = false;

        const result = await submitProfileChanges(
            { name: "Matheus", username: "matheus_ga", pendingFile: createTestFile() },
            {
                uploadFile: async () => ({
                    ok: false,
                    json: async () => ({ error: "Arquivo inválido." }),
                }),
                saveProfileImage: async () => {
                    saveImageCalled = true;
                    return { success: true };
                },
                saveProfile: async () => {
                    saveProfileCalled = true;
                    return { success: true };
                },
                updateSession: async () => {
                    sessionUpdated = true;
                },
            },
        );

        expect(result).toEqual({
            success: false,
            message: "Arquivo inválido.",
            avatarSaved: false,
            uploadedImageUrl: null,
        });
        expect(saveImageCalled).toBe(false);
        expect(saveProfileCalled).toBe(false);
        expect(sessionUpdated).toBe(false);
    });

    test("partial failure syncs session exactly once with uploaded image", async () => {
        const errorUpdates: Array<Record<string, unknown>> = [];
        const errorResult = await submitProfileChanges(
            { name: "Matheus", username: "taken_handle", pendingFile: createTestFile() },
            {
                uploadFile: async () => ({
                    ok: true,
                    json: async () => ({ url: UPLOADED_URL }),
                }),
                saveProfileImage: async () => ({ success: true }),
                saveProfile: async () => ({
                    success: false,
                    error: "Username já está em uso.",
                }),
                updateSession: async (data) => {
                    errorUpdates.push(data);
                },
            },
        );

        expect(errorResult).toEqual({
            success: false,
            message: "Username já está em uso.",
            avatarSaved: true,
            uploadedImageUrl: UPLOADED_URL,
        });
        expect(errorUpdates).toHaveLength(1);
        expect(errorUpdates[0]).toEqual({ image: UPLOADED_URL });

        const throwUpdates: Array<Record<string, unknown>> = [];
        const throwResult = await submitProfileChanges(
            { name: "Matheus", username: "taken_handle", pendingFile: createTestFile() },
            {
                uploadFile: async () => ({
                    ok: true,
                    json: async () => ({ url: UPLOADED_URL }),
                }),
                saveProfileImage: async () => ({ success: true }),
                saveProfile: async () => {
                    throw new Error("Network failure");
                },
                updateSession: async (data) => {
                    throwUpdates.push(data);
                },
            },
        );

        expect(throwResult).toEqual({
            success: false,
            message: PROFILE_SAVE_NETWORK_ERROR_MESSAGE,
            avatarSaved: true,
            uploadedImageUrl: UPLOADED_URL,
        });
        expect(throwUpdates).toHaveLength(1);
        expect(throwUpdates[0]).toEqual({ image: UPLOADED_URL });
    });
});
