export interface RateLimitResult {
    success: boolean;
    remaining: number;
    resetSeconds: number;
}

interface RateLimitRecord {
    timestamps: number[];
}

/**
 * Limitador de taxa em memória baseado no algoritmo de Sliding Window (Janela Deslizante).
 * Proteção contra ataques de força bruta (CWE-307) e DoS de CPU por Bcrypt.
 */
export class InMemoryRateLimiter {
    private records: Map<string, RateLimitRecord> = new Map();
    private lastPruneTime: number = Date.now();

    /**
     * Verifica e consome uma cota do rate limiter via janela deslizante.
     * @param key Identificador único (ex: `login:ip:127.0.0.1` ou `login:email:user@example.com`)
     * @param limit Limite máximo de requisições na janela
     * @param windowSeconds Tamanho da janela temporal em segundos
     */
    check(key: string, limit: number, windowSeconds: number): RateLimitResult {
        const now = Date.now();
        const windowMs = windowSeconds * 1000;
        const threshold = now - windowMs;

        // Prune periódico se o mapa crescer ou a cada 5 minutos
        if (now - this.lastPruneTime > 5 * 60 * 1000) {
            this.prune(now);
        }

        let record = this.records.get(key);
        if (!record) {
            record = { timestamps: [] };
            this.records.set(key, record);
        }

        // Remove timestamps anteriores à janela atual
        record.timestamps = record.timestamps.filter((ts) => ts > threshold);

        if (record.timestamps.length >= limit) {
            const oldestInWindow = record.timestamps[0];
            const resetMs = oldestInWindow + windowMs - now;
            const resetSeconds = Math.max(1, Math.ceil(resetMs / 1000));

            return {
                success: false,
                remaining: 0,
                resetSeconds,
            };
        }

        // Registra a tentativa atual
        record.timestamps.push(now);
        const remaining = limit - record.timestamps.length;
        const resetSeconds = windowSeconds;

        return {
            success: true,
            remaining,
            resetSeconds,
        };
    }

    /**
     * Remove registros completamente expirados para evitar vazamento de memória.
     */
    prune(now: number = Date.now()): void {
        this.lastPruneTime = now;
        const maxAge = 3600 * 1000; // 1 hora
        for (const [key, record] of this.records.entries()) {
            record.timestamps = record.timestamps.filter((ts) => ts > now - maxAge);
            if (record.timestamps.length === 0) {
                this.records.delete(key);
            }
        }
    }

    /**
     * Reseta um registro específico ou todo o mapa (útil em suítes de teste).
     */
    reset(key?: string): void {
        if (key) {
            this.records.delete(key);
        } else {
            this.records.clear();
        }
    }
}

/**
 * Instância singleton dedicada para autenticação e registro
 */
export const authRateLimiter = new InMemoryRateLimiter();

/**
 * Instância singleton dedicada para consultas de HLTB via IA
 */
export const aiHltbRateLimiter = new InMemoryRateLimiter();

/**
 * Instância singleton dedicada para buscas na API da IGDB
 */
export const igdbRateLimiter = new InMemoryRateLimiter();

/**
 * Instância singleton dedicada para uploads de imagem
 */
export const uploadRateLimiter = new InMemoryRateLimiter();

/**
 * Instância singleton dedicada para refresh forçado de ofertas em destaque
 */
export const dealsRefreshRateLimiter = new InMemoryRateLimiter();

/**
 * Instância singleton dedicada para tentativas de convite e lookup público de guildas
 */
export const guildInviteRateLimiter = new InMemoryRateLimiter();

const FALLBACK_CLIENT_IP = "unknown";
const CLIENT_IP_PATTERN = /^[0-9a-fA-F:.]{2,45}$/;

function normalizeIpCandidate(value?: string | null): string | null {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    return CLIENT_IP_PATTERN.test(trimmed) ? trimmed : null;
}

/**
 * Extrai o IP do cliente a partir de um objeto Headers de forma resiliente contra spoofing
 * e com fallback determinístico ("unknown") quando não há headers de proxy válidos.
 */
export function getClientIpFromHeaders(headerList?: Pick<Headers, "get"> | null): string {
    if (!headerList) {
        return FALLBACK_CLIENT_IP;
    }

    const vercelForwardedFor = headerList.get("x-vercel-forwarded-for");
    if (vercelForwardedFor) {
        const candidate = normalizeIpCandidate(vercelForwardedFor.split(",")[0]);
        if (candidate) return candidate;
    }

    const cfConnectingIp = normalizeIpCandidate(headerList.get("cf-connecting-ip"));
    if (cfConnectingIp) {
        return cfConnectingIp;
    }

    const realIp = normalizeIpCandidate(headerList.get("x-real-ip"));
    if (realIp) {
        return realIp;
    }

    const forwardedFor = headerList.get("x-forwarded-for");
    if (forwardedFor) {
        const parts = forwardedFor
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean);
        for (let i = parts.length - 1; i >= 0; i--) {
            const candidate = normalizeIpCandidate(parts[i]);
            if (candidate) return candidate;
        }
    }

    return FALLBACK_CLIENT_IP;
}

/**
 * Extrai o IP do cliente a partir dos cabeçalhos do Next.js (ou de um Headers informado).
 */
export async function getClientIp(headerList?: Pick<Headers, "get"> | null): Promise<string> {
    if (headerList) {
        return getClientIpFromHeaders(headerList);
    }

    try {
        const { headers } = await import("next/headers");
        const resolvedHeaders = await headers();
        return getClientIpFromHeaders(resolvedHeaders);
    } catch {
        return FALLBACK_CLIENT_IP;
    }
}
