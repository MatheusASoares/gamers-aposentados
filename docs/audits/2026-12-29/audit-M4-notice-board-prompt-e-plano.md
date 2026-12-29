# Plano Unificado de Correções — Módulo M4 (Notice Board — Mural de Contratos por IA)

> **Projeto:** Gamers Aposentados  
> **Módulo:** `M4 — Notice Board (Mural de Contratos por IA)`  
> **Data:** 29 de Dezembro de 2026  
> **Formato:** Padrão Unificado por Fase (`11 achados acionáveis + 2 homologações = 13 IDs / 6 fases / 6 prompts consolidados por fase` — nunca 1 prompt por ID)  
> **PDF Editorial:** [`audit-M4-notice-board-prompt-e-plano.pdf`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-29/audit-M4-notice-board-prompt-e-plano.pdf) _(17 páginas A4 clicáveis — 1 prompt consolidado por fase + página complementar de fichas por fase)_  
> **Escopo & Fronteiras:** Auditoria somente leitura restrita aos arquivos do módulo M4: rota `src/app/(main)/board/page.tsx`, actions/services/utils (`src/app/lib/notice-board-actions.ts`, `src/services/notice-board-service.ts`, `src/services/notice-board-progression.ts`, `src/lib/notice-board-utils.ts`), componente `src/components/contracts/NoticeBoardMuralClient.tsx`, modelos Prisma (`CampaignContract`, `CampaignContractProgress`, `ContractStatus` e campos `notice_board_tokens`, `last_token_reset`, `ai_cooldown_until` em `User`) e 3 specs M4 (`tests/notice-board-multiuser.spec.ts`, `tests/notice-board-mural-fixes.spec.ts`, `tests/notice-board-rate-limiting.spec.ts`). Fronteiras explícitas documentadas com **`M0`** (`gemini.ts`, `igdb.ts`, `<main>`), **`M1`** (`auth()`), **`M2`** (`getActiveGuild`, `Guild`, `GuildRole`, `guild-gamification-sync.ts`), **`M3`** (`quest-actions.ts:555` `ensureUserContractProgress`, `PUT /api/games`, `randomizer-players.ts`) e **`M5`/`M7`** (`GameProgress`, `xp-engine.ts`). Exceção oficial de marca **`#bd0df2`** (Cyberpunk Neon) preservada no tema `cyberpunk` (`[BY DESIGN]`) e **identidade bilíngue/títulos de menus e páginas preservados** (`BOARD`, `Notice Board`, `Main Quest`, `Side Quest`, etc. — **não** forçar tradução 100% PT-BR) (`[BY DESIGN]`).

---

## Evidências da Validação Dinâmica & Pré-Diagnóstico Frontend (`2026-12-29`)

### 1. TypeScript, ESLint & Suíte Playwright M4 (3 specs / 10 testes)

- **`npx tsc --noEmit`:** **PASSOU** (`0` erros).
- **ESLint focado nos 6 arquivos M4:** **PASSOU** (`0` erros, `0` warnings).
- **Suíte Playwright M4 contra `gamers_agent_db` (`localhost:5435`):** **`8 passaram`**, **`2 falharam`**:
    - `tests/notice-board-multiuser.spec.ts`: **3/3 passaram**.
    - `tests/notice-board-rate-limiting.spec.ts`: **2/2 passaram** _(ressalva crítica: cobertura ilusória — manipula Prisma diretamente, não invoca `generateNoticeBoardAction` nem `dropQuest`)_.
    - `tests/notice-board-mural-fixes.spec.ts`: **3/5 passaram** (testes unitários de `calculateCampaignProgressPercentage`), **2/5 falharam** (`:239, :277` esperando `getByLabel("Email")` / `"Password"` / `"Log in"` quebrados pela localização PT-BR introduzida em M1; além de depender de `@test.com` como bypass de fundador).

### 2. Pré-Diagnóstico Frontend (`impeccable` + `web-design-guidelines` + Playwright Headless)

- **Assessment A (`impeccable critique` isolado — subagent `b0c459b5-05f2-42c8-a09d-147af0e730c7`):** **Heurísticas de Nielsen `17 / 40`** (_Weak / Poor_) · **Carga Cognitiva `4 / 8` falhas** (_High_) · **19+ vazamentos hardcoded `#bd0df2`/`purple-*`/`cyan-*`** · nota: _achado bruto de `16+` strings EN/PT-BR reclassificado como **`[BY DESIGN]`** para títulos de menus/páginas e termos gamer (`BOARD`, `Notice Board`, `Main Quest`, `Side Quest`, etc.), mantendo apenas clareza de jargões (`"0 Tokens"`, `"HLTB"`) e mensagens operacionais_.
- **Assessment B (`impeccable detect --json "src/components/contracts/NoticeBoardMuralClient.tsx" "src/app/(main)/board/page.tsx"`):** `exit 0`, `[]` (`0` achados automáticos nos 2 arquivos M4; nota: `<style dangerouslySetInnerHTML>` e grade `bg-[linear-gradient(...)]` em `:396` não foram flagrados pelo detector estático, mas foram capturados por Assessment A e Playwright).
- **`web-design-guidelines` (`command.md`):** violações por `file:line` em `NoticeBoardMuralClient.tsx` e `board/page.tsx` (`alert()` ×5, `transition-all` ×9, `aria-hidden` ausente no blur spoiler e ícones decorativos, `focus-visible:ring-*` ausente nos botões do modal, `h1 → h3` pulando `h2`, `text-[11px]`, `tabular-nums`, `"..."` → `"…"`, `motion-reduce:animate-none`, `overscroll-contain`, `loading="lazy"`/`decoding="async"` na `<img>`, `select-none` no drag-scroll e copy EN/PT-BR mista).
- **Playwright Headless Diagnóstico (`/board`, `gamers_agent_db`, `DB_DELTA = 0`, 5 PNGs reais inspecionados em `MediaResolution: "medium"` + `metrics-m4.json`):**
    - `horizontalOverflow: false`, `nestedMainCount: 1`, `brokenImagesCount: 0`, `activeCardCount: 1`, `generateModalOpened: true`, `generateModalClosedOnEsc: true`, `bodyPointerEventsAfterEsc: "auto"`.
    - **RBAC legado comprovado:** `clearButtonVisibleForNonFounderGuildMaster: false` (usuário com `UserRole.GUILD_MASTER` + `GuildRole.LEADER` + `owner_id` não viu o botão `Clear Contracts`).
    - **Spoiler leak no DOM:** `lockedBlurNodes` sem `aria-hidden` e sem `inert` (`textExposed: "Quest MilestoneConfrontar a entidade secreta..."`).
    - **Salto de headings:** `h1 ("BOARD")` → `h3 ("Hollow Knight: Silksong")` → `h4 ("Ato I...")` (pula `<h2>`).
    - **Microtexto Mobile (`microtextCount: 2`):** `fontSize: 11px` em `"Plataforma: PC / Switch | HLTB: 32h"` e `"Plataforma: PC | HLTB: 5h"`.
    - **Alvos táteis Mobile `< 44px` (`smallTargetsCount: 3`):** `Desfazer Compleção` (`h: 40px` ×2) e `Summon Contracts` (`h: 40px`).
    - **Desktop `4x1` cortado (visual):** em `1440×900`, `Contract #1` fica cortado à esquerda (`sm:w-96` + auto-scroll no `Contract #3`), sem setas de navegação nem contador.
    - **Vazamento multi-tema (`purpleLeaksCount: 3` na tela + 16+ no modal aberto):** badge/ícone `Side Quest` e botão `Summon Contracts` em `#bd0df2`/`#d946ef` em `theme-medieval` e `theme-ascendant`; modal de geração inteiro em `#bd0df2` + `cyan-400` sobre a Taverna Medieval; overlay `CONTRACT LOCKED` com contraste `< 2.2:1`.

### 3. Cobertura dos 6 Pilares (Incluindo Pilar 6 — Governança de IA & Fidelidade Factual)

1. **Segurança (OWASP 2025 & Multi-Tenancy):** IDOR/Cache Poisoning em `generateNoticeBoardAction`/`generateManualNoticeBoardAction`, RBAC legado via `isRandomizerPlayer(email)` em `board/page.tsx:20-22` e `notice-board-actions.ts:272`, risco cross-tenant em `clearNoticeBoardAction`, ausência de validação Zod de UUID e vazamento de `error.message` bruto.
2. **Regras de Negócio, Integridade de Dados & Concorrência:** TOCTOU no reset mensal de `notice_board_tokens`, ausência de advisory lock antes da chamada paga de IA, falta de tratamento `P2002` em `generateManualNoticeBoardAction`, race condition na trava LIFO de `completeContractAction`/`uncompleteContractAction`, risco de concluir jogo `DROPPED` ou ressuscitar `DROPPED`/violar `max_active_quests` ao desfazer contrato e possível deadlock de progresso parcial em `ensureUserContractProgress`.
3. **Performance, Queries Prisma & Memory Leaks:** Consulta duplicada `campaignContract.findMany` entre `board/page.tsx:74` e `ensureUserContractProgress:17`, queries sem `select` em `notice-board-actions.ts:52,126-132` (lendo hashes `password` de membros), índices ausentes em `CampaignContractProgress` e `useEffect` de auto-scroll disparando ambas as faixas simultaneamente.
4. **UX/UI, Acessibilidade & Regras do `GEMINI.md`:** `17/40` Nielsen, `4/8` falhas de carga cognitiva, spoiler leak para leitores de tela, contraste `< 2.2:1` em `CONTRACT LOCKED`, `5× alert()`, `19+` vazamentos `#bd0df2`/`purple-*`/`cyan-*` em temas alternativos, clareza de jargões (`"0 Tokens"`, `"HLTB"`) preservando títulos/menus bilíngues `[BY DESIGN]`, microtexto `text-[11px]`, alvos `h-10` (40px) no mobile, salto `h1 → h3`, e ausência de grid `4x1` no desktop para `<= 4` contratos.
5. **Clean Code, Tipagem TypeScript & Cobertura de Testes:** `tests/notice-board-mural-fixes.spec.ts` com 2/5 falhas por seletores EN/dependência `@test.com`, `tests/notice-board-rate-limiting.spec.ts` com cobertura ilusória via Prisma direto, imports `@deprecated` residuais, classes duplicadas, `line-through` em `<svg>` e parâmetro morto `title` em `renderLane`.
6. **Governança de IA & Fidelidade Factual (`M4`):** Ausência de validação Zod do JSON do Gemini em `notice-board-service.ts`, falta de sanitização/truncamento de `${title}`/`${platform}`/`igdbContext`/`searchContext` (prompt injection e explosão de tokens), **erro factual de domínio na instrução de `SIDE_QUEST` (`:117`)** (no projeto, Side Quest é um jogo curto `< 10h` cuja história principal deve ser mapeada — não "conteúdo secundário/sidequests"), circuit breaker `15/dia` volátil em memória sem timeout explícito e falso `cached: true` em `P2002` intra-batch (`:176-181`).

