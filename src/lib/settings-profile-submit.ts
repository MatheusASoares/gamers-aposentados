export const UPLOAD_NETWORK_ERROR_MESSAGE =
    "Erro de conexão ao enviar imagem. Verifique sua internet e tente novamente.";
export const UPLOAD_INVALID_RESPONSE_MESSAGE =
    "Resposta inválida do servidor ao enviar imagem.";
export const UPLOAD_GENERIC_ERROR_MESSAGE = "Falha ao enviar imagem.";
export const PROFILE_IMAGE_SAVE_ERROR_MESSAGE =
    "Falha ao salvar imagem de perfil.";
export const PROFILE_SAVE_ERROR_MESSAGE = "Erro ao salvar perfil.";
export const PROFILE_SAVE_NETWORK_ERROR_MESSAGE =
    "Erro de conexão ao salvar perfil. Tente novamente.";
export const PROFILE_SAVE_SUCCESS_MESSAGE = "Perfil atualizado com sucesso!";

export interface ProfileIdentityFields {
    name?: string | null;
    username?: string | null;
}

export interface ResolvedProfileFormValues {
    name: string;
    username: string;
}

export interface SubmitProfileChangesParams {
    name: string;
    username: string;
    pendingFile: File | null;
}

export interface UploadResponseLike {
    ok: boolean;
    json: () => Promise<unknown>;
}

export interface ActionResultLike {
    success: boolean;
    error?: string;
}

export interface SubmitProfileChangesDeps {
    uploadFile: (formData: FormData) => Promise<UploadResponseLike>;
    saveProfileImage: (url: string) => Promise<ActionResultLike>;
    saveProfile: (input: { name: string; username: string }) => Promise<ActionResultLike>;
    updateSession: (data: {
        name?: string;
        username?: string;
        image?: string;
    }) => Promise<unknown>;
}

export interface SubmitProfileChangesResult {
    success: boolean;
    message: string;
    avatarSaved: boolean;
    uploadedImageUrl: string | null;
}

export function resolveProfileFormValues(
    sessionUser?: ProfileIdentityFields | null,
    fallbackUser?: ProfileIdentityFields | null,
): ResolvedProfileFormValues {
    return {
        name: sessionUser?.name || fallbackUser?.name || "",
        username: sessionUser?.username || fallbackUser?.username || "",
    };
}

function asRecord(value: unknown): Record<string, unknown> | null {
    if (!value || typeof value !== "object") return null;
    return value as Record<string, unknown>;
}

async function safeUpdateSession(
    updateSession: SubmitProfileChangesDeps["updateSession"],
    data: { name?: string; username?: string; image?: string },
): Promise<void> {
    try {
        await updateSession(data);
    } catch {
        // Session sync failure is non-fatal after DB update succeeds.
    }
}

export async function submitProfileChanges(
    params: SubmitProfileChangesParams,
    deps: SubmitProfileChangesDeps,
): Promise<SubmitProfileChangesResult> {
    const { name, username, pendingFile } = params;
    let uploadedImageUrl: string | null = null;
    let avatarSaved = false;

    if (pendingFile) {
        const formData = new FormData();
        formData.append("file", pendingFile);

        let res: UploadResponseLike;
        try {
            res = await deps.uploadFile(formData);
        } catch {
            return {
                success: false,
                message: UPLOAD_NETWORK_ERROR_MESSAGE,
                avatarSaved: false,
                uploadedImageUrl: null,
            };
        }

        let payload: Record<string, unknown> | null = null;
        try {
            payload = asRecord(await res.json());
        } catch {
            payload = null;
        }

        if (!res.ok) {
            const errorMessage =
                typeof payload?.error === "string" && payload.error.trim()
                    ? payload.error
                    : UPLOAD_GENERIC_ERROR_MESSAGE;
            return {
                success: false,
                message: errorMessage,
                avatarSaved: false,
                uploadedImageUrl: null,
            };
        }

        const uploadedUrl =
            typeof payload?.url === "string" && payload.url.trim() ? payload.url : null;
        if (!uploadedUrl) {
            return {
                success: false,
                message: UPLOAD_INVALID_RESPONSE_MESSAGE,
                avatarSaved: false,
                uploadedImageUrl: null,
            };
        }

        let imageResult: ActionResultLike;
        try {
            imageResult = await deps.saveProfileImage(uploadedUrl);
        } catch {
            return {
                success: false,
                message: PROFILE_IMAGE_SAVE_ERROR_MESSAGE,
                avatarSaved: false,
                uploadedImageUrl: null,
            };
        }

        if (!imageResult?.success) {
            return {
                success: false,
                message: imageResult?.error || PROFILE_IMAGE_SAVE_ERROR_MESSAGE,
                avatarSaved: false,
                uploadedImageUrl: null,
            };
        }

        uploadedImageUrl = uploadedUrl;
        avatarSaved = true;
    }

    let profileResult: ActionResultLike;
    try {
        profileResult = await deps.saveProfile({ name, username });
    } catch {
        if (uploadedImageUrl) {
            await safeUpdateSession(deps.updateSession, { image: uploadedImageUrl });
        }
        return {
            success: false,
            message: PROFILE_SAVE_NETWORK_ERROR_MESSAGE,
            avatarSaved,
            uploadedImageUrl,
        };
    }

    if (profileResult?.success) {
        await safeUpdateSession(deps.updateSession, {
            name,
            username,
            ...(uploadedImageUrl ? { image: uploadedImageUrl } : {}),
        });
        return {
            success: true,
            message: PROFILE_SAVE_SUCCESS_MESSAGE,
            avatarSaved,
            uploadedImageUrl,
        };
    }

    if (uploadedImageUrl) {
        await safeUpdateSession(deps.updateSession, { image: uploadedImageUrl });
    }
    return {
        success: false,
        message: profileResult?.error || PROFILE_SAVE_ERROR_MESSAGE,
        avatarSaved,
        uploadedImageUrl,
    };
}
