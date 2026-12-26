"use client";

import { useState, useEffect, useRef } from "react";
import { Settings, Sparkles, Loader2, Link2, Dices, Layers, Trash2, Wand2, RotateCcw, ChevronDown } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { deleteGuild, updateGuildSettings, type ActiveGuildDetailsDTO } from "@/app/lib/guild-actions";
import {
    clampNominationForUi,
    deriveInviteCodeFromGuildName,
    DEFAULT_MAIN_QUEST_NOMINATIONS,
    DEFAULT_SIDE_QUEST_NOMINATIONS,
    GUILD_DESCRIPTION_MAX,
    GUILD_INVITE_CODE_MAX,
    GUILD_INVITE_CODE_MIN,
    GUILD_NAME_MAX,
    GUILD_NAME_MIN,
    GUILD_NOMINATIONS_MAX,
    GUILD_NOMINATIONS_MIN,
} from "@/lib/guild-validation";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface GuildSettingsModalProps {
    guild: ActiveGuildDetailsDTO;
    isOpen: boolean;
    onClose: () => void;
    onSaved?: (message: string) => void;
}

export function GuildSettingsModal({ guild, isOpen, onClose, onSaved }: GuildSettingsModalProps) {
    const router = useRouter();
    const [name, setName] = useState(guild.name);
    const [inviteCode, setInviteCode] = useState(guild.inviteCode);
    const [description, setDescription] = useState(guild.description || "");
    const [questMode, setQuestMode] = useState<"ONLY_MAIN" | "MAIN_AND_SIDE">(
        (guild.questMode as "ONLY_MAIN" | "MAIN_AND_SIDE") || "MAIN_AND_SIDE"
    );
    const [mainNominations, setMainNominations] = useState<number>(
        clampNominationForUi(guild.mainQuestNominations, DEFAULT_MAIN_QUEST_NOMINATIONS)
    );
    const [sideNominations, setSideNominations] = useState<number>(
        clampNominationForUi(guild.sideQuestNominations, DEFAULT_SIDE_QUEST_NOMINATIONS)
    );
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [invalidField, setInvalidField] = useState<"name" | "inviteCode" | null>(null);
    const [deleteConfirmName, setDeleteConfirmName] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const nameInputRef = useRef<HTMLInputElement>(null);
    const inviteCodeInputRef = useRef<HTMLInputElement>(null);
    const deleteInputRef = useRef<HTMLInputElement>(null);

    // Sync initial state when modal opens
    useEffect(() => {
        if (isOpen) {
            setName(guild.name);
            setInviteCode(guild.inviteCode);
            setDescription(guild.description || "");
            setQuestMode((guild.questMode as "ONLY_MAIN" | "MAIN_AND_SIDE") || "MAIN_AND_SIDE");
            setMainNominations(
                clampNominationForUi(guild.mainQuestNominations, DEFAULT_MAIN_QUEST_NOMINATIONS)
            );
            setSideNominations(
                clampNominationForUi(guild.sideQuestNominations, DEFAULT_SIDE_QUEST_NOMINATIONS)
            );
            setError(null);
            setInvalidField(null);
            setDeleteConfirmName("");
            setDeleteError(null);
        }
    }, [isOpen, guild]);

    const handleDeleteGuild = async () => {
        if (deleteConfirmName.trim() !== guild.name.trim()) {
            setDeleteError("Digite o nome exato da guilda para confirmar a exclusão.");
            deleteInputRef.current?.focus();
            return;
        }
        setDeleteError(null);
        setIsDeleting(true);
        try {
            const res = await deleteGuild(guild.id);
            if (!res.success) {
                setDeleteError(res.error || "Erro ao excluir guilda.");
                return;
            }
            onClose();
            router.push("/guild");
            router.refresh();
        } catch {
            setDeleteError("Falha na comunicação com o servidor.");
        } finally {
            setIsDeleting(false);
        }
    };

    const derivedInviteCode = deriveInviteCodeFromGuildName(name);
    const isInviteCodeChanged = inviteCode.trim() !== guild.inviteCode.trim();

    const handleNameChange = (newName: string) => {
        setName(newName);
    };

    const handleInviteCodeChange = (newCode: string) => {
        const clean = newCode
            .toUpperCase()
            .replace(/[^A-Z0-9-]/g, "")
            .slice(0, GUILD_INVITE_CODE_MAX);
        setInviteCode(clean);
    };

    const handleDeriveInviteCode = () => {
        if (derivedInviteCode) {
            setInviteCode(derivedInviteCode);
        }
    };

    const handleRestoreInviteCode = () => {
        setInviteCode(guild.inviteCode);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setInvalidField(null);

        const trimmedName = name.trim();
        if (trimmedName.length < GUILD_NAME_MIN || trimmedName.length > GUILD_NAME_MAX) {
            setError(`O nome da guilda deve ter entre ${GUILD_NAME_MIN} e ${GUILD_NAME_MAX} caracteres.`);
            setInvalidField("name");
            nameInputRef.current?.focus();
            return;
        }

        const trimmedInviteCode = inviteCode.trim();
        if (
            trimmedInviteCode.length < GUILD_INVITE_CODE_MIN ||
            trimmedInviteCode.length > GUILD_INVITE_CODE_MAX
        ) {
            setError(
                `O código de convite deve ter entre ${GUILD_INVITE_CODE_MIN} e ${GUILD_INVITE_CODE_MAX} caracteres.`
            );
            setInvalidField("inviteCode");
            inviteCodeInputRef.current?.focus();
            return;
        }

        setIsLoading(true);
        try {
            const res = await updateGuildSettings(guild.id, {
                name: trimmedName,
                inviteCode: trimmedInviteCode,
                description: description.trim(),
                questMode,
                mainQuestNominations: mainNominations,
                ...(questMode === "MAIN_AND_SIDE"
                    ? { sideQuestNominations: sideNominations }
                    : {}),
            });

            if (res.success) {
                onSaved?.("Configurações da guilda salvas com sucesso.");
                onClose();
                router.refresh();
            } else {
                setError(res.error || "Erro ao atualizar dados.");
            }
        } catch {
            setError("Ocorreu um erro ao atualizar a guilda.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-lg border border-theme bg-theme-card p-6 overscroll-contain backdrop-blur-2xl shadow-[0_0_40px_var(--theme-glow)] rounded-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2.5 text-lg font-black uppercase tracking-wider text-white">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/40 bg-primary/15 text-theme-primary">
                            <Settings aria-hidden="true" className="h-4 w-4" />
                        </div>
                        Configurações da Guilda
                    </DialogTitle>
                    <DialogDescription className="text-xs text-zinc-300 font-medium">
                        Altere as informações públicas, código de convite e regras de quests do esquadrão.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 mt-2">
                    {error && (
                        <div
                            id="guild-settings-form-error"
                            role="alert"
                            className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs font-bold text-red-400"
                        >
                            {error}
                        </div>
                    )}

                    {/* Guild Name */}
                    <div className="space-y-1.5">
                        <label
                            htmlFor="guild-settings-name"
                            className="text-xs font-black uppercase tracking-wider text-zinc-300"
                        >
                            Nome da Guilda *
                        </label>
                        <input
                            ref={nameInputRef}
                            id="guild-settings-name"
                            name="guildName"
                            type="text"
                            autoComplete="off"
                            aria-invalid={invalidField === "name"}
                            aria-describedby={invalidField === "name" && error ? "guild-settings-form-error" : undefined}
                            value={name}
                            onChange={(e) => handleNameChange(e.target.value)}
                            maxLength={GUILD_NAME_MAX}
                            disabled={isLoading}
                            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 px-3.5 py-2.5 text-sm font-bold text-white placeholder-zinc-500 focus:border-theme-primary focus:outline-none focus:ring-1 focus:ring-theme-primary transition-colors shadow-inner"
                            placeholder="Ex: Guilda dos Fundadores"
                            required
                        />
                    </div>

                    {/* Invite Code */}
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <label
                                htmlFor="guild-settings-invite-code"
                                className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5"
                            >
                                <Link2 aria-hidden="true" className="h-3.5 w-3.5 text-amber-400" />
                                Código de Convite *
                            </label>
                            <button
                                type="button"
                                onClick={handleDeriveInviteCode}
                                disabled={isLoading || !derivedInviteCode || derivedInviteCode === inviteCode}
                                className="inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <Wand2 aria-hidden="true" className="h-3.5 w-3.5" />
                                Derivar do nome
                            </button>
                        </div>
                        <input
                            ref={inviteCodeInputRef}
                            id="guild-settings-invite-code"
                            name="inviteCode"
                            type="text"
                            autoComplete="off"
                            spellCheck={false}
                            aria-invalid={invalidField === "inviteCode"}
                            aria-describedby={invalidField === "inviteCode" && error ? "guild-settings-form-error" : undefined}
                            value={inviteCode}
                            onChange={(e) => handleInviteCodeChange(e.target.value)}
                            maxLength={GUILD_INVITE_CODE_MAX}
                            disabled={isLoading}
                            className="w-full rounded-xl border border-amber-500/40 bg-amber-950/20 px-3.5 py-2.5 font-mono text-sm font-black uppercase tracking-wider text-amber-400 placeholder-zinc-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400 transition-colors shadow-inner"
                            placeholder="Ex: FUNDADORES"
                            required
                        />
                        <p className="text-xs text-zinc-400 font-mono pt-0.5">
                            Link de convite: <span className="text-zinc-200 font-bold">/invite/{inviteCode || "CODIGO"}</span>
                        </p>
                        {isInviteCodeChanged && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2">
                                <p className="text-xs font-medium text-amber-300">
                                    Alterar o código invalida links de convite compartilhados anteriormente.
                                </p>
                                <button
                                    type="button"
                                    onClick={handleRestoreInviteCode}
                                    disabled={isLoading}
                                    className="inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-lg border border-amber-500/40 bg-zinc-900/80 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors disabled:opacity-40"
                                >
                                    <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                                    Restaurar atual
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Description */}
                    <div className="space-y-1.5">
                        <label
                            htmlFor="guild-settings-description"
                            className="text-xs font-black uppercase tracking-wider text-zinc-300"
                        >
                            Lema / Descrição
                        </label>
                        <textarea
                            id="guild-settings-description"
                            name="description"
                            autoComplete="off"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={2}
                            maxLength={GUILD_DESCRIPTION_MAX}
                            disabled={isLoading}
                            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 px-3.5 py-2 text-xs text-zinc-200 placeholder-zinc-500 focus:border-theme-primary focus:outline-none focus:ring-1 focus:ring-theme-primary transition-colors resize-none"
                            placeholder="Lema ou descrição do esquadrão…"
                        />
                    </div>

                    {/* Seção de Regras de Jogo Customizáveis */}
                    <div className="rounded-2xl border border-theme/40 bg-zinc-900/60 p-4 space-y-3.5">
                        <div className="flex items-center gap-2 pb-1 border-b border-white/5">
                            <Dices aria-hidden="true" className="h-4 w-4 text-theme-primary" />
                            <span className="text-xs font-black uppercase tracking-wider text-white">
                                Regras de Quests & Sorteio
                            </span>
                        </div>

                        {/* Modo de Quests */}
                        <div className="space-y-1.5">
                            <span
                                id="guild-settings-quest-mode-label"
                                className="block text-xs font-bold uppercase tracking-wider text-zinc-400"
                            >
                                Modo de Jogo da Guilda
                            </span>
                            <div
                                role="group"
                                aria-labelledby="guild-settings-quest-mode-label"
                                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                            >
                                <button
                                    type="button"
                                    aria-pressed={questMode === "ONLY_MAIN"}
                                    onClick={() => setQuestMode("ONLY_MAIN")}
                                    className={cn(
                                        "no-theme flex min-h-11 flex-col items-start p-2.5 rounded-xl border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-[border-color,background-color,color]",
                                        questMode === "ONLY_MAIN"
                                            ? "border-primary bg-primary/15 shadow-[0_0_15px_var(--theme-glow)] text-white"
                                            : "border-zinc-800 bg-zinc-900/80 text-zinc-400 hover:text-zinc-200"
                                    )}
                                >
                                    <div className="flex items-center gap-1.5 font-bold text-xs">
                                        <Layers aria-hidden="true" className="h-3.5 w-3.5 text-amber-400" />
                                        1 Quest por Vez
                                    </div>
                                    <span className="text-xs text-zinc-400 mt-1">
                                        Foco total em 1 jogo (Apenas Main Quest)
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    aria-pressed={questMode === "MAIN_AND_SIDE"}
                                    onClick={() => setQuestMode("MAIN_AND_SIDE")}
                                    className={cn(
                                        "no-theme flex min-h-11 flex-col items-start p-2.5 rounded-xl border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-[border-color,background-color,color]",
                                        questMode === "MAIN_AND_SIDE"
                                            ? "border-primary bg-primary/15 shadow-[0_0_15px_var(--theme-glow)] text-white"
                                            : "border-zinc-800 bg-zinc-900/80 text-zinc-400 hover:text-zinc-200"
                                    )}
                                >
                                    <div className="flex items-center gap-1.5 font-bold text-xs">
                                        <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-theme-primary" />
                                        Main + Side Quest
                                    </div>
                                    <span className="text-xs text-zinc-400 mt-1">
                                        2 jogos em paralelo (Clássico)
                                    </span>
                                </button>
                            </div>
                        </div>

                        {/* Cotas de Indicações */}
                        <div className="space-y-2 pt-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label
                                    htmlFor="guild-settings-main-nominations"
                                    className="text-xs font-bold uppercase tracking-wider text-zinc-300"
                                >
                                    Indicações por Membro (Main Quest)
                                </label>
                                <span className="text-xs font-black text-amber-400 px-2 py-0.5 rounded-md bg-amber-400/10 border border-amber-400/20 tabular-nums">
                                    {mainNominations} jogos / membro
                                </span>
                            </div>
                            <input
                                id="guild-settings-main-nominations"
                                aria-label="Indicações por Membro (Main Quest)"
                                type="range"
                                min={GUILD_NOMINATIONS_MIN}
                                max={GUILD_NOMINATIONS_MAX}
                                step={1}
                                value={mainNominations}
                                onChange={(e) => setMainNominations(Number(e.target.value))}
                                className="w-full accent-amber-400 cursor-pointer"
                            />
                            <div className="flex justify-between text-xs text-zinc-400 font-bold px-0.5 tabular-nums">
                                <span>1<span className="hidden sm:inline"> jogo</span></span>
                                <span>2<span className="hidden sm:inline"> jogos</span></span>
                                <span>3<span className="hidden sm:inline"> jogos</span></span>
                                <span>4<span className="hidden sm:inline"> jogos</span></span>
                                <span>5<span className="hidden sm:inline"> jogos</span></span>
                                <span>6<span className="hidden sm:inline"> jogos</span></span>
                            </div>
                        </div>

                        {questMode === "MAIN_AND_SIDE" && (
                            <div className="space-y-2 pt-2 border-t border-white/5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label
                                        htmlFor="guild-settings-side-nominations"
                                        className="text-xs font-bold uppercase tracking-wider text-zinc-300"
                                    >
                                        Indicações por Membro (Side Quest)
                                    </label>
                                    <span className="text-xs font-black text-primary px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 tabular-nums">
                                        {sideNominations} jogos / membro
                                    </span>
                                </div>
                                <input
                                    id="guild-settings-side-nominations"
                                    aria-label="Indicações por Membro (Side Quest)"
                                    type="range"
                                    min={GUILD_NOMINATIONS_MIN}
                                    max={GUILD_NOMINATIONS_MAX}
                                    step={1}
                                    value={sideNominations}
                                    onChange={(e) => setSideNominations(Number(e.target.value))}
                                    className="w-full accent-[var(--theme-primary)] cursor-pointer"
                                />
                                <div className="flex justify-between text-xs text-zinc-400 font-bold px-0.5 tabular-nums">
                                    <span>1<span className="hidden sm:inline"> jogo</span></span>
                                    <span>2<span className="hidden sm:inline"> jogos</span></span>
                                    <span>3<span className="hidden sm:inline"> jogos</span></span>
                                    <span>4<span className="hidden sm:inline"> jogos</span></span>
                                    <span>5<span className="hidden sm:inline"> jogos</span></span>
                                    <span>6<span className="hidden sm:inline"> jogos</span></span>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="sticky bottom-0 z-10 -mx-6 -mb-2 flex items-center justify-end gap-2.5 border-t border-white/10 bg-theme-card/95 px-6 py-3 backdrop-blur-md sm:static sm:mx-0 sm:mb-0 sm:border-t sm:border-white/5 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-3 sm:backdrop-blur-none">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isLoading}
                            className="min-h-11 sm:min-h-10 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs font-bold text-zinc-400 hover:text-white transition-colors"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading || isDeleting}
                            className="no-theme flex min-h-11 sm:min-h-10 items-center gap-2 rounded-xl border border-primary bg-primary px-5 py-2.5 text-xs font-black uppercase tracking-wider text-primary-foreground shadow-[0_0_15px_var(--theme-glow)] hover:brightness-110 active:scale-95 transition-[filter,transform] disabled:opacity-50"
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                                    Salvando…
                                </>
                            ) : (
                                <>
                                    <Sparkles aria-hidden="true" className="h-4 w-4" />
                                    Salvar Alterações
                                </>
                            )}
                        </button>
                    </div>
                </form>

                {guild.isOwner && (
                    <details className="group mt-4 rounded-2xl border border-rose-500/40 bg-rose-950/20">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs font-black uppercase tracking-wider text-rose-300 transition-colors hover:bg-rose-950/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400">
                            <span className="flex items-center gap-2">
                                <Trash2 aria-hidden="true" className="h-4 w-4 shrink-0 text-rose-400" />
                                Zona de Perigo — Excluir Guilda
                            </span>
                            <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-rose-400 transition-transform group-open:rotate-180" />
                        </summary>

                        <div className="space-y-3 border-t border-rose-500/20 px-4 pb-4 pt-3">
                            {guild.isProtectedFounderGuild ? (
                                <p className="text-xs text-zinc-300 leading-relaxed">
                                    A Guilda dos Fundadores é protegida e não pode ser excluída.
                                </p>
                            ) : guild.memberCount > 1 ? (
                                <p className="text-xs text-zinc-300 leading-relaxed">
                                    Só é possível excluir a guilda quando você for o único membro. Remova os demais membros ou transfira a posse no Quartel de Membros antes.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    <p className="text-xs text-zinc-300 leading-relaxed">
                                        Esta ação é irreversível e apagará a guilda, histórico de potes e vínculos associados. Digite <strong className="text-white">{guild.name}</strong> para confirmar.
                                    </p>

                                    {deleteError && (
                                        <div
                                            role="alert"
                                            className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-bold text-rose-300"
                                        >
                                            {deleteError}
                                        </div>
                                    )}

                                    <div className="space-y-1.5">
                                        <label
                                            htmlFor="guild-delete-confirm-name"
                                            className="block text-xs font-bold uppercase tracking-wider text-rose-200"
                                        >
                                            Confirmar nome da guilda
                                        </label>
                                        <input
                                            ref={deleteInputRef}
                                            id="guild-delete-confirm-name"
                                            name="deleteConfirmName"
                                            type="text"
                                            autoComplete="off"
                                            spellCheck={false}
                                            value={deleteConfirmName}
                                            onChange={(e) => setDeleteConfirmName(e.target.value)}
                                            disabled={isDeleting || isLoading}
                                            placeholder={guild.name}
                                            className="w-full rounded-xl border border-rose-500/40 bg-zinc-950/90 px-3.5 py-2 text-sm font-bold text-white placeholder-zinc-500 focus:border-rose-400 focus:outline-none focus:ring-1 focus:ring-rose-400 transition-colors"
                                        />
                                    </div>

                                    <button
                                        type="button"
                                        disabled={
                                            isDeleting ||
                                            isLoading ||
                                            deleteConfirmName.trim() !== guild.name.trim()
                                        }
                                        onClick={handleDeleteGuild}
                                        className="flex min-h-11 sm:min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-rose-500/70 bg-rose-600/25 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-rose-200 hover:bg-rose-600 hover:text-white transition-[background-color,color,transform] active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                        {isDeleting ? (
                                            <>
                                                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                                                Excluindo Guilda…
                                            </>
                                        ) : (
                                            <>
                                                <Trash2 aria-hidden="true" className="h-4 w-4" />
                                                Excluir Guilda Permanentemente
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    </details>
                )}
            </DialogContent>
        </Dialog>
    );
}