---

## Matriz de Prioridade (Clicável)

| Tier            | Severidade   | Qtd | IDs                                                                            |
| :-------------- | :----------- | :-: | :----------------------------------------------------------------------------- |
| **TIER S**      | Crítica (P0) |  4  | [`C1`](#item-C1), [`C2`](#item-C2), [`C3`](#item-C3), [`UX01`](#item-UX01)     |
| **TIER A**      | Alta (P1)    |  4  | [`A1`](#item-A1), [`UX02`](#item-UX02), [`UX03`](#item-UX03), [`A2`](#item-A2) |
| **TIER B**      | Média (P2)   |  2  | [`M1`](#item-M1), [`UX04`](#item-UX04)                                         |
| **TIER C**      | Baixa (P3)   |  1  | [`B1`](#item-B1)                                                               |
| **Homologação** | Fechamento   |  2  | [`H1`](#item-H1), [`H2`](#item-H2)                                             |

> **Comece por...** **`Fase 01`** (`C1`, `C2`, `C3`) — fecha o RBAC legado por e-mail, o IDOR/Cache Poisoning multi-tenant, o erro factual de IA em `SIDE_QUEST`, a ausência de validação Zod do Gemini e o TOCTOU de tokens/dupla chamada paga.

---

## Índice por Fase

### [Fase 01 — Segurança Multi-Tenant, RBAC & Governança de IA (P0)](#fase-01) `Backend / Segurança & IA`

- **`C1`** (TIER S / P0) — RBAC DB-first, vínculo multi-tenant, Zod de UUID e sanitização de erros
- **`C2`** (TIER S / P0) — Validação Zod do Gemini, anti-injection, correção factual `SIDE_QUEST`, timeout e `P2002` real
- **`C3`** (TIER S / P0) — Advisory lock por `gameId`, reset mensal atômico de tokens e ordem pré-reserva

### [Fase 02 — Concorrência Transacional, Invariantes de Progressão & Performance (P1/P2)](#fase-02) `Domínio / Prisma`

- **`A1`** (TIER A / P1) — Lock na trava LIFO, invariantes `DROPPED`/`max_active_quests` e `ensureUserContractProgress` sem deadlock
- **`M1`** (TIER B / P2) — Eliminar query duplicada, `select` mínimo (sem `password`), índices Prisma e scroll isolado por faixa

### [Fase 03 — Layout Dual-Paradigm, Acessibilidade Crítica & Coesão Multi-Tema (P0/P1)](#fase-03) `UI/UX · Antes/Depois Playwright`

- **`UX01`** (TIER S / P0) — Spoiler leak (`aria-hidden`/`inert`), contraste `LOCKED`, `h1→h2→h3`, grid `4x1` desktop, `44px` mobile e `ONLY_MAIN`
- **`UX02`** (TIER A / P1) — Eliminar 19+ vazamentos `#bd0df2`, tokenizar modais (5 mundos), remover `<style>`/pulses e hierarquia de CTAs

### [Fase 04 — Fluxos Assíncronos sem `alert()`, Clareza de Copy & Higiene Visual (P1/P2)](#fase-04) `UI/UX · Antes/Depois Playwright`

- **`UX03`** (TIER A / P1) — Remover 5× `alert()`, `pendingActionKey` granular, skeleton de IA e desabilitar sem `progressId`
- **`UX04`** (TIER B / P2) — Clareza de copy (preservando títulos/menus bilíngues), foco/teclado no modal, `prefers-reduced-motion`, zero `transition-all` e deadzone no drag-scroll

### [Fase 05 — Reparo da Suíte M4, Cobertura Real & Limpeza de Legado (P1/P3)](#fase-05) `Testes / Clean Code`

- **`A2`** (TIER A / P1) — Extrair `notice-board-core.ts`, corrigir specs M4 e criar `tests/m4-audit-regressions.spec.ts` (`delta = 0`)
- **`B1`** (TIER C / P3) — Remover imports `@deprecated`, classes duplicadas, `line-through` em `<svg>` e documentar legado schema

### [Fase 06 — Homologação Integrada, Regressão Visual & Encerramento](#fase-06) `Homologação`

- **`H1`** (Homologação) — `tsc`, ESLint, `next build`, 100% specs M4 (`delta = 0`), `impeccable detect` e captura visual final
- **`H2`** (Homologação) — Revisão de fronteiras `M4 ↔ M0/M2/M3/M5/M7`, fechamento do Registro e atualização do Tracker

> 🔗 Ver [Dependências entre Fases e Correções](#dependencias) e [Registro de Execução](#registro).

---

<a id="protocolo"></a>

## Protocolo Comum (`01` a `08` — Válido para Todas as 6 Fases)

- **`01` Escopo restrito:** Ler apenas este protocolo, a seção da **Fase atual** e os arquivos listados nela. Não fazer varredura global do repositório.
- **`02` Aprovação em lote (leitura primeiro):** Primeira resposta **somente em leitura**, trazendo diagnóstico curto dos IDs da Fase, ordem interna de execução, dependências, plano de testes e **todas as dúvidas/decisões da Fase de uma só vez** (rotuladas por ID, ex.: `C1-1`, `C2-1`). Parar e aguardar um único **`"de acordo"`** antes de editar código.
- **`03` Execução sequencial da Fase:** Após aprovação, executar **todos os IDs da Fase atual em sequência** respeitando dependências internas, limitando a intervenção estritamente aos IDs da Fase, corrigindo a causa-raiz e mantendo testes de regressão. Sem alterações paralelas em outros módulos.
- **`04` Padrões do projeto:** Preservar **títulos de menus/páginas e identidade gamer bilíngue `[BY DESIGN]`** (`BOARD`, `Notice Board`, `Main Quest`, `Side Quest`, etc. — **não** forçar tradução 100% PT-BR), PT-BR nas mensagens operacionais/erros, exceção oficial `#bd0df2` no tema `cyberpunk`, os 5 mundos temáticos (`project-calibration.md`), Diretriz Responsiva Dual-Paradigm (`4x1` desktop vs `2x2`/tátil mobile), Política Anti-Microtexto (`>= text-xs` / `12px`) e fronteiras com `M0`, `M1`, `M2`, `M3`, `M5` e `M7`.
- **`05` Segurança operacional:** Sem comandos destrutivos, sobrescrita de banco real ou migrations irreversíveis sem confirmação explícita.
- **`06` Validação Visual & Técnica UI/UX (obrigatória nas Fases `03` e `04`):**
    - **Não** invocar `browser_subagent` interativo para essa captura.
    - Executar **Playwright headless** via script em `scratch/` (ou `scripts/visual-capture.mjs` quando aplicável) capturando PNGs estáticos em **Desktop (`1440×900`)** e **Mobile (`390×844`)** antes e depois das edições. Testar primeiro se já existe servidor ativo em `http://127.0.0.1:3000` (`AbortSignal.timeout(3000)`); se precisar subir servidor próprio, usar `next start` quando `.next/BUILD_ID` existir e encerrar a árvore completa no `finally` (`taskkill /PID <pid> /T /F`). Usar fixtures efêmeras isoladas removidas em `finally`.
    - **Verificação obrigatória no "Depois":** re-executar `impeccable detect --json "src/components/contracts/NoticeBoardMuralClient.tsx" "src/app/(main)/board/page.tsx"` + checklist `web-design-guidelines` + telemetria DOM (`metrics.json`: `0` overflow horizontal, `0` microtexto `< 12px`, `0` alvos mobile `< 44×44px` nos controles alterados, hierarquia `h1 → h2 → h3` íntegra, `nestedMainCount === 1`, `purpleLeaksCount === 0` em temas alternativos, `ariaHidden === "true"` nos blocos `LOCKED` e `0` erros de console).
    - Copiar PNGs finais para o diretório de artifacts e apresentar Artifact Markdown comparativo Antes × Depois, inspecionando visualmente **2 a 4 PNGs-chave do "Depois"** em `MediaResolution: "medium"`.
    - Exceção controlada: se a captura real for inviável por dependência externa ou autenticação indisponível, registrar explicitamente o impedimento + tabela estruturada Antes × Depois + testes automatizados.
- **`07` Entrega & Registro:** Ao concluir a Fase, apresentar resumo antes/depois por ID (com link para o artifact visual quando houver UI/UX), arquivos afetados, testes realmente executados e pendências; registrar as evidências **de cada ID da Fase** na tabela [Registro de Execução](#registro) deste arquivo.
- **`08` 1 chat limpo por Fase, 1 prompt consolidado por Fase (nunca por ID):** Nunca avançar automaticamente para a próxima Fase.

---

<a id="fase-01"></a>

## Fase 01 — Segurança Multi-Tenant, RBAC & Governança de IA (P0)

**IDs:** `C1`, `C2`, `C3` · **Badge:** `Backend / Segurança & IA`  
**Arquivos:** `src/app/lib/notice-board-actions.ts`, `src/services/notice-board-service.ts`, `src/app/(main)/board/page.tsx`, `src/lib/notice-board-validation.ts` (novo)

### Prompt Consolidado da Fase 01 para Copiar

```text
Gamers Aposentados · Fase 01 · C1, C2, C3 · Segurança Multi-Tenant, RBAC & Governança de IA (P0)
Leia docs/audits/2026-12-29/audit-M4-notice-board-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 01.
Comece somente em leitura: resuma o plano interno (C1 → C2 → C3), os arquivos afetados e confirme comigo em lote as decisões:
- C1-1: Quem pode executar clearNoticeBoardAction e ver o botão de limpar: (A) GUILD_MASTER global OU GuildRole.LEADER da guilda ativa (quando o jogo pertence à guilda/membros da guilda), ou (B) apenas GUILD_MASTER?
- C1-2: Como isolar clearNoticeBoardAction quando um mesmo game_id pode ser jogado por múltiplas guildas: (A) restringir a exclusão apenas se nenhuma outra guilda possuir progresso ativo/concluído nesses contratos (ou escopar contratos por guild_id se optado), ou (B) permitir limpeza global somente por GUILD_MASTER com aviso explícito?
- C2-1: Persistência do circuit breaker diário do Gemini Search Grounding (15/dia): (A) migrar contador/cooldown para PostgreSQL (ou rate-limiter + limite diário persistente) ou (B) manter teto por instância com timeout explícito + fallback automático em 429/erro?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. C1: criar src/lib/notice-board-validation.ts com Zod para gameId/contractProgressId (uuid); exigir vínculo legítimo (GameProgress próprio ou membro ativo da activeGuild com pool/vencedor) em generateNoticeBoardAction e generateManualNoticeBoardAction; substituir isRandomizerPlayer(email) em board/page.tsx e notice-board-actions.ts por RBAC DB-first; isolar clearNoticeBoardAction contra destruição cross-tenant e reconciliar XP individual quando aplicável; sanitizar error.message bruto.
2. C2: em notice-board-service.ts, validar JSON do Gemini com Zod estrito (3..12 contratos, sequence_order contíguo 1..N, title 3..120, objective 10..600, progress_percentage estritamente crescente terminando em 100); sanitizar/delimitar title/platform e truncar igdbContext/searchContext; corrigir instrução factual de SIDE_QUEST (jogo curto < 10h, história principal); adicionar timeout explícito e corrigir falso cached: true em P2002 intra-batch.
3. C3: adicionar advisory lock (pg_advisory_xact_lock) ou mutex por gameId antes da chamada paga de IA; tratar P2002 também em generateManualNoticeBoardAction; tornar atômico o reset mensal de notice_board_tokens; mover getActiveGuild() e validação de vínculo/permissão para ANTES da reserva de token e da chamada ao Gemini.

Critérios de aceite da Fase 01:
- RBAC DB-first funcionando para GUILD_MASTER/LEADER sem depender de @test.com ou e-mails hardcoded.
- Chamadas sem vínculo legítimo ou com UUID inválido são rejeitadas; clearNoticeBoardAction não destrói dados de outra guilda.
- JSON do Gemini validado por Zod estrito, SIDE_QUEST instruído corretamente como jogo curto (< 10h), timeouts configurados e P2002 intra-batch não retorna falso cached: true.
- Reset mensal de tokens atômico e proteção contra dupla chamada paga concorrente; npx tsc --noEmit passa.

Registre as evidências de C1, C2 e C3 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 01

<a id="item-C1"></a>

#### `C1` · TIER S / P0 — RBAC DB-first, vínculo multi-tenant, Zod de UUID e sanitização de erros

- **Evidência:** `board/page.tsx:20-22` e `notice-board-actions.ts:272` ainda usam `@deprecated isRandomizerPlayer(email)` em vez de `UserRole.GUILD_MASTER` / `GuildRole.LEADER` (confirmado pelo diagnóstico Playwright: `clearButtonVisibleForNonFounderGuildMaster: false`). `generateNoticeBoardAction` e `generateManualNoticeBoardAction` não validam `gameId` com Zod (`uuid`) nem exigem vínculo legítimo do usuário com o jogo (risco de IDOR/Cache Poisoning). `clearNoticeBoardAction` apaga contratos globalmente por `game_id` sem checar outras guildas nem recalcular XP individual afetado, e `:185,:316,:422,:598` concatenam `error.message` bruto no retorno.
- **Arquivos:** `src/app/lib/notice-board-actions.ts`, `src/app/(main)/board/page.tsx`, `src/lib/notice-board-validation.ts` (novo)
- **Escopo técnico:** Validar IDs com Zod, exigir vínculo (`GameProgress` próprio ou membro ativo da `activeGuild` com pool/vencedor do jogo), migrar autorização para DB-first conforme `C1-1`, proteger limpeza cross-tenant conforme `C1-2` e sanitizar erros retornados ao cliente.
- **Critério de aceite:** Zero allowlist por e-mail; payloads inválidos e acessos cross-tenant rejeitados; nenhum erro técnico interno exposto.

<a id="item-C2"></a>

#### `C2` · TIER S / P0 — Validação Zod do Gemini, anti-injection, correção factual `SIDE_QUEST`, timeout e `P2002` real

- **Evidência:** `notice-board-service.ts` faz `JSON.parse(text)` sem validar estrutura/limites/monotonicidade de `sequence_order` e `progress_percentage`. Inputs `${title}`, `${platform}` e contextos `igdbContext`/`searchContext` entram sem sanitização/truncamento (risco de prompt injection e explosão de tokens). A linha `:117` descreve `SIDE_QUEST` incorretamente como _"Campanha Secundária/Side Content"_ quando no domínio Gamers Aposentados `SIDE_QUEST` é um **jogo curto (`< 10h`)** cuja história principal deve ser mapeada. Faltam timeouts explícitos nas chamadas externas e o bloco `P2002` em `notice-board-actions.ts:176-181` retorna `cached: true` mesmo em colisão intra-batch sem confirmar existência prévia no banco.
- **Arquivos:** `src/services/notice-board-service.ts`, `src/app/lib/notice-board-actions.ts`, `src/lib/notice-board-validation.ts`
- **Escopo técnico:** Schema Zod estrito (3..12 contratos, `sequence_order` 1..N contíguo, `title` 3..120, `objective` 10..600, `progress_percentage` estritamente crescente 1..100 terminando em 100); sanitização/truncamento de contexto; correção da instrução de `SIDE_QUEST`; timeout + circuit breaker conforme `C2-1`; validação real no `catch (P2002)`.
- **Critério de aceite:** Saídas malformadas/não-monotônicas são rejeitadas com estorno do token; prompt de `SIDE_QUEST` reflete o domínio real; sem falso `cached: true`.

<a id="item-C3"></a>

#### `C3` · TIER S / P0 — Advisory lock por `gameId`, reset mensal atômico de tokens e ordem pré-reserva

- **Evidência:** Duas requisições simultâneas para o mesmo `gameId` sem contratos passam pela leitura inicial (`notice-board-actions.ts:39-48`) e disparam duas chamadas pagas ao Gemini. O reset mensal de `notice_board_tokens` (`:62-75`) faz `update` cego sem guarda condicional em `last_token_reset` (TOCTOU permitindo tokens extras). `getActiveGuild()` e a checagem de vínculo ocorrem depois da reserva de token e da chamada à IA. `generateManualNoticeBoardAction` (`:257-260`) não trata `P2002` em criação concorrente.
- **Arquivos:** `src/app/lib/notice-board-actions.ts`
- **Escopo técnico:** Validar vínculo/`getActiveGuild()` antes de reservar token; tornar reset mensal atômico (`updateMany` condicional em `last_token_reset` ou `FOR UPDATE` em `users`); proteger geração por `gameId` com lock antes da chamada Gemini (liberando/estornando corretamente em erro); tratar `P2002` na trilha manual.
- **Critério de aceite:** Cliques duplos/concorrência disparam no máximo 1 geração paga; reset mensal concede exatamente 2 tokens/mês; `generateManualNoticeBoardAction` recupera graciosamente de `P2002`.

---

<a id="fase-02"></a>

## Fase 02 — Concorrência Transacional, Invariantes de Progressão & Performance (P1/P2)

**IDs:** `A1`, `M1` · **Badge:** `Domínio / Prisma`  
**Arquivos:** `src/app/lib/notice-board-actions.ts`, `src/services/notice-board-progression.ts`, `src/app/(main)/board/page.tsx`, `prisma/schema.prisma`, `src/components/contracts/NoticeBoardMuralClient.tsx` _(apenas `useEffect` de scroll)_

### Prompt Consolidado da Fase 02 para Copiar

```text
Gamers Aposentados · Fase 02 · A1, M1 · Concorrência Transacional, Invariantes & Performance
Leia docs/audits/2026-12-29/audit-M4-notice-board-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 02.
Comece somente em leitura: resuma o plano interno (A1 → M1), os arquivos afetados e confirme comigo em lote as decisões:
- A1-1: Quando o usuário vê o winner_game da guilda no /board mas ainda não possui GameProgress, ao clicar em Concluir Contrato: (A) bloquear e orientar a iniciar/entrar na quest primeiro (exigindo GameProgress.status === "ACTIVE"), ou (B) criar GameProgress automaticamente respeitando max_active_quests?
- A1-2: Ao desfazer um contrato que havia levado o jogo a 100% (COMPLETED): (A) bloquear a reversão se o usuário já ocupou o slot da categoria com outra quest ACTIVE (respeitando max_active_quests), ou (B) permitir reverter apenas se a quest ainda estiver no slot?
- M1-1: Autoriza adicionar os índices não-destrutivos @@index([contract_id]) e @@index([user_id, status]) em CampaignContractProgress no prisma/schema.prisma?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. A1: aplicar SELECT id FROM users WHERE id = ${userId} FOR UPDATE (ou guarda condicional equivalente) em completeContractAction e uncompleteContractAction fechando race na trava LIFO; bloquear conclusão para jogos DROPPED ou sem GameProgress ativo (conforme A1-1); impedir que uncompleteContractAction ressuscite jogos DROPPED ou viole max_active_quests ao reverter COMPLETED -> ACTIVE (conforme A1-2); corrigir ensureUserContractProgress para destravar o primeiro contrato não-concluído em progresso parcial (evitando deadlock) e não engolir erros silenciosamente.
2. M1: eliminar consulta duplicada de campaignContract.findMany entre board/page.tsx e ensureUserContractProgress; usar select mínimo em notice-board-actions.ts (removendo leitura de hashes password dos membros); aplicar índices em CampaignContractProgress conforme M1-1; isolar useEffect de auto-scroll por faixa (mainContracts e sideContracts independentes).

Critérios de aceite da Fase 02:
- Concorrência em complete/uncomplete protegida por lock transacional; invariantes LIFO, DROPPED e max_active_quests preservados.
- ensureUserContractProgress sem deadlock em progresso parcial.
- Zero query duplicada de contratos no SSR de /board, zero select de password e scroll isolado por faixa.
- npx tsc --noEmit e tests/notice-board-multiuser.spec.ts passam.

Registre as evidências de A1 e M1 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 02

<a id="item-A1"></a>

#### `A1` · TIER A / P1 — Lock na trava LIFO, invariantes `DROPPED`/`max_active_quests` e `ensureUserContractProgress` sem deadlock

- **Evidência:** `completeContractAction` e `uncompleteContractAction` (`notice-board-actions.ts:320-600`) não travam a linha do usuário/jogo (`FOR UPDATE`), permitindo race condition que quebra a sequência linear ou a trava LIFO. É possível concluir contratos de jogos `DROPPED` ou sem `GameProgress` ativo; `uncompleteContractAction:529` força `status: "ACTIVE"` ao reverter `COMPLETED`, podendo ressuscitar um jogo `DROPPED` ou violar `max_active_quests`. `ensureUserContractProgress` (`notice-board-progression.ts:39-56`) cria novos contratos como `LOCKED` quando já existe algum progresso parcial (podendo causar deadlock sem nenhum `AVAILABLE`) e silencia exceções no `catch`.
- **Arquivos:** `src/app/lib/notice-board-actions.ts`, `src/services/notice-board-progression.ts`
- **Escopo técnico:** Lock pessimista (`FOR UPDATE` em `users`), guards de estado conforme `A1-1` e `A1-2`, reconciliação segura de progresso parcial em `ensureUserContractProgress` e propagação/logging estruturado de falhas.
- **Critério de aceite:** Zero estado impossível (dois `AVAILABLE`, `DROPPED` reativado, ou estouro de `max_active_quests`) sob concorrência.

<a id="item-M1"></a>

#### `M1` · TIER B / P2 — Eliminar query duplicada, `select` mínimo (sem `password`), índices Prisma e scroll isolado por faixa

- **Evidência:** `board/page.tsx:74` chama `ensureUserContractProgress` (que executa `campaignContract.findMany`) e imediatamente executa a mesma consulta novamente em `:75`. `notice-board-actions.ts:52,126-132` faz `findUnique`/`findMany` em `User` sem `select`, carregando hashes `password` de todos os membros da guilda. `CampaignContractProgress` em `prisma/schema.prisma` não possui `@@index([contract_id])` nem `@@index([user_id, status])`. O `useEffect` em `NoticeBoardMuralClient.tsx:102-127` reexecuta o auto-scroll das **duas** faixas sempre que qualquer uma delas muda.
- **Arquivos:** `src/app/(main)/board/page.tsx`, `src/services/notice-board-progression.ts`, `src/app/lib/notice-board-actions.ts`, `prisma/schema.prisma`, `src/components/contracts/NoticeBoardMuralClient.tsx`
- **Escopo técnico:** Retornar contratos sincronizados ou consolidar leitura única no SSR; aplicar `select` mínimo; adicionar índices conforme `M1-1`; separar `useEffect` de scroll em `mainContracts` e `sideContracts`.
- **Critério de aceite:** Redução de round-trips SQL no SSR de `/board`; zero campo sensível carregado em memória; scroll de uma faixa não interfere na outra.

---

<a id="fase-03"></a>

## Fase 03 — Layout Dual-Paradigm, Acessibilidade Crítica & Coesão Multi-Tema (P0/P1)

**IDs:** `UX01`, `UX02` · **Badge:** `UI/UX · Antes/Depois Playwright`  
**Arquivos:** `src/components/contracts/NoticeBoardMuralClient.tsx`, `src/app/(main)/board/page.tsx`

### Prompt Consolidado da Fase 03 para Copiar

```text
Gamers Aposentados · Fase 03 · UX01, UX02 · Layout Dual-Paradigm, Acessibilidade & Coesão Multi-Tema
Leia docs/audits/2026-12-29/audit-M4-notice-board-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 03.
Comece somente em leitura: resuma o plano interno (UX01 → UX02), os arquivos afetados e confirme comigo em lote as decisões:
- UX01-1: Para campanhas com > 4 contratos no Desktop (lg+), prefere (A) carrossel horizontal com botões Anterior/Próximo + contador "Contrato X de Y" + suporte a setas do teclado, ou (B) grid responsivo de 4 colunas com quebra de linha (lg:grid-cols-4) sem carrossel? (Para <= 4 contratos no Desktop, usar lg:grid lg:grid-cols-4 4x1 contínuo em ambos os casos.)
- UX02-1: Nos cards já concluídos (COMPLETED), como exibir "Desfazer Compleção" alinhado à trava LIFO do backend: (A) mostrar botão secundário discreto apenas no último contrato concluído (evitando cliques que falhariam na trava LIFO), ou (B) manter em todos com tooltip explicando a ordem LIFO?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. UX01: adicionar aria-hidden="true" e inert no bloco borrado LOCKED (fechando spoiler leak); trocar overlay absolute inset-0 -top-24 por overlay flexível ancorado ao card com contraste WCAG AA (>= 4.5:1); corrigir salto de headings (h1 -> h2 título da lane/jogo -> h3 título do contrato); aplicar lg:grid-cols-4 no desktop para <= 4 contratos e navegação acessível para > 4 (conforme UX01-1); subir text-[11px] -> text-xs font-bold e % Total -> text-sm font-black tabular-nums; elevar botões h-10 -> min-h-11 (44px); passar showSideQuest de board/page.tsx omitindo lane vazia em ONLY_MAIN; exibir artwork compacta + subtítulo no mobile e pb-24 sm:pb-12 acima da BottomNav.
2. UX02: eliminar os 19+ vazamentos hardcoded #bd0df2/#d946ef/purple-*/cyan-* migrando para tokens semânticos (var(--theme-primary), var(--theme-secondary), var(--theme-glow), bg-theme-card, border-theme), preservando #bd0df2 no tema cyberpunk; tokenizar ambos os <Dialog> para os 5 mundos (incluindo rounded-none em theme-pixel); remover <style dangerouslySetInnerHTML> e substituir cyberpunk-pulse (filter: drop-shadow) e grade/cantos cyberpunk fixos por estilos responsivos ao tema; promover CTA principal de conclusão para alto contraste primário (mantendo rótulo existente sem forçar renomeação), demover "Desfazer Compleção" conforme UX02-1, remover animate-pulse infinito dos cadeados/ponto do modal e remover eyebrow redundante "Quest Milestone".

Validação UI/UX (Regra 06): Playwright headless Antes/Depois (1440×900 + 390×844, cyberpunk, theme-medieval, theme-ascendant e modal), re-executar impeccable detect --json + checklist web-design-guidelines + metrics.json e inspecionar 2–4 PNGs do "Depois" em MediaResolution "medium".

Critérios de aceite da Fase 03:
- Zero spoiler leak no DOM (aria-hidden="true" + inert nos LOCKED) e contraste WCAG AA no overlay.
- Headings íntegros (h1 -> h2 -> h3), <= 4 contratos em 4x1 no Desktop sem corte, 0 microtexto (< 12px) e 0 alvos < 44px no Mobile.
- purpleLeaksCount === 0 em theme-medieval e theme-ascendant (incluindo modais) e zero vazamento de borda arredondada no theme-pixel.
- impeccable detect --json retorna [] e artifact visual Antes/Depois gerado.

Registre as evidências de UX01 e UX02 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 03

<a id="item-UX01"></a>

#### `UX01` · TIER S / P0 — Spoiler leak (`aria-hidden`/`inert`), contraste `LOCKED`, `h1→h2→h3`, grid `4x1` desktop, `44px` mobile e `ONLY_MAIN`

- **Evidência:** Diagnóstico Playwright e Assessment A confirmaram: (1) `lockedBlurNodes` sem `aria-hidden` nem `inert` (leitores de tela revelam chefes bloqueados) e overlay `absolute inset-0 -top-24` (`:438`) com `opacity-60` + `text-zinc-600/700` (`< 2.2:1`); (2) salto `h1 ("BOARD") → h3 ("Hollow Knight: Silksong") → h4 ("Ato I...")`; (3) em `1440×900`, `Contract #1` fica cortado à esquerda (`sm:w-96` em vez de `lg:grid-cols-4`); (4) `microtextCount: 2` (`text-[11px]` em `:285`); (5) `smallTargetsCount: 3` (`h-10` 40px em `Desfazer Compleção` ×2 e `Summon Contracts`); (6) `ONLY_MAIN` exibe eternamente card vazio de Side Quest (`board/page.tsx:57`, `NoticeBoardMuralClient.tsx:214-224`); (7) mobile oculta artwork (`:236`) e subtítulo (`:560`).
- **Arquivos:** `src/components/contracts/NoticeBoardMuralClient.tsx`, `src/app/(main)/board/page.tsx`
- **Escopo técnico:** Blindar spoiler borrado com `aria-hidden` + `inert`, refazer overlay `LOCKED` com scrim AA, corrigir outline semântico `h1 → h2 → h3`, implementar grid `4x1` desktop (`<= 4` contratos) + opção `UX01-1` (`> 4`), corrigir pisos tipográficos (`text-xs` / `text-sm tabular-nums`), `min-h-11` nos botões, ocultar Side Quest vazia em `ONLY_MAIN` e dar contexto/artwork compacta + padding inferior no mobile.
- **Critério de aceite:** Zero spoiler leak para AT, zero microtexto, zero alvos `< 44px` no mobile, `h1 → h2 → h3` válido e zero corte horizontal de 4 contratos em `1440×900`.

<a id="item-UX02"></a>

#### `UX02` · TIER A / P1 — Eliminar 19+ vazamentos `#bd0df2`, tokenizar modais (5 mundos), remover `<style>`/pulses e hierarquia de CTAs

- **Evidência:** `metrics-m4.json` e capturas `m4-desktop-medieval.png`, `m4-modal-generate-medieval.png` e `m4-mobile-ascendant.png` confirmaram `purpleLeaksCount: 3` na tela (`Side Quest` + `Summon Contracts`) e **16+ declarações `#bd0df2`/`#d946ef`/`purple-*`/`cyan-*`** no modal aberto (`:266,:278,:310,:530-545,:593-664`). Ambos os `<Dialog>` (`:590,:683`) fixam `bg-zinc-950` e `rounded-3xl`/`rounded-2xl` (quebrando `theme-pixel` `0px`). `<style dangerouslySetInnerHTML>` (`:517-549`) anima `filter: drop-shadow(#bd0df2)` em loop infinito. O CTA primário `"Complete Contract"` (`:488`) perde hierarquia para botões âmbar `"Desfazer Compleção"` (`:471`), cadeados com `animate-pulse` (`:439`) e eyebrow redundante `"Quest Milestone"` (`:427`).
- **Arquivos:** `src/components/contracts/NoticeBoardMuralClient.tsx`
- **Escopo técnico:** Migrar cores para tokens CSS dos 5 mundos (preservando `#bd0df2` no `cyberpunk`), tokenizar superfícies/bordas dos 2 modais, remover `<style>` inline e efeitos cyberpunk fixos fora do tema, inverter hierarquia visual de CTAs conforme `UX02-1`, e eliminar pulses/eyebrow ruidosos.
- **Critério de aceite:** Zero `#bd0df2`/`purple-*`/`cyan-*` hardcoded nos temas alternativos (tela e modais) e hierarquia focal clara no CTA de conclusão.

---

<a id="fase-04"></a>

## Fase 04 — Fluxos Assíncronos sem `alert()`, Clareza de Copy & Higiene Visual (P1/P2)

**IDs:** `UX03`, `UX04` · **Badge:** `UI/UX · Antes/Depois Playwright`  
**Arquivos:** `src/components/contracts/NoticeBoardMuralClient.tsx`, `src/app/(main)/board/page.tsx`

### Prompt Consolidado da Fase 04 para Copiar

```text
Gamers Aposentados · Fase 04 · UX03, UX04 · Fluxos Assíncronos sem alert(), Clareza de Copy & Higiene Visual
Leia docs/audits/2026-12-29/audit-M4-notice-board-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 04.
Comece somente em leitura: resuma o plano interno (UX03 → UX04), os arquivos afetados e confirme comigo o plano antes de editar código (sem decisões pendentes bloqueantes; títulos de menus/páginas e identidade bilíngue já estão aprovados como [BY DESIGN]).
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. UX03: remover os 5 alert(errorMsg), substituindo por banner inline de erro com botão "Tentar novamente" + role="alert" e feedback de sucesso com role="status" aria-live="polite"; trocar isPending global por pendingActionKey granular (para não girar todos os botões ao mesmo tempo); renderizar skeleton/card temático "Invocando contratos com IA…" durante geração de IA; desabilitar botões de contrato quando !progressId.
2. UX04: preservar títulos de menus, BOARD, Main Quest, Side Quest e identidade bilíngue do app (não forçar 100% PT-BR); melhorar apenas a clareza de jargões ("0 Tokens" -> tooltip/nota "Gratuito (sem IA)" e "HLTB" -> "Tempo médio (~Xh)") e mensagens operacionais de erro/confirmação; adicionar focus-visible:ring-2 nos cards do modal, type="button", aria-hidden="true" nos ícones decorativos, motion-reduce:animate-none + respeitar prefers-reduced-motion no auto-scroll, trocar os 9 transition-all por transições explícitas, overscroll-contain nos modais, min-w-0, "…" nos loadings, loading="lazy" decoding="async" na <img>, text-balance nos headings e deadzone > 6px em useDragScroll sem select-none bloqueando cópia de texto.

Validação UI/UX (Regra 06): Playwright headless Antes/Depois (1440×900 + 390×844), smoke de erro/loading/modais/teclado, impeccable detect --json + checklist web-design-guidelines + metrics.json e inspecionar 2–4 PNGs do "Depois" em MediaResolution "medium".

Critérios de aceite da Fase 04:
- Zero alert() nativo; estado de loading isolado por botão/lane e feedback de erro/sucesso acessível via ARIA.
- Títulos de menus/páginas e identidade bilíngue preservados; jargões ("0 Tokens", "HLTB") claros e mensagens operacionais legíveis.
- Foco visível, reduced motion, zero transition-all e drag-scroll com deadzone sem bloquear seleção de texto.
- impeccable detect --json retorna [] e artifact visual Antes/Depois gerado.

Registre as evidências de UX03 e UX04 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 04

<a id="item-UX03"></a>

#### `UX03` · TIER A / P1 — Remover 5× `alert()`, `pendingActionKey` granular, skeleton de IA e desabilitar sem `progressId`

- **Evidência:** `NoticeBoardMuralClient.tsx` chama `alert(errorMsg)` em 5 pontos (`:142,:156,:174,:186,:198`). Um único booleano `isPending` (`:86`) gira spinners em todos os botões da página simultaneamente. Clicar em `"Invocar com IA"` fecha o modal imediatamente (`:134`) deixando o usuário diante de `"Board is Empty"` sem feedback de progresso durante os 5–15s do Gemini. `progressId` cai para `""` (`:359`) sem desabilitar ações.
- **Arquivos:** `src/components/contracts/NoticeBoardMuralClient.tsx`
- **Escopo técnico:** Estado de notificação inline acessível (`role="alert"` com Retry e `role="status" aria-live="polite"`), `pendingActionKey` por `gameId`/`contractProgressId`, card/skeleton de carregamento durante geração IA e guarda `!progressId`.
- **Critério de aceite:** Zero `alert()`, feedback claro em erro/sucesso/loading IA e nenhum botão desnecessário girando em outra faixa.

<a id="item-UX04"></a>

#### `UX04` · TIER B / P2 — Clareza de copy (preservando títulos/menus bilíngues), foco/teclado no modal, `prefers-reduced-motion`, zero `transition-all` e deadzone no drag-scroll

- **Evidência:** Jargões `"0 Tokens"` (`:649`) e `"HLTB"` (`:289`) carecem de contexto para novos membros _(títulos de menus/páginas como `BOARD`, `Notice Board`, `Main Quest`, `Side Quest` e termos gamer em inglês são `[BY DESIGN]` e **não** devem ser traduzidos à força)_. Botões do modal (`:606,:638`) sem `focus-visible:ring-*`. Ausência de `motion-reduce:animate-none`, `aria-hidden="true"` em ícones, `overscroll-contain`, `loading="lazy" decoding="async"` (`:246`), `text-balance` e uso de `9× transition-all`. `useDragScroll` (`:21-57`) não tem deadzone de arraste e aplica `select-none` impedindo copiar nomes de chefes.
- **Arquivos:** `src/components/contracts/NoticeBoardMuralClient.tsx`, `src/app/(main)/board/page.tsx`
- **Escopo técnico:** Preservar títulos/menus e identidade bilíngue do app; esclarecer apenas `"0 Tokens"`/`"HLTB"` e mensagens operacionais de erro/confirmação; higiene `web-design-guidelines` completa e ajuste ergonômico de `useDragScroll`.
- **Critério de aceite:** Identidade bilíngue/títulos preservados, jargões claros, acessível por teclado, respeitando `prefers-reduced-motion` e permitindo seleção de texto.

---

<a id="fase-05"></a>

## Fase 05 — Reparo da Suíte M4, Cobertura Real & Limpeza de Legado (P1/P3)

**IDs:** `A2`, `B1` · **Badge:** `Testes / Clean Code`  
**Arquivos:** `tests/notice-board-multiuser.spec.ts`, `tests/notice-board-mural-fixes.spec.ts`, `tests/notice-board-rate-limiting.spec.ts`, `tests/m4-audit-regressions.spec.ts` (novo), `src/lib/notice-board-core.ts` (novo), `src/app/lib/notice-board-actions.ts`, `src/app/(main)/board/page.tsx`, `src/components/contracts/NoticeBoardMuralClient.tsx`

### Prompt Consolidado da Fase 05 para Copiar

```text
Gamers Aposentados · Fase 05 · A2, B1 · Reparo da Suíte M4, Cobertura Real & Limpeza de Legado
Leia docs/audits/2026-12-29/audit-M4-notice-board-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 05.
Comece somente em leitura: resuma o plano interno (A2 → B1), os arquivos afetados e confirme comigo em lote a decisão:
- B1-1: Sobre daily_atomic_quest (sempre "") e ContractStatus.FAILED (sem uso em M4) em prisma/schema.prisma: (A) manter no schema por retrocompatibilidade e documentar como legado reservado (zero migration destrutiva), ou (B) abrir migration futura fora do escopo M4?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. A2: extrair lógica pura/DB sem @/auth para src/lib/notice-board-core.ts (evitando erro next/server no loader ESM do Playwright); atualizar tests/notice-board-mural-fixes.spec.ts apenas nos seletores PT-BR do formulário de /login (alterado em M1 — preservando os títulos/rótulos existentes de /board) e UserRole.GUILD_MASTER/GuildRole.LEADER reais (sem depender de @test.com); reescrever tests/notice-board-rate-limiting.spec.ts testando reserva atômica, reset mensal, cooldown e estorno reais; criar tests/m4-audit-regressions.spec.ts cobrindo C1–C3, A1, M1 e UX01–UX04 contra gamers_agent_db com SNAPSHOT_DELTA = 0.
2. B1: remover imports @deprecated (isRandomizerPlayer, RANDOMIZER_PLAYER_EMAILS) de board/page.tsx e notice-board-actions.ts; limpar classes duplicadas (flex, flex-shrink-0/shrink-0 em :362), line-through no <Scroll> (:329), parâmetro morto title em renderLane e comentário "OpenAI / DeepSeek / Gemini" (notice-board-actions.ts:116); adotar tipo discriminado NoticeBoardActionResult e documentar daily_atomic_quest/FAILED conforme B1-1.

Critérios de aceite da Fase 05:
- 100% das 4 specs M4 executam contra gamers_agent_db sem erro de loader, sem depender de @test.com e com SNAPSHOT_DELTA = 0.
- Reserva atômica, reset mensal, cooldown, RBAC, Zod Gemini, SIDE_QUEST e trava LIFO possuem cobertura real automatizada.
- Zero imports @deprecated de M4 e tipagem NoticeBoardActionResult aplicada; npx tsc --noEmit passa.

Registre as evidências de A2 e B1 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 05

<a id="item-A2"></a>

#### `A2` · TIER A / P1 — Extrair `notice-board-core.ts`, corrigir specs M4 e criar `tests/m4-audit-regressions.spec.ts`

- **Evidência:** `tests/notice-board-mural-fixes.spec.ts:239,277` falha 2/5 por seletores EN (`"Email"`, `"Password"`, `"Log in"`) e depende do bypass `@test.com`. `tests/notice-board-rate-limiting.spec.ts` manipula Prisma direto sem testar `generateNoticeBoardAction` nem estorno/reset/cooldown reais.
- **Arquivos:** `src/lib/notice-board-core.ts` (novo), `tests/notice-board-multiuser.spec.ts`, `tests/notice-board-mural-fixes.spec.ts`, `tests/notice-board-rate-limiting.spec.ts`, `tests/m4-audit-regressions.spec.ts` (novo)
- **Escopo técnico:** Desacoplar funções testáveis sem `@/auth`, atualizar E2E para PT-BR/RBAC real e adicionar regressões para `C1`–`C3`, `A1`, `M1` e `UX01`–`UX04` com cleanup rigoroso em `afterEach`/`afterAll`.
- **Critério de aceite:** 4/4 specs verdes contra `gamers_agent_db` com `SNAPSHOT_DELTA = 0`.

<a id="item-B1"></a>

#### `B1` · TIER C / P3 — Remover imports `@deprecated`, classes duplicadas, `line-through` em `<svg>` e documentar legado schema

- **Evidência:** Imports `@deprecated` (`isRandomizerPlayer`, `RANDOMIZER_PLAYER_EMAILS`) em `board/page.tsx` e `notice-board-actions.ts`; classes duplicadas `flex` e `flex-shrink-0`/`shrink-0` (`NoticeBoardMuralClient.tsx:362`); `line-through decoration-2` inoperante no ícone `<Scroll>` (`:329`); parâmetro morto `title` em `renderLane` (`:205`); comentário desatualizado `"OpenAI / DeepSeek / Gemini"` (`notice-board-actions.ts:116`); campos `daily_atomic_quest` (sempre `""`) e `ContractStatus.FAILED` sem uso.
- **Arquivos:** `src/app/(main)/board/page.tsx`, `src/app/lib/notice-board-actions.ts`, `src/components/contracts/NoticeBoardMuralClient.tsx`
- **Escopo técnico:** Limpeza cirúrgica dos itens acima, tipo discriminado `NoticeBoardActionResult` e documentação de legado conforme `B1-1`.
- **Critério de aceite:** Zero código morto/comentários enganosos e tipagem mais estrita sem alterar contratos externos.

---

<a id="fase-06"></a>

## Fase 06 — Homologação Integrada, Regressão Visual & Encerramento

**IDs:** `H1`, `H2` · **Badge:** `Homologação`  
**Arquivos:** Todas as specs M4 (`tests/notice-board-*.spec.ts`, `tests/m4-audit-regressions.spec.ts`), `docs/audits/2026-12-29/audit-M4-notice-board-prompt-e-plano.md`, `docs/audits/MODULOS_E_AUDITORIA.md`

### Prompt Consolidado da Fase 06 para Copiar

```text
Gamers Aposentados · Fase 06 · H1, H2 · Homologação Integrada, Regressão Visual & Encerramento
Leia docs/audits/2026-12-29/audit-M4-notice-board-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 06.
Comece somente em leitura: confirme que C1–C3, A1–A2, M1, UX01–UX04 e B1 estão registrados no Registro de Execução e apresente o checklist final de homologação. Aguarde meu "de acordo" antes de rodar o fechamento.

Após aprovação:
1. H1: execute npx tsc --noEmit, ESLint focado M4, npx next build --webpack, 100% das specs M4 em gamers_agent_db (SNAPSHOT_DELTA = 0), impeccable detect --json "src/app/(main)/board/page.tsx" "src/components/contracts/NoticeBoardMuralClient.tsx" (0 achados) e captura visual final Playwright headless (1440×900 + 390×844 em cyberpunk, theme-medieval, theme-ascendant e modal), inspecionando 2–4 PNGs em MediaResolution "medium".
2. H2: confira os contratos nas fronteiras M4 <-> M0/M2/M3/M5/M7 (gemini.ts, quest-actions.ts:555 ensureUserContractProgress, PUT /api/games, GameProgress, xp-engine.ts, guild-gamification-sync.ts, randomizer-players.ts), feche as 13 linhas do Registro de Execução e atualize M4 para "Auditado e corrigido" em docs/audits/MODULOS_E_AUDITORIA.md.

Critérios de aceite da Fase 06:
- Build, TypeScript, ESLint e 100% das specs M4 verdes (SNAPSHOT_DELTA = 0 em gamers_agent_db).
- impeccable detect --json retorna [] e telemetria final confirma 0 overflow, 0 microtexto, 0 alvos < 44px mobile, h1 -> h2 -> h3 íntegro, aria-hidden="true" nos LOCKED e 0 purpleLeaks em temas alternativos.
- Tracker de M4 atualizado para "Auditado e corrigido" em docs/audits/MODULOS_E_AUDITORIA.md.

Registre as evidências de H1 e H2 no Registro de Execução do plano unificado. Fim do ciclo de M4.
```

### Fichas Detalhadas da Fase 06

<a id="item-H1"></a>

#### `H1` · Homologação — Build, suíte M4, `impeccable detect` e captura final multi-tema

- **Escopo:** `npx tsc --noEmit`, ESLint focado M4, `npx next build --webpack`, 100% das specs M4 em `gamers_agent_db` (`SNAPSHOT_DELTA = 0`), `impeccable detect --json` limpo e captura Playwright headless final (`cyberpunk`, `theme-medieval`, `theme-ascendant` e modal).
- **Critério de aceite:** 100% dos checks verdes sem regressão funcional ou visual.

<a id="item-H2"></a>

#### `H2` · Homologação — Fronteiras `M4 ↔ M0/M2/M3/M5/M7` e fechamento do Tracker

- **Escopo:** Revisar contratos de integração (`gemini.ts`, `quest-actions.ts:555`, `PUT /api/games`, `GameProgress`, `xp-engine.ts`, `guild-gamification-sync.ts`, `randomizer-players.ts`), fechar as 13 linhas do Registro de Execução e marcar `M4` como `` `Auditado e corrigido` `` em `docs/audits/MODULOS_E_AUDITORIA.md`.
- **Critério de aceite:** Documentação, Tracker e evidências sincronizados.

---

<a id="dependencias"></a>

## Dependências entre Fases e Correções

- **Fase 01 (`C1` → `C2` → `C3`) antes de tudo:** Fecha RBAC legado, vínculo multi-tenant, validação Zod do Gemini, erro factual `SIDE_QUEST`, timeout e proteção contra dupla chamada paga/TOCTOU de tokens antes de mexer nos locks de progressão ou na UI.
- **Fase 02 (`A1` → `M1`):** Depende dos schemas Zod e da autorização estabilizada na Fase 01 para aplicar `FOR UPDATE` em `complete`/`uncomplete`, corrigir `ensureUserContractProgress`, eliminar queries duplicadas/hashes `password` e adicionar índices Prisma.
- **Fase 03 (`UX01` → `UX02`):** Corrige estrutura/acessibilidade crítica (`aria-hidden`/`inert`, overlay `LOCKED`, `h1 → h2 → h3`, `4x1` desktop, `44px` mobile, `ONLY_MAIN`) primeiro, para que `UX02` aplique os tokens dos 5 mundos, remova `<style>`/pulses e ajuste a hierarquia de CTAs sobre o layout final.
- **Fase 04 (`UX03` → `UX04`):** Depende do layout e tokens da Fase 03 para trocar os 5× `alert()`, granularizar `pendingActionKey`, incluir skeleton de IA, esclarecer jargões (preservando títulos/menus bilíngues `[BY DESIGN]`) e fechar foco/reduced-motion/drag-scroll.
- **Fase 05 (`A2` → `B1`):** Extrai `notice-board-core.ts` e reescreve/adiciona cobertura real sobre os contratos finais de `C1`–`C3`, `A1`, `M1` e `UX01`–`UX04`, concluindo com limpeza segura de legado (`B1`).
- **Fase 06 (`H1` → `H2`):** Executa exclusivamente após as Fases `01`–`05` concluídas.

---

<a id="registro"></a>

## Registro de Execução

|   ID   | Fase |     Data     |   Estado    | Evidências e testes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Pendências                     |
| :----: | :--: | :----------: | :---------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------- |
|  `C1`  | `01` | `2026-12-29` | `Concluído` | Criado `src/lib/notice-board-validation.ts` (`parseNoticeBoardGameId`, `parseContractProgressId`, `canUserClearNoticeBoard`, `NoticeBoardDomainError`, `getSafeNoticeBoardErrorMessage`); RBAC DB-first (`GUILD_MASTER` ou `LEADER` da guilda ativa com vínculo no jogo, `C1-1 A`) em `board/page.tsx` e `notice-board-actions.ts`; removido `isRandomizerPlayer`/`RANDOMIZER_PLAYER_EMAILS`; vínculo legítimo obrigatório em `generateNoticeBoardAction`/`generateManualNoticeBoardAction`; bloqueio cross-tenant (`C1-2 A`) + reconciliação de XP individual/guilda em `clearNoticeBoardAction`; erros sanitizados. Validado: `tsc`, ESLint, `verify-m4-phase01.ts` (`ALL_PHASE01_VALIDATION_ASSERTIONS_PASSED`), grep legado limpo, `tests/notice-board-multiuser.spec.ts` (3/3 passed).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Nenhuma                        |
|  `C2`  | `01` | `2026-12-29` | `Concluído` | Schema Zod estrito em `src/lib/notice-board-validation.ts` (`3..12` contratos, `sequence_order` contíguo `1..N`, `title` `3..120`, `objective` `10..600`, `progress_percentage` estritamente crescente terminando em `100`, sem sobrescrita silenciosa). `notice-board-service.ts`: sanitização/delimitação XML de `title`/`platform`, truncamento de `igdbContext`/`searchContext`, correção factual de `SIDE_QUEST` (jogo curto `< 10h`, história principal), timeouts explícitos (`withTimeout` + `AbortSignal.timeout`), circuit breaker diário (`15/dia`) com cooldown em `429`/fallback econômico (`C2-1 B`). `notice-board-actions.ts`: `P2002` só retorna `cached: true` se `campaignContract.count > 0`. Validado: `tsc`, ESLint, `verify-m4-phase01.ts`, grep `SIDE_QUEST` limpo.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Nenhuma                        |
|  `C3`  | `01` | `2026-12-29` | `Concluído` | `notice-board-actions.ts`: validação Zod, `getActiveGuild()` e vínculo movidos para ANTES da reserva de token e da chamada ao Gemini; mutex local por `gameId` (`withInFlightGameLock`) + `pg_advisory_xact_lock(hashtext('notice_board_gen'), hashtext(gameId))` com rechecagem de cache; reset mensal atômico condicional (`last_token_reset: { lt: startOfCurrentMonth }`) e decremento atômico fora do lock em `users`; `P2002` tratado também em `generateManualNoticeBoardAction` com confirmação real de persistência. Validado: `tsc`, ESLint e `tests/notice-board-multiuser.spec.ts` (3/3 passed).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Nenhuma                        |
|  `A1`  | `02` | `2026-12-29` | `Concluído` | `src/services/notice-board-progression.ts`: extraídos `completeContractForUser` e `uncompleteContractForUser` com `SELECT id FROM users WHERE id = ${userId} FOR UPDATE` e updates condicionais por status (`AVAILABLE`/`COMPLETED`), fechando races na trava LIFO e preservando `COMPLETED` no próximo contrato. `A1-1 (A)`: conclusão exige `GameProgress.status === "ACTIVE"` (bloqueia ausência de progresso, `DROPPED`, `COMPLETED` e outros status). `A1-2 (A)`: reversão bloqueia `DROPPED`/ausência de progresso e valida slot livre da categoria + teto `max_active_quests` ao reverter `COMPLETED -> ACTIVE`. `ensureUserContractProgress`: lock transacional + recuperação de deadlock em progresso parcial/travado (destrava o primeiro não-`COMPLETED`) e propagação de erros reais (sem swallow silencioso). `src/app/lib/notice-board-actions.ts`: `completeContractAction` e `uncompleteContractAction` delegam aos helpers; `getActiveGuild()` carregado antes do lock. Validado: `tsc`, ESLint, `verify-m4-phase02.ts` (`ALL_PHASE02_VALIDATION_ASSERTIONS_PASSED`, `DB_DELTA=0`), `tests/notice-board-multiuser.spec.ts` (3/3 passed).                                                                                                                   | Nenhuma                        |
|  `M1`  | `02` | `2026-12-29` | `Concluído` | `src/services/notice-board-progression.ts` + `src/app/(main)/board/page.tsx`: `ensureUserContractProgress` retorna `ContractWithUserProgress[]` em fast-path de leitura única, eliminando o `campaignContract.findMany` duplicado no SSR de `/board`. `src/app/lib/notice-board-actions.ts`: `select` mínimo aplicado em `createManyAndReturn` (`id`, `sequence_order`) e consultas de progressão/contratos (zero leitura de `password`). `prisma/schema.prisma` (`M1-1 Sim`): adicionados `@@index([contract_id])` e `@@index([user_id, status])` em `CampaignContractProgress`, sincronizados em `gamers_agent_db` via `npm run db:agent:push` (`pg_indexes` confirmado). `src/components/contracts/NoticeBoardMuralClient.tsx`: `centerActiveCard` extraído e `useEffect` de auto-scroll isolado em 2 hooks independentes (`mainContracts` e `sideContracts`). Nota: `prisma generate` retornou `EPERM` ao renomear `query_engine-windows.dll.node` em uso por processo local (tipos não alterados; `tsc` passou). Validado: `tsc`, ESLint, `verify-m4-phase02.ts`, `tests/notice-board-multiuser.spec.ts` (3/3 passed).                                                                                                                                                 | Nenhuma                        |
| `UX01` | `03` | `2026-12-29` | `Concluído` | `src/app/(main)/board/page.tsx` passa `showSideQuest` omitindo lane vazia em `ONLY_MAIN`. `src/components/contracts/NoticeBoardMuralClient.tsx`: `ContractLane` extraído com `aria-hidden="true"` + `inert` no blur `LOCKED`; overlay ancorado (`bg-zinc-950/95`, contraste medido `18.03:1` via canvas sRGB); headings `h1 → h2 → h3` (`hasHeadingSkip: false`); `lg:grid-cols-4` (`4×1`) para `<= 4` contratos e carrossel acessível (`UX01-1 A`: `Anterior`/`Próximo` + contador `"Contrato X de Y"` + setas do teclado, testado `3 de 5 → 4 → 3 → 2`); `text-xs font-bold` e `text-sm font-black tabular-nums` (`microtextCount: 0`); `min-h-11` (`smallTargetsCount: 0` no mobile); artwork compacta + subtítulo visíveis no mobile e `pb-24 sm:pb-12`. Validado: `tsc`, ESLint, `next build --webpack`, `impeccable detect --json` (`[]`), `tests/notice-board-multiuser.spec.ts` (3/3 passed), Playwright Antes/Depois (`DB_DELTA=0`).                                                                                                                                                                                                                                                                                                                               | Nenhuma                        |
| `UX02` | `03` | `2026-12-29` | `Concluído` | `src/components/contracts/NoticeBoardMuralClient.tsx`: removidos `<style dangerouslySetInnerHTML>`, `cyberpunk-pulse` (`filter: drop-shadow`), grade/cantoneiras fixas fora do tema `cyberpunk`, `animate-pulse` dos cadeados/ponto do modal e eyebrow `"Quest Milestone"`. Migrados 19+ vazamentos `#bd0df2`/`#d946ef`/`purple-*`/`cyan-*` para tokens semânticos (`var(--theme-primary)`, `var(--theme-primary-rgb)`, `var(--theme-border)`, `var(--theme-glow)`, `var(--theme-title-accent)`, `[background:var(--theme-card-bg)]`), preservando `#bd0df2` no `cyberpunk`. Ambos os `<Dialog>` tokenizados para os 5 mundos com `[[data-theme=theme-pixel]_&]:rounded-none` e `[[data-theme=theme-pixel]_&]:[&_button]:rounded-none` (`pixelBorderRadiusLeaks: 0`). CTA `"Complete Contract"` promovido para primário de alto contraste e `"Desfazer Compleção"` exibido apenas no último contrato `COMPLETED` (`UX02-1 A`, `undoButtonCount: 1`). Validado: `purpleLeaks` = `0` em `theme-medieval` (tela e modal) e `theme-ascendant` mobile, `pixelBorderRadiusLeaks: 0`, `impeccable detect --json` (`[]`), `tsc`, ESLint, `next build --webpack`, Playwright Antes/Depois (`DB_DELTA=0`).                                                                            | Nenhuma                        |
| `UX03` | `04` | `2026-12-29` | `Concluído` | `src/components/contracts/NoticeBoardMuralClient.tsx`: removidos os 5 `alert(errorMsg)` e o `isPending` global (`useTransition`); adicionados `pendingActionKey` granular (`generate-ai:`, `generate-manual:`, `clear:`, `complete:`, `uncomplete:`) e `feedback` inline acessível (`role="alert"` com botão `"Tentar novamente"` + fechar `aria-label`, e `role="status" aria-live="polite"` para sucesso). Renderizado skeleton temático (`"Invocando contratos com IA…"` / `"Criando trilha clássica…"` + 4 cards placeholder `lg:grid-cols-4`, `rounded-none` no `theme-pixel`) durante geração; botões `Complete Contract` / `Desfazer Compleção` desabilitados quando `!progressId` (com guard defensivo). Validado: `tsc`, ESLint, `next build --webpack`, `impeccable detect --json` (`[]`), `tests/notice-board-multiuser.spec.ts` (3/3), Playwright Antes/Depois (`dialogCount: 0`, `aiSkeletonVisible: true`, `isolatedLanePending: true`, `errorAlertRoleVisible: true`, `retryButtonVisible: true`, `DB_DELTA=0`). Artifact: `phase04-visual-comparison.md`.                                                                                                                                                                                                   | Nenhuma                        |
| `UX04` | `04` | `2026-12-29` | `Concluído` | `src/components/contracts/NoticeBoardMuralClient.tsx`: preservados títulos/menus `[BY DESIGN]` (`BOARD`, `Main Quest`, `Side Quest`, `Summon Contracts`, `Clear Contracts`, `Board is Empty`, `Complete Contract`, `Contract Completed!`, `Contract Locked`). Esclarecidos jargões (`"HLTB: Xh"` → `"Tempo médio (~Xh)"` com tooltip `Estimativa HowLongToBeat (HLTB)`; `"0 Tokens"` → `"Gratuito (sem IA)"` com tooltip; modal de limpeza e mensagens operacionais em PT-BR). Higiene `web-design-guidelines`: `type="button"` e `focus-visible:ring-2` em todos os botões/cards do modal (`modalTabFocusVisible: true`), `aria-hidden="true"` nos ícones decorativos, `motion-reduce:animate-none` (`spinner animationName: "none"`) + `prefers-reduced-motion` no auto-scroll, zero `transition-all`, `overscroll-contain` nos modais, `min-w-0`, `"…"` nos loadings, `loading="lazy" decoding="async"` na `<img>` (`imgLazyAsync: true`), `text-balance` nos headings e `useDragScroll` com deadzone `> 6px` sem `select-none` fixo (`carouselUserSelectAtRest: "auto"`, `dragDeadzonePreserved: true`, `dragOverThresholdScrolled: true`). Validado: `tsc`, ESLint, `next build --webpack`, `impeccable detect --json` (`[]`), Playwright Antes/Depois (`DB_DELTA=0`). | Nenhuma                        |
|  `A2`  | `05` | `2026-12-29` | `Concluído` | Criado `src/lib/notice-board-core.ts` (zero imports de `@/auth`, `next/cache`, `next/server` ou `@/app/lib/igdb`), extraindo `generateNoticeBoardCore`, `generateManualNoticeBoardCore`, `clearNoticeBoardCore`, `verifyLegitimateGameLinkCore`, `verifyGuildGameLinkForClearCore`, `withInFlightGameLock` e `isPrismaP2002`; `src/app/lib/notice-board-actions.ts` refatorado para delegar ao core mantendo auth, `getActiveGuild`, XP e `revalidatePath`. Atualizados `tests/notice-board-mural-fixes.spec.ts` (seletores PT-BR em `/login`: `E-mail`/`Senha`/`Entrar`, preservando rótulos de `/board`, RBAC real `UserRole.GUILD_MASTER` e `GuildRole.LEADER` sem `@test.com`) e `tests/notice-board-multiuser.spec.ts` (fixtures `@e2e.local`). Reescrito `tests/notice-board-rate-limiting.spec.ts` exercitando cache global, reserva atômica, limite mensal, reset mensal atômico concorrente, cooldown 7d (bypass `GUILD_MASTER` + trilha manual), estorno em erro/timeout e coalescência concorrente no mesmo `gameId`. Criado `tests/m4-audit-regressions.spec.ts` cobrindo `C1`–`C3`, `A1`, `M1`, `B1` e `UX01`–`UX04` com snapshot de banco. Validado em `gamers_agent_db` (`next start` isolado em `127.0.0.1:3005`, pois `:3000` apontava para outro banco): **25/25 passed** em 9.0s, zero erro de loader ESM, **`SNAPSHOT_DELTA=0`**, `tsc` e ESLint (`0` erros/warnings). | Nenhuma                        |
|  `B1`  | `05` | `2026-12-29` | `Concluído` | Definido e exportado tipo discriminado `NoticeBoardActionResult` (`{ success: true; cached?: boolean } \| { success: false; error: string }`) em `src/lib/notice-board-validation.ts` (re-exportado por `notice-board-core.ts` e `notice-board-actions.ts`), tipando explicitamente todas as Server Actions M4 e `runAction` em `src/components/contracts/NoticeBoardMuralClient.tsx`. Confirmado via busca estática zero ocorrências de `isRandomizerPlayer`, `RANDOMIZER_PLAYER_EMAILS`, `OpenAI`, `DeepSeek`, `flex-shrink-0` e `line-through` em `<Scroll>` nos arquivos M4 (além de zero `@test.com` nas specs). Conforme **`B1-1 (A)`**, `ContractStatus.FAILED` e `CampaignContract.daily_atomic_quest` foram mantidos em `prisma/schema.prisma` (zero migration destrutiva) e documentados como legado reservado por retrocompatibilidade (e nos payloads de `notice-board-core.ts`). Validado: `tsc`, ESLint (`0` erros/warnings) e 25/25 testes M4 verdes. | Nenhuma                        |
|  `H1`  | `06` | `2026-12-29` | `Concluído` | `npx tsc --noEmit` (`0` erros), ESLint focado nos 12 arquivos/specs M4 (`0` erros, `0` warnings), `impeccable detect --json "src/app/(main)/board/page.tsx" "src/components/contracts/NoticeBoardMuralClient.tsx"` (`[]`), `npx next build --webpack` (`exit 0`, 26/26 páginas), suíte completa M4 (4 specs) em `gamers_agent_db` via `next start` isolado em `127.0.0.1:3005`: **25/25 passed (9.5s)** com **`SNAPSHOT_DELTA=0`**. Captura visual final Playwright headless (`1440×900` e `390×844` em `cyberpunk`, `theme-medieval`, `theme-ascendant` e `modal-medieval`, alternando `user.equipped_theme` + cookie + reload para refletir o SSR real de `MainLayout`) confirmou `horizontalOverflow: false`, `microtextCount: 0`, `smallTargetsCount: 0` (mobile), `hasHeadingSkip: false` (`h1→h2→h3`), `nestedMainCount: 1`, `lockedBlocksViolations: 0` (`aria-hidden="true"` + `inert`), `purpleLeaksCount: 0` nos temas alternativos e modais, `brokenImagesCount: 0` e **`SNAPSHOT_DELTA=0`**. 4 PNGs inspecionados em `MediaResolution: "medium"`. Artifact: `m4-h1-visual-homologation.md`. | Nenhuma                        |
|  `H2`  | `06` | `2026-12-29` | `Concluído` | Fronteiras verificadas (somente leitura): **`M0`** `src/lib/gemini.ts` (`getGeminiClient`) consumido por `notice-board-service.ts`; **`M2`** `src/lib/guild-gamification-sync.ts` (`recalculateGuildsXPForUsersCore`, `recalculateUserGuildsXPAndLevelCore`) consumido por `notice-board-actions.ts` e leitura de `contractProgresses` (`COMPLETED`) em `recalculateGuildXPAndLevelCore`; **`M3`** `src/app/lib/quest-actions.ts:555` invoca `ensureUserContractProgress(session.user.id, validGameId)` (assinatura compatível), `PUT /api/games` (`src/app/api/games/route.ts`) protege jogos compartilhados via `campaignContract.count`, e zero imports de `isRandomizerPlayer`/`RANDOMIZER_PLAYER_EMAILS`/`randomizer-players` nos arquivos M4 (docblock legado em `src/lib/randomizer-players.ts` registrado como nota informativa de M3/M7); **`M5`/`M7`** invariantes de `GameProgress` (`progress_percentage`, `status`, `end_date`, `quest_type`) preservadas e `src/app/lib/xp-engine.ts` (`recalculateUserXPAndLevel`) acionado na conclusão, reversão e limpeza. Todas as 13 linhas do Registro de Execução fechadas como `Concluído`. Tracker de `M4` atualizado para `` `Auditado e corrigido` `` em `docs/audits/MODULOS_E_AUDITORIA.md`. | Nenhuma                        |

---

## Referências

- Manifesto de Módulos: [`docs/audits/MODULOS_E_AUDITORIA.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/MODULOS_E_AUDITORIA.md)
- Schema Prisma: [`prisma/schema.prisma`](file:///c:/Users/mathe/Desktop/gamers-aposentados/prisma/schema.prisma)
- Calibração Impeccable (5 temas): [`.agent/skills/impeccable/reference/project-calibration.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/.agent/skills/impeccable/reference/project-calibration.md)
- Web Design Guidelines: [`.agent/skills/web-design-guidelines/command.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/.agent/skills/web-design-guidelines/command.md)
- Skill global do plano: `audit-plan-unified` (`~/.gemini/config/skills/audit-plan-unified/SKILL.md`)
- Arquivos auditados de M4:
    - [`src/app/(main)/board/page.tsx`](<file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/board/page.tsx>)
    - [`src/app/lib/notice-board-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/notice-board-actions.ts)
    - [`src/services/notice-board-service.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/notice-board-service.ts)
    - [`src/services/notice-board-progression.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/notice-board-progression.ts)
    - [`src/lib/notice-board-utils.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/notice-board-utils.ts)
    - [`src/components/contracts/NoticeBoardMuralClient.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/contracts/NoticeBoardMuralClient.tsx)
