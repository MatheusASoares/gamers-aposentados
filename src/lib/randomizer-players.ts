/**
 * Randomizer Players & Guild Configuration
 *
 * `getFounderGuildSlugs()` permanece ativo para compatibilidade com guildas legadas sem `guild_id`.
 * Os demais helpers de allowlist por e-mail estão marcados como `@deprecated` e mantidos apenas
 * para compatibilidade com módulos ainda não auditados:
 * - board/page.tsx, gamification-actions.ts, guild-actions.ts, notice-board-actions.ts,
 *   pools-api.ts, special-game-actions.ts, special-game-permissions.ts e specs legadas.
 * Novos fluxos devem validar associação e permissões exclusivamente via `GuildMember` (DB-first).
 */

const DEFAULT_RANDOMIZER_PLAYER_EMAILS = [
    "matheus31also@gmail.com",
    "lucasedu17gomes@gmail.com",
];

const DEFAULT_PLAYER_DISPLAY_NAMES: Record<string, string> = {
    "matheus31also@gmail.com": "Matheus",
    "lucasedu17gomes@gmail.com": "Lucas",
};

const DEFAULT_FOUNDER_GUILD_SLUGS = ["fundadores", "aposentados"];

/**
 * Retorna a lista de slugs de guildas fundadoras/padrão da plataforma.
 * Configurável via variável de ambiente FOUNDER_GUILD_SLUGS (separada por vírgula).
 */
export function getFounderGuildSlugs(): string[] {
    if (process.env.FOUNDER_GUILD_SLUGS) {
        return process.env.FOUNDER_GUILD_SLUGS.split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
    }
    return DEFAULT_FOUNDER_GUILD_SLUGS;
}

/**
 * @deprecated Prefira autorização DB-first via `GuildMember`.
 * Configurável via variável de ambiente RANDOMIZER_PLAYER_EMAILS (separada por vírgula).
 */
export function getRandomizerPlayerEmails(): string[] {
    if (process.env.RANDOMIZER_PLAYER_EMAILS) {
        return process.env.RANDOMIZER_PLAYER_EMAILS.split(",")
            .map((e) => e.trim().toLowerCase())
            .filter(Boolean);
    }
    return DEFAULT_RANDOMIZER_PLAYER_EMAILS;
}

/**
 * @deprecated Prefira `user.name` / `user.username` vindos do banco de dados.
 * Configurável opcionalmente via PLAYER_DISPLAY_NAMES_JSON (JSON string).
 */
export function getPlayerDisplayNames(): Record<string, string> {
    if (process.env.PLAYER_DISPLAY_NAMES_JSON) {
        try {
            return JSON.parse(process.env.PLAYER_DISPLAY_NAMES_JSON);
        } catch {
            // Em caso de JSON inválido, retorna os padrões
        }
    }
    return DEFAULT_PLAYER_DISPLAY_NAMES;
}

/** @deprecated Constante legada para compatibilidade retroativa. */
export const RANDOMIZER_PLAYER_EMAILS = DEFAULT_RANDOMIZER_PLAYER_EMAILS;
/** @deprecated Constante legada para compatibilidade retroativa. */
export const PLAYER_DISPLAY_NAMES = DEFAULT_PLAYER_DISPLAY_NAMES;

/** @deprecated Prefira validar participação ativa via `GuildMember`. */
export function isRandomizerPlayer(email: string | null | undefined): boolean {
    if (!email) return false;
    const lower = email.toLowerCase();
    const allowed = getRandomizerPlayerEmails();
    if (allowed.includes(lower)) return true;

    const isTestEnv = process.env.NODE_ENV !== "production";
    return isTestEnv && lower.endsWith("@test.com");
}

/** @deprecated Prefira exibir o nome real dos membros ativos da guilda via `GuildMember`. */
export function getOtherPlayerName(myEmail: string | null | undefined): string {
    if (!myEmail) return "Outro Jogador";
    const allowed = getRandomizerPlayerEmails();
    const names = getPlayerDisplayNames();
    const otherEmail = allowed.find(
        (e) => e.toLowerCase() !== myEmail.toLowerCase(),
    );
    return otherEmail ? names[otherEmail] || "Outro Jogador" : "Outro Jogador";
}
