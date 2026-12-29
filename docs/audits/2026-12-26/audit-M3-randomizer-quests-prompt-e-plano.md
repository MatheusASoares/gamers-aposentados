# Plano Unificado de Correções — Módulo M3 (Randomizer, Pausa Ativa & Quests Pessoais)

> **Projeto:** Gamers Aposentados  
> **Módulo:** `M3 — Randomizer, Pausa Ativa & Quests Pessoais`  
> **Data:** 26 de Dezembro de 2026  
> **Formato:** Padrão Unificado por Fase (`12 achados acionáveis + 2 homologações = 14 IDs / 6 fases / 6 prompts consolidados por fase` — nunca 1 prompt por ID)  
> **PDF Editorial:** [`audit-M3-randomizer-quests-prompt-e-plano.pdf`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.pdf) *(16 páginas A4 clicáveis — 1 prompt consolidado por fase + fichas complementares)*  
> **Escopo & Fronteiras:** Auditoria somente leitura restrita aos arquivos do módulo M3: rota `src/app/(main)/randomizer/page.tsx`, 4 APIs (`pools`, `igdb`, `games`, `ai/hltb`), helper direto `src/lib/pools-api.ts`, 7 actions/libs (`pool-actions.ts`, `quest-actions.ts`, `special-game-actions.ts`, `personal-quest-actions.ts`, `quest-validation.ts`, `randomizer-players.ts`, `special-game-permissions.ts`), 14 componentes UI (`src/components/game/*` e `src/components/game/randomizer/*`), modelos Prisma (`Pool`, `PoolEntry`, `PoolStatus`, `Game`, `GameProgress`, `SpecialGameProposal`, `SpecialGameVote`, `ProposalStatus`) e 13 specs M3. Fronteiras explícitas documentadas com **`M0`** (`src/components/ui/game-autocomplete.tsx`), **`M2`** (`getActiveGuild`, `Guild`), **`M4`** (`ensureUserContractProgress`) e **`M5`/`M6`/`M7`** (`GameProgress`, `xp-engine`). Exceção oficial de marca `#bd0df2` (Cyberpunk Neon) preservada no tema `cyberpunk`.

---

## Evidências da Validação Dinâmica & Pré-Diagnóstico Frontend (`2026-12-26`)

### 1. TypeScript & Suíte Playwright M3 (13 specs)
- **`npx tsc --noEmit`:** **PASSOU** (`0` erros).
- **4 specs seguras executadas (30 testes):** **`28 passaram`**, **`2 falharam`**:
  - `tests/pools-api-security.spec.ts`: **12/12 passaram**.
  - `tests/quest-progress-validation.spec.ts`: **8/8 passaram**.
  - `tests/race-conditions-concurrency.spec.ts`: **6/6 passaram**.
  - `tests/ai-hltb-batch.spec.ts`: **2/4 passaram, 2 falharam** (`getByLabel("Email")` / `"Password"` / `"Log in"` em inglês quebrados pela localização PT-BR introduzida em M1).
- **4 specs quebradas no loader ESM do Playwright** (`Error: Cannot find module '.../node_modules/next/server' imported from '.../node_modules/next-auth/lib/env.js'` ao importar Server Actions que chamam `@/auth`; além de `getRandomizerStatus` e `getPastIncompleteGames` agora exigirem sessão):
  - `tests/randomizer-guild-isolation.spec.ts`, `tests/past-incomplete-games-isolation.spec.ts`, `tests/personal-quests-flow.spec.ts`, `tests/game-progress-quest-type-isolation.spec.ts`.
- **5 specs deliberadamente omitidas contra o banco real** por registrarem usuários `@test.com` sem limpeza em `afterEach` e/ou fazerem `upsert` de contas fundadoras reais (`matheus31also@gmail.com`, `lucasedu17gomes@gmail.com`) / `visitor_guest@example.com` órfão (além de usarem seletores EN legados):
  - `tests/randomizer.spec.ts`, `tests/randomizer-igdb-id.spec.ts`, `tests/api-pools-draw.spec.ts`, `tests/quest-eligibility.spec.ts`, `tests/special-game-voting.spec.ts`.

### 2. Pré-Diagnóstico Frontend (`impeccable` dual-agent + `web-design-guidelines` + Playwright Headless)
- **Assessment A (`impeccable critique` independente):** **Heurísticas de Nielsen `19 / 40`** (*Needs Significant Work*) · **Carga Cognitiva `7 / 8` falhas** (*High*).
- **Assessment B (`impeccable detect --json` em `src/app/(main)/randomizer/page.tsx` e `src/components/game`):** `exit 1`, **5 achados reais**:
  - `1 warning` `gradient-text` em `SpecialReleaseBadge.tsx:42` (`bg-clip-text` + `bg-gradient` + `animate-pulse` + `#bd0df2`).
  - `4 advisories` `bounce-easing` empilhados em `RandomizerRollOverlay.tsx:43,57` e `ThemedEmblemIcon.tsx:18,35` (sem `motion-reduce:animate-none`).
- **`web-design-guidelines` (`command.md`):** violações mapeadas por `file:line` nos 14 componentes M3 (foco visível, `type="button"`, `aria-label`, `aria-live`, `aria-hidden`, `transition-all`, `tabular-nums`, `"..."` → `"…"`, `motion-reduce:animate-none`, dropdown sem ARIA/teclado, copy EN/PT-BR mista) + dependência direta `src/components/ui/game-autocomplete.tsx:25,157,180,207` (`text-[11px]`).
- **Playwright Headless Diagnóstico (`1440×900` Desktop e `390×844` Mobile, `cyberpunk`, `theme-medieval`, Roll Overlay e `PersonalQuestHub`, 6 PNGs inspecionados em `MediaResolution: "medium"` + `metrics.json`):**
  - **Overflow horizontal:** **`false`** nas 5 visões (`scrollWidth === innerWidth`). **Imagens quebradas:** **`0`**. **Smoke de interações:** todos passaram.
  - **Bug P0 visual capturado (`m3-randomizer-desktop.png` e `m3-randomizer-medieval-desktop.png`):** `ActivePauseVotingBanner.tsx:100` aplica `lg:flex-row` dentro da coluna esquerda `lg:grid-cols-2`, esmagando capa + título **`Clair Obscur: Expedition 33`** (oculto a `0px` no DOM) e sobrepondo `ACEITAR E INICIAR` / `RECUSAR` sobre a descrição quebrada em 1 palavra por linha.
  - **Vazamento multi-tema capturado (`m3-randomizer-medieval-desktop.png`):** >45 classes `#bd0df2` / `#180026` / `cyan-*` vazando na Taverna Medieval (`SIDE QUEST`, `1/6 SELECTED`, `22H`, `ADD GAMES FIRST`, `ActivePauseVotingBanner`), botão `ROLL THE DICE` **desabilitado** aparecendo dourado/habilitado em `theme-medieval`, e `theme-ascendant` (Lv. 25 Noite de Yharnam) completamente ausente de `RandomizerRollOverlay.tsx` e `ThemedEmblemIcon.tsx`.
  - **Telemetria DOM (`metrics.json`):** `nestedMainCount: 2` em todas as 5 visões (`randomizer/page.tsx:31` renderiza `<main>` dentro de `<main>` do `MainLayout`); `missing_h1_in_main` na visão de Guilda (`RandomizerHeader.tsx:25` usa `<h2>`); **4 controles `< 44px` no Mobile** (`Main Quest (3m)` `40px`, `Side Quest (1m)` `40px`, `Editar seleções` `28×28px`, `Recusar` `38px`) e **1 controle `< 32px` no Desktop** (`Editar seleções` `28×28px`), além de controles sub-44px em estados dinâmicos (`HltbBadge` `26px`, `ActivePauseVotingToast` dismiss `24×24px` / votos `34px`, `PersonalQuestHub` remover `26×26px`, abas mobile quebrando em 3 linhas em `m3-personal-hub-mobile.png` e título de candidato solo em `text-xs`).

---

## Matriz de Prioridade (Clicável)

| Tier | Severidade | Qtd | IDs |
| :--- | :--- | :-: | :--- |
| **TIER S** | Crítica (P0) | 4 | [`C1`](#item-C1), [`C2`](#item-C2), [`C3`](#item-C3), [`UX01`](#item-UX01) |
| **TIER A** | Alta (P1) | 5 | [`A1`](#item-A1), [`A2`](#item-A2), [`A3`](#item-A3), [`UX02`](#item-UX02), [`UX03`](#item-UX03) |
| **TIER B** | Média (P2) | 2 | [`M1`](#item-M1), [`UX04`](#item-UX04) |
| **TIER C** | Baixa (P3) | 1 | [`B1`](#item-B1) |
| **Homologação** | Fechamento | 2 | [`H1`](#item-H1), [`H2`](#item-H2) |

> **Comece por...** **`Fase 01`** (`C1`, `C2`, `C3`) — fecha a exposição não autenticada em `GET /api/games`, IDOR em `getUserPersonalActiveQuests(userId)` e `quest-actions`, RBAC legado/divergência UI×Backend e proteção de `/api/igdb` e `/api/ai/hltb`.

---

## Índice por Fase

### [Fase 01 — Blindagem de APIs, Multi-Tenancy & Proteção de IA (P0)](#fase-01) `Backend / Segurança`
- **`C1`** (TIER S / P0) — Autenticação, paginação e validação em `/api/games` e rate-limit em `/api/igdb`
- **`C2`** (TIER S / P0) — Fechar IDOR em `personal-quest-actions`/`quest-actions` e alinhar RBAC de pools/página
- **`C3`** (TIER S / P0) — Endurecer `/api/ai/hltb` (Zod no array bruto, header `x-goog-api-key`, regex/JSON e `hltb_time: null`)

### [Fase 02 — Concorrência Transacional, Invariantes de Domínio & Performance (P1/P2)](#fase-02) `Domínio / Prisma`
- **`A1`** (TIER A / P1) — Locks `FOR UPDATE` em quests pessoais/propostas, Zod e preservação de invariantes
- **`A2`** (TIER A / P1) — Aleatoriedade criptográfica, revalidação em `executeRoll`/voto, vazamento de e-mail e sanitização de erros
- **`M1`** (TIER B / P2) — Eliminar N+1 de `upsert`, `include: true`, polling em aba oculta e import redundante

### [Fase 03 — Layout Bloqueante, Multi-Tema (5 Mundos) & Ergonomia Dual-Paradigm (P0/P1)](#fase-03) `UI/UX`
- **`UX01`** (TIER S / P0) — Corrigir esmagamento do `ActivePauseVotingBanner`, `<main>` aninhado, `<h1>`, sticky e alvos `44px`
- **`UX02`** (TIER A / P1) — Eliminar >45 vazamentos `#bd0df2`, botão `disabled` dourado, adicionar `theme-ascendant` e zerar `impeccable detect`

### [Fase 04 — Fluxos Críticos de UI, Acessibilidade, Copy PT-BR & Higiene Visual (P0/P2)](#fase-04) `UI/UX`
- **`UX03`** (TIER A / P1) — Substituir `confirm()`, confirmar `Concluir Quest`, animar Roleta Solo e corrigir erros silenciosos/quórum
- **`UX04`** (TIER B / P2) — Unificar copy PT-BR, remover `"Lucas"`, ARIA listbox no dropdown, `prefers-reduced-motion` e higiene `web-design-guidelines`

### [Fase 05 — Reparo da Suíte de Testes M3 & Limpeza de Código Legado (P1/P3)](#fase-05) `Testes / Clean Code`
- **`A3`** (TIER A / P1) — Desacoplar helpers puros para Playwright, atualizar seletores PT-BR e eliminar fixtures em contas reais
- **`B1`** (TIER C / P3) — Remover/alinhar código morto (`GameCard`, `removeEntry`), casts e micro-débitos estruturais

### [Fase 06 — Homologação Integrada, Regressão Visual & Encerramento](#fase-06) `Homologação`
- **`H1`** (Homologação) — `tsc`, lint, build, 13+ specs M3 em `gamers_agent_db` (`delta = 0`), `impeccable detect` e captura final
- **`H2`** (Homologação) — Revisão de fronteiras `M3 ↔ M0/M2/M4/M5/M6/M7`, fechamento do Registro e atualização do Tracker

> 🔗 Ver [Dependências entre Fases e Correções](#dependencias) e [Registro de Execução](#registro).

---

<a id="protocolo"></a>

## Protocolo Comum (`01` a `08` — Válido para Todas as 6 Fases)

- **`01` Escopo restrito:** Ler apenas este protocolo, a seção da **Fase atual** e os arquivos listados nela. Não fazer varredura global do repositório.
- **`02` Aprovação em lote (leitura primeiro):** Primeira resposta **somente em leitura**, trazendo diagnóstico curto dos IDs da Fase, ordem interna de execução, dependências, plano de testes e **todas as dúvidas/decisões da Fase de uma só vez** (rotuladas por ID, ex.: `C1-1`, `C2-1`). Parar e aguardar um único **`"de acordo"`** antes de editar código.
- **`03` Execução sequencial da Fase:** Após aprovação, executar **todos os IDs da Fase atual em sequência** respeitando dependências internas, limitando a intervenção estritamente aos IDs da Fase, corrigindo a causa-raiz e mantendo testes de regressão. Sem alterações paralelas em outros módulos.
- **`04` Padrões do projeto:** Preservar PT-BR nas mensagens ao usuário, exceção oficial `#bd0df2` no tema `cyberpunk`, os 5 mundos temáticos (`project-calibration.md`), Diretriz Responsiva Dual-Paradigm (`4x1` desktop vs `2x2`/tátil mobile), Política Anti-Microtexto (`>= text-xs` / `12px`) e fronteiras com `M0`, `M2`, `M4`, `M5`, `M6` e `M7`.
- **`05` Segurança operacional:** Sem comandos destrutivos, sobrescrita de banco real ou migrations irreversíveis sem confirmação explícita.
- **`06` Validação Visual & Técnica UI/UX (obrigatória nas Fases `03` e `04`):**
  - **Não** invocar `browser_subagent` interativo para essa captura.
  - Executar **Playwright headless** via script em `scratch/` (ou `scripts/visual-capture.mjs` quando aplicável) capturando PNGs estáticos em **Desktop (`1440×900`)** e **Mobile (`390×844`)** antes e depois das edições. Testar primeiro se já existe servidor ativo em `http://127.0.0.1:3000` (`AbortSignal.timeout(3000)`); se precisar subir servidor próprio, usar `next start` quando `.next/BUILD_ID` existir e encerrar a árvore completa no `finally` (`taskkill /PID <pid> /T /F`). Usar fixtures efêmeras isoladas removidas em `finally`.
  - **Verificação obrigatória no "Depois":** re-executar `impeccable detect --json "src/app/(main)/randomizer/page.tsx" "src/components/game"` + checklist `web-design-guidelines` + telemetria DOM (`metrics.json`: `0` overflow horizontal, `0` alvos mobile `< 44×44px` nos controles alterados, hierarquia `h1 → h2 → h3` íntegra, `nestedMainCount === 1`, `0` erros de console).
  - Copiar PNGs finais para o diretório de artifacts e apresentar Artifact Markdown comparativo Antes × Depois, inspecionando visualmente **2 a 4 PNGs-chave do "Depois"** em `MediaResolution: "medium"`.
  - Exceção controlada: se a captura real for inviável por dependência externa ou autenticação indisponível, registrar explicitamente o impedimento + tabela estruturada Antes × Depois + testes automatizados.
- **`07` Entrega & Registro:** Ao concluir a Fase, apresentar resumo antes/depois por ID (com link para o artifact visual quando houver UI/UX), arquivos afetados, testes realmente executados e pendências; registrar as evidências **de cada ID da Fase** na tabela [Registro de Execução](#registro) deste arquivo.
- **`08` 1 chat limpo por Fase, 1 prompt consolidado por Fase (nunca por ID):** Nunca avançar automaticamente para a próxima Fase.

---

<a id="fase-01"></a>

## Fase 01 — Blindagem de APIs, Multi-Tenancy & Proteção de IA (P0)

**IDs:** `C1`, `C2`, `C3` · **Badge:** `Backend / Segurança`  
**Arquivos:** `src/app/api/games/route.ts`, `src/app/api/igdb/route.ts`, `src/app/api/ai/hltb/route.ts`, `src/app/api/pools/route.ts`, `src/lib/pools-api.ts`, `src/app/lib/personal-quest-actions.ts`, `src/app/lib/quest-actions.ts`, `src/app/lib/pool-actions.ts`, `src/lib/special-game-permissions.ts`, `src/lib/randomizer-players.ts`, `src/app/(main)/randomizer/page.tsx`

### Prompt Consolidado da Fase 01 para Copiar

```text
Gamers Aposentados · Fase 01 · C1, C2, C3 · Blindagem de APIs, Multi-Tenancy & Proteção de IA (P0)
Leia docs/audits/2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 01.
Comece somente em leitura: resuma o plano interno (C1 → C2 → C3), os arquivos afetados e confirme comigo em lote as decisões:
- C1-1: Política de GET /api/games: (A) exigir auth() + paginação (take máx. 100) ou (B) exigir auth() + restringir aos jogos relacionados às guildas/usuário?
- C2-1: Em updateQuestProgress/completeQuest/dropQuest: (A) exigir GameProgress pré-existente ou gameId válido em Game (evitando XP arbitrário) ou (B) permitir apenas se o jogo estiver ACTIVE/SUGGESTED para o usuário?
- C2-2: Em randomizer/page.tsx, um GUILD_MASTER sem guilda ativa ou espectador (myIsActive: false) deve: (A) seguir estritamente activeGuild && myIsActive (caindo em PersonalQuestHub) ou (B) manter override visual alinhado ao backend?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. C1: exigir auth() + paginação/projeção em GET /api/games; .catch(() => null) + Zod em DELETE /api/games; ampliar check de uso compartilhado em PUT /api/games (review, wonPools, campaignContract, specialProposals); adicionar rate-limit por usuário + .catch(() => null) + Zod (query 2..100) em POST /api/igdb.
2. C2: exigir auth() em getUserPersonalActiveQuests (remover bypass de userId arbitrário); validar gameId + ownership/estado em updateQuestProgress/completeQuest/dropQuest/joinQuest; remover bypass @test.com em pool-actions.ts e "ADMIN" inexistente em pools-api.ts; validar entries[].userId pertencente à guilda em createUserPool; alinhar canAddGames/isLeader em randomizer/page.tsx.
3. C3: em /api/ai/hltb, aplicar .catch(() => null) + Zod com teto no array bruto (<= 20 antes de deduplicar, <= 6 distintos); mover GEMINI_API_KEY de ?key= na URL para header x-goog-api-key; extrair JSON com regex/brace matching + validar saída do LLM com Zod; restringir prisma.game.updateMany a hltb_time: null.

Critérios de aceite da Fase 01:
- GET /api/games sem sessão retorna 401; POST /api/igdb e /api/ai/hltb rejeitam payload inválido com 400 e aplicam rate-limit/Zod.
- getUserPersonalActiveQuests() não aceita ler dados de terceiros; mutações de quest validam gameId/estado e não usam bypass @test.com.
- GEMINI_API_KEY enviada apenas no header x-goog-api-key; resposta LLM validada por Zod e updateMany limitado a hltb_time: null.
- npx tsc --noEmit e specs seguras (pools-api-security, quest-progress-validation) passam.

Registre as evidências de C1, C2 e C3 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 01

<a id="item-C1"></a>

#### `C1` · TIER S / P0 — Autenticação, paginação e validação em `/api/games` e rate-limit em `/api/igdb`
- **Evidência:** `GET /api/games` (`src/app/api/games/route.ts:37-52`) não exige `auth()` nem paginação (enumeração completa da tabela `games`). `DELETE /api/games` (`:154-160`) faz `request.json()` sem `.catch()` nem Zod. `PUT /api/games` (`:119-134`) checa apenas `gameProgress` e `poolEntry` de terceiros, ignorando `review`, `wonPools`, `campaignContract` e `specialProposals`. `POST /api/igdb` (`src/app/api/igdb/route.ts:12-17`) não tem rate-limit por usuário, `.catch()` nem validação de tipo/tamanho de `query`.
- **Arquivos:** `src/app/api/games/route.ts`, `src/app/api/igdb/route.ts`
- **Critério de aceite:** Todas as rotas exigem sessão (`401`), validam payload com Zod (`400`), paginam `GET /api/games`, protegem jogos compartilhados em `PUT` e limitam chamadas por usuário em `POST /api/igdb`.

<a id="item-C2"></a>

#### `C2` · TIER S / P0 — Fechar IDOR em `personal-quest-actions`/`quest-actions` e alinhar RBAC de pools/página
- **Evidência:** `getUserPersonalActiveQuests(userId?)` (`src/app/lib/personal-quest-actions.ts:35-43`) é uma Server Action `"use server"` que aceita qualquer `userId` sem exigir `auth()`. `updateQuestProgress`/`completeQuest`/`dropQuest`/`joinQuest` (`src/app/lib/quest-actions.ts`) não validam se `gameId` existe nem se há ownership/estado legítimo antes de `upsert` (risco de XP artificial). `pool-actions.ts:209,447` ainda contém bypass `@test.com`; `pools-api.ts:140,217` referencia role `"ADMIN"` inexistente no enum `GuildRole` e `createUserPool` não valida se `entries[].userId` pertence à guilda; `randomizer/page.tsx:21-28` concede `canAddGames`/`isLeader` a `GUILD_MASTER` mesmo sem guilda ativa ou como espectador.
- **Arquivos:** `src/app/lib/personal-quest-actions.ts`, `src/app/lib/quest-actions.ts`, `src/app/lib/pool-actions.ts`, `src/lib/pools-api.ts`, `src/app/(main)/randomizer/page.tsx`, `src/lib/special-game-permissions.ts`
- **Critério de aceite:** Zero IDOR entre usuários/guildas; Server Actions usam `session.user.id` ou RBAC DB-first; `canAddGames`/`isLeader` da página espelham exatamente a autorização do servidor.

<a id="item-C3"></a>

#### `C3` · TIER S / P0 — Endurecer `/api/ai/hltb` (Zod no array bruto, header `x-goog-api-key`, parsing JSON seguro)
- **Evidência:** `src/app/api/ai/hltb/route.ts:17-56` não limita `titles.length` antes da deduplicação (permite array gigante causando DoS de CPU/DB) e não trata JSON malformado com `.catch()`. Linha `:148` envia `GEMINI_API_KEY` na query string (`?key=${apiKey}`) em vez do header `x-goog-api-key`. Linha `:204` remove cercas markdown de forma frágil sem extrair bloco JSON nem validar saída com Zod. Linhas `:231-244` fazem `updateMany` sem exigir `hltb_time: null`.
- **Arquivos:** `src/app/api/ai/hltb/route.ts`
- **Critério de aceite:** Payload bruto limitado por Zod (`<= 20` itens, `<= 6` distintos), chave enviada exclusivamente em header `x-goog-api-key`, JSON da IA extraído/validado com Zod e cache no DB só preenchido quando `hltb_time: null`.

---

<a id="fase-02"></a>

## Fase 02 — Concorrência Transacional, Invariantes de Domínio & Performance (P1/P2)

**IDs:** `A1`, `A2`, `M1` · **Badge:** `Domínio / Prisma`  
**Arquivos:** `src/app/lib/personal-quest-actions.ts`, `src/app/lib/quest-actions.ts`, `src/app/lib/pool-actions.ts`, `src/app/lib/special-game-actions.ts`, `src/lib/quest-validation.ts`, `src/components/game/RandomizerClient.tsx`, `src/app/(main)/randomizer/page.tsx`

### Prompt Consolidado da Fase 02 para Copiar

```text
Gamers Aposentados · Fase 02 · A1, A2, M1 · Concorrência, Invariantes de Domínio & Performance
Leia docs/audits/2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 02.
Comece somente em leitura: resuma o plano interno (A1 → A2 → M1), os arquivos afetados e confirme comigo em lote as decisões:
- A2-1: Regra de quórum/rejeição em Pausa Ativa para guildas com 3+ membros: (A) maioria simples (mín. 2) para aprovar e maioria para rejeitar ou (B) manter 1 veto rejeita imediatamente + mín. 2 aprovações (ajustando a copy na UI)?
- A2-2: Em insertSpecialGame (pool-actions.ts:843), quando já existir pool OPEN: (A) criar pool fechada dedicada is_special: true preservando o pote aberto (igual a voteSpecialGameProposal) ou (B) encerrar o pote aberto?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. A1: aplicar SELECT id FROM users WHERE id = ${userId} FOR UPDATE em setPersonalActiveQuest, rollPersonalQuest, resumeDroppedQuest e joinQuest; bloquear reativação de COMPLETED e zerar progress_percentage ao reativar DROPPED em personal-quest-actions.ts; validar PersonalGameInput com Zod (isValidScreenshotUrl, 2..4 candidatos únicos); mover getActiveGuild() para fora da $transaction em joinQuest e checar slot ocupado; envolver cancelSpecialGameProposal em $transaction + FOR UPDATE; travar guilds FOR UPDATE em voteSpecialGameProposal antes de lastPool/specialPool; validar ONLY_MAIN em insertSpecialGame e proposeSpecialGame; match case-insensitive e validação de imageUrl em saveSelections.
2. A2: trocar Math.random() por crypto.randomInt(0, length) em pool-actions.ts e personal-quest-actions.ts; revalidar quest_mode e elegibilidade dentro de executeRoll e voteSpecialGameProposal; remover email do retorno de proposeSpecialGame e checar elegibilidade também por igdbId/nome; resetar progress_percentage: 0 ao reativar DROPPED em voteSpecialGameProposal; sanitizar erros Prisma/servidor retornados ao cliente.
3. M1: substituir loops N+1 de gameProgress.upsert por createMany({ skipDuplicates: true }) + updateMany em voteSpecialGameProposal e insertSpecialGame; buscar activeUserIds 1 vez fora do loop em saveSelections; usar select mínimo em getRandomizerStatus e voteSpecialGameProposal; paralelizar (Promise.all) loadPool, pausar polling de 15s quando document.hidden e proteger troca MAIN/SIDE contra race condition; remover import estático redundante de PersonalQuestHub em RandomizerClient.tsx.

Critérios de aceite da Fase 02:
- Concorrência em quests pessoais, cancelamento e votação de Pausa Ativa protegida por FOR UPDATE.
- Sorteios usam crypto.randomInt; zero vazamento de e-mail ou erro interno Prisma nas respostas.
- Sem loops N+1 de upsert, sem polling com aba oculta e sem resposta atrasada sobrescrevendo aba atual.
- npx tsc --noEmit e tests/race-conditions-concurrency.spec.ts passam.

Registre as evidências de A1, A2 e M1 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 02

<a id="item-A1"></a>

#### `A1` · TIER A / P1 — Locks pessimistas `FOR UPDATE`, Zod em quests pessoais e invariantes de domínio
- **Evidência:** `setPersonalActiveQuest` (`personal-quest-actions.ts:110`), `rollPersonalQuest` (`:210`), `resumeDroppedQuest` (`quest-actions.ts:390`) e `joinQuest` (`:303`) não travam a linha do usuário (`FOR UPDATE`), permitindo ativar 2 quests simultâneas na mesma categoria. `personal-quest-actions.ts` não valida URLs/campos com Zod, permite reativar jogos `COMPLETED` e não zera `progress_percentage` ao reativar `DROPPED`. `joinQuest` chama `getActiveGuild()` dentro de `$transaction` e não checa slot ocupado. `cancelSpecialGameProposal` (`special-game-actions.ts:456-483`) não usa transação/lock. `voteSpecialGameProposal` (`:287-412`) checa `lastPool` e cria `specialPool` sem lock na guilda. `insertSpecialGame` e `proposeSpecialGame` não respeitam `quest_mode === "ONLY_MAIN"`. `saveSelections` usa match case-sensitive por título e não valida `imageUrl`.
- **Arquivos:** `src/app/lib/personal-quest-actions.ts`, `src/app/lib/quest-actions.ts`, `src/app/lib/pool-actions.ts`, `src/app/lib/special-game-actions.ts`, `src/lib/quest-validation.ts`
- **Critério de aceite:** Zero TOCTOU na ativação/cancelamento/votação; payloads validados por Zod; `ONLY_MAIN` e `COMPLETED` estritamente bloqueados.

<a id="item-A2"></a>

#### `A2` · TIER A / P1 — Aleatoriedade CSPRNG, revalidação transacional e sanitização de dados/erros
- **Evidência:** `executeRoll` (`pool-actions.ts:465`) e `rollPersonalQuest` (`personal-quest-actions.ts:231`) usam `Math.random()` em vez de `crypto.randomInt`. `executeRoll` e `voteSpecialGameProposal` não revalidam `quest_mode`/elegibilidade dentro da transação. `proposeSpecialGame` (`special-game-actions.ts:154-160`) retorna `email` do proponente/votantes ao cliente e só checa elegibilidade quando `game.id` é enviado (ignorando `igdbId`/`nome`). `voteSpecialGameProposal` não zera `progress_percentage: 0` ao reativar jogo `DROPPED`. `pool-actions.ts` e `quest-actions.ts` concatenam `error.message` bruto do Prisma no retorno ao cliente.
- **Arquivos:** `src/app/lib/pool-actions.ts`, `src/app/lib/personal-quest-actions.ts`, `src/app/lib/special-game-actions.ts`, `src/app/lib/quest-actions.ts`
- **Critério de aceite:** Sorteios criptográficos; zero e-mail ou erro técnico bruto vazando ao cliente; elegibilidade consistente por `id`, `igdbId` ou `title`.

<a id="item-M1"></a>

#### `M1` · TIER B / P2 — Eliminar N+1 de `upsert`, overfetching Prisma e polling/race no cliente
- **Evidência:** `voteSpecialGameProposal` e `insertSpecialGame` executam `gameProgress.upsert` em loop por membro. `saveSelections` consulta `guildMember` dentro do loop de jogos via `validateGameEligibilityForPool`. `getRandomizerStatus` (`quest-actions.ts:276`) e `voteSpecialGameProposal` usam `include: { user: true }` / `include: { proposer: true }` sem `select`. `RandomizerClient.tsx` carrega pool, status e propostas em série (`loadPool`), mantém polling de 15s mesmo em aba oculta (`document.hidden`), não descarta resposta atrasada ao alternar `MAIN`/`SIDE` e importa estaticamente `PersonalQuestHub` (`:18`) mesmo quando `page.tsx` já separa os fluxos.
- **Arquivos:** `src/app/lib/special-game-actions.ts`, `src/app/lib/pool-actions.ts`, `src/app/lib/quest-actions.ts`, `src/components/game/RandomizerClient.tsx`
- **Critério de aceite:** Batch `createMany` + `updateMany` nos loops; `select` mínimo no Prisma; `Promise.all` + pausa em `visibilitychange` + token/sequence guard na troca de aba.

---

<a id="fase-03"></a>

## Fase 03 — Layout Bloqueante, Multi-Tema (5 Mundos) & Ergonomia Dual-Paradigm (P0/P1)

**IDs:** `UX01`, `UX02` · **Badge:** `UI/UX · Antes/Depois Playwright`  
**Arquivos:** `src/app/(main)/randomizer/page.tsx`, `src/components/game/ActivePauseVotingBanner.tsx`, `src/components/game/ActivePauseVotingToast.tsx`, `src/components/game/HltbBadge.tsx`, `src/components/game/SpecialReleaseBadge.tsx`, `src/components/game/PersonalQuestHub.tsx`, `src/components/game/RandomizerClient.tsx`, `src/components/game/randomizer/RandomizerHeader.tsx`, `src/components/game/randomizer/RandomizerNominations.tsx`, `src/components/game/randomizer/RandomizerSpecialGameCard.tsx`, `src/components/game/randomizer/RandomizerDisplayBox.tsx`, `src/components/game/randomizer/RandomizerRollOverlay.tsx`, `src/components/game/randomizer/ThemedEmblemIcon.tsx`

### Prompt Consolidado da Fase 03 para Copiar

```text
Gamers Aposentados · Fase 03 · UX01, UX02 · Layout Bloqueante, Multi-Tema & Ergonomia (P0/P1)
Leia docs/audits/2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 03.
Comece somente em leitura: resuma o plano interno (UX01 → UX02), os arquivos afetados e confirme comigo em lote as decisões:
- UX01-1: No Mobile (390×844), como facilitar acesso ao sorteio sem rolar ~2000px: (A) faixa compacta sticky no rodapé com status + botão Girar Roleta ou (B) resumo compacto no topo acima das indicações quando o pote estiver completo?
- UX02-1: Em RandomizerRollOverlay e ThemedEmblemIcon para theme-ascendant (Noite de Yharnam): (A) paleta carmesim #e11d48/#9f1239, Cinzel e ícone gótico (cálice/lua) ou (B) ícone minimalista com borda carmesim?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. UX01: corrigir esmagamento de ActivePauseVotingBanner.tsx:100 (trocar lg:flex-row por container query @xl:flex-row ou empilhamento vertical na coluna lg:grid-cols-2); trocar <main> aninhado em randomizer/page.tsx:31 por <section>; promover RandomizerHeader.tsx:25 (h2 → h1) e RandomizerSpecialGameCard.tsx:86 (span → h3); adicionar lg:sticky lg:top-24 e altura responsiva em RandomizerDisplayBox; ajustar abas mobile de PersonalQuestHub (grid-cols-2 w-full) e título solo (text-xs → text-sm font-bold); elevar todos os controles < 44×44px no Mobile e < 32px no Desktop.
2. UX02: migrar >45 classes hardcoded #bd0df2/#180026/cyan-* para tokens semânticos (text-theme-primary, bg-theme-primary/20, border-theme-primary/50, var(--theme-glow), text-theme-secondary) preservando #bd0df2 no tema cyberpunk; corrigir botão disabled dourado em theme-medieval (.no-theme/especificidade); adicionar theme-ascendant em RandomizerRollOverlay e ThemedEmblemIcon + rounded-none/sombra dura em theme-pixel; sincronizar equippedTheme com DOM/provider; zerar os 5 achados de impeccable detect (gradient-text em SpecialReleaseBadge:42 e 4 animate-bounce empilhados).

Validação UI/UX (Regra 06): Playwright headless Antes/Depois (1440×900 + 390×844, cyberpunk, theme-medieval, theme-ascendant e PersonalQuestHub), re-executar impeccable detect --json + checklist web-design-guidelines + telemetria DOM (metrics.json) e inspecionar 2–4 PNGs do "Depois" em MediaResolution "medium".

Critérios de aceite da Fase 03:
- ActivePauseVotingBanner exibe capa, título "Clair Obscur: Expedition 33" e botões sem sobreposição em 1440×900 e 390×844.
- nestedMainCount === 1, hierarquia h1 → h2 → h3 íntegra, 0 alvos < 44px no Mobile e 0 < 32px no Desktop.
- 0 vazamento #bd0df2 em theme-medieval/theme-ascendant, Roll Overlay com 5 mundos e botão disabled visualmente desabilitado.
- impeccable detect --json retorna 0 achados primários e 0 advisories em randomizer/page.tsx e src/components/game.

Registre as evidências de UX01 e UX02 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 03

<a id="item-UX01"></a>

#### `UX01` · TIER S / P0 — Esmagamento de `ActivePauseVotingBanner`, `<main>` aninhado, `<h1>` e alvos `44px`
- **Evidência:** Capturas `m3-randomizer-desktop.png` e `m3-randomizer-medieval-desktop.png` confirmaram que `ActivePauseVotingBanner.tsx:100` usa `lg:flex-row` dentro da coluna `lg:grid-cols-2`, ocultando o título `Clair Obscur: Expedition 33` a `0px` e sobrepondo `ACEITAR E INICIAR` / `RECUSAR` sobre a descrição quebrada em 1 palavra por linha. Telemetria `metrics.json` apontou `nestedMainCount: 2` (`randomizer/page.tsx:31`), `missing_h1_in_main` (`RandomizerHeader.tsx:25` é `<h2>`), `4` controles `< 44px` no Mobile (`Main Quest (3m)` `40px`, `Side Quest (1m)` `40px`, `Editar seleções` `28×28px`, `Recusar` `38px`), `1` `< 32px` no Desktop (`28×28px`), mais controles dinâmicos sub-44px (`HltbBadge` `26px`, `ActivePauseVotingToast` `24px`/`34px`, `PersonalQuestHub` remover `26px`, abas mobile quebrando em 3 linhas em `m3-personal-hub-mobile.png` e título solo `text-xs` em `:557`).
- **Arquivos:** `src/app/(main)/randomizer/page.tsx`, `src/components/game/ActivePauseVotingBanner.tsx`, `src/components/game/ActivePauseVotingToast.tsx`, `src/components/game/HltbBadge.tsx`, `src/components/game/PersonalQuestHub.tsx`, `src/components/game/randomizer/RandomizerHeader.tsx`, `src/components/game/randomizer/RandomizerNominations.tsx`, `src/components/game/randomizer/RandomizerSpecialGameCard.tsx`, `src/components/game/randomizer/RandomizerDisplayBox.tsx`
- **Critério de aceite:** Zero colisão/sobreposição no banner, `nestedMainCount === 1`, `h1` presente, `0` alvos `< 44px` mobile / `< 32px` desktop e `text-sm` mínimo em títulos.

<a id="item-UX02"></a>

#### `UX02` · TIER A / P1 — Coesão Multi-Tema (5 Mundos), `theme-ascendant` e `impeccable detect` limpo
- **Evidência:** `m3-randomizer-medieval-desktop.png` exibiu vazamento severo de `#bd0df2` / `#180026` / `cyan-*` em 9 arquivos M3 e o botão `ROLL THE DICE` **desabilitado** renderizado em dourado/habilitado. O tema Lv. 25 `theme-ascendant` (`theme-darksouls`) não existe em `RandomizerRollOverlay.tsx` nem em `ThemedEmblemIcon.tsx` (cai no fallback Cyberpunk `"NETRUNNER PROTOCOL"`). `equippedTheme` é lido de `useSession()` (`RandomizerClient.tsx:44`) podendo divergir do tema ativo no DOM. `impeccable detect --json` apontou `1 warning` (`gradient-text` em `SpecialReleaseBadge.tsx:42`) + `4 advisories` (`bounce-easing` empilhados em `RandomizerRollOverlay.tsx:43,57` e `ThemedEmblemIcon.tsx:18,35`).
- **Arquivos:** `src/components/game/randomizer/*`, `src/components/game/ActivePauseVotingBanner.tsx`, `src/components/game/ActivePauseVotingToast.tsx`, `src/components/game/HltbBadge.tsx`, `src/components/game/SpecialReleaseBadge.tsx`, `src/components/game/PersonalQuestHub.tsx`, `src/components/game/RandomizerClient.tsx`
- **Critério de aceite:** Todos os 5 temas respeitam seus tokens CSS sem vazamento `#bd0df2`, botão `disabled` claramente inativo nos 5 mundos, `theme-ascendant` completo no Roll Overlay e `impeccable detect --json` retornando `0` achados/advisories.

---

<a id="fase-04"></a>

## Fase 04 — Fluxos Críticos de UI, Acessibilidade, Copy PT-BR & Higiene Visual (P0/P2)

**IDs:** `UX03`, `UX04` · **Badge:** `UI/UX · Antes/Depois Playwright`  
**Arquivos:** `src/components/game/RandomizerClient.tsx`, `src/components/game/PersonalQuestHub.tsx`, `src/components/game/ActivePauseVotingBanner.tsx`, `src/components/game/ActivePauseVotingToast.tsx`, `src/components/game/HltbBadge.tsx`, `src/components/game/SpecialReleaseBadge.tsx`, `src/components/game/randomizer/RandomizerHeader.tsx`, `src/components/game/randomizer/RandomizerNominations.tsx`, `src/components/game/randomizer/RandomizerSpecialGameCard.tsx`, `src/components/game/randomizer/RandomizerDisplayBox.tsx`, `src/components/game/randomizer/RandomizerRollOverlay.tsx`, `src/app/(main)/randomizer/page.tsx` *(+ fronteira opcional `M0`: `src/components/ui/game-autocomplete.tsx`)*

### Prompt Consolidado da Fase 04 para Copiar

```text
Gamers Aposentados · Fase 04 · UX03, UX04 · Fluxos Críticos, A11y, Copy PT-BR & Higiene Visual
Leia docs/audits/2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 04.
Comece somente em leitura: resuma o plano interno (UX03 → UX04), os arquivos afetados e confirme comigo em lote as decisões:
- UX03-1: Botão Testar 🎲 em RandomizerDisplayBox: (A) demover para link/botão discreto secundário abaixo do card (sem competir com Girar Roleta, com Escape para sair) ou (B) remover completamente do Randomizer?
- UX03-2: Na Roleta Solo (PersonalQuestHub), prefere: (A) reutilizar o RandomizerRollOverlay temático da Guilda ou (B) highlight sequencial nos cards dos 2–4 candidatos?
- UX04-1: Incluir o polimento da fronteira compartilhada src/components/ui/game-autocomplete.tsx (text-[11px] → text-xs, aria-label, role="listbox", "…") nesta fase (A) ou deferir para M0 (B)?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. UX03: trocar window.confirm() no Sorteio de Emergência por <Dialog> temático com resumo de presentes/ausentes; adicionar <Dialog> de confirmação + isCompleting/spinner em "Concluir Quest (100%)"; dar animação visual real à Roleta Solo; adicionar estado de erro + "Tentar novamente" em loadPool; exibir erro inline em ActivePauseVotingToast; mostrar pill "Você já votou ✓" em ActivePauseVotingBanner; exibir quórum real em guildas >2 membros; suprimir ActivePauseVotingToast em /randomizer quando o banner já estiver visível.
2. UX04: unificar copy PT-BR em toda a superfície M3 ("O Grande Sorteador", "Pote de Indicações", "Escolhas de {name}", "+ Adicionar Jogo", "Girar Roleta", "Tempo médio (HLTB)", "3 meses"/"1 mês", "do seu backlog", "Jogador", fallback seguro para otherUserName e remover "Lucas" hardcoded); substituir dropdown customizado de RandomizerSpecialGameCard por listbox ARIA com focus-visible:ring-2 e Arrow/Escape; adicionar role="dialog"/aria-modal/aria-live="off"/Escape em RandomizerRollOverlay; role="status"/aria-live="polite" nos alertas, role="progressbar" no progresso solo, aria-label, type="button", aria-hidden="true", alt="" no fundo desfocado, motion-reduce:animate-none, trocar transition-all, tabular-nums, min-w-0, "…", overscroll-contain e text-balance.

Validação UI/UX (Regra 06): Playwright headless Antes/Depois (1440×900 + 390×844), impeccable detect --json + checklist web-design-guidelines + metrics.json e inspeção visual de 2–4 PNGs do "Depois" em MediaResolution "medium".

Critérios de aceite da Fase 04:
- Zero window.confirm() nativo, confirmação e loading em Concluir Quest (100%), Roleta Solo animada e sem erros silenciosos.
- Copy 100% PT-BR consistente sem "Lucas" ou "undefined's Choices".
- Dropdown, Roll Overlay, alertas e progresso com semântica ARIA completa, foco visível e suporte a prefers-reduced-motion.
- impeccable detect --json limpo e npx tsc --noEmit passando.

Registre as evidências de UX03 e UX04 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 04

<a id="item-UX03"></a>

#### `UX03` · TIER A / P1 — Fluxos críticos: `window.confirm()`, `Concluir Quest`, Roleta Solo e erros silenciosos
- **Evidência:** `RandomizerClient.tsx:397-403` usa `window.confirm()` nativo no Sorteio de Emergência. `PersonalQuestHub.tsx:221-233,420-427` executa `"Concluir Quest (100%)"` sem confirmação nem `isCompleting`/disabled. `PersonalQuestHub.tsx:161-189` roda `setInterval` de 2,4s sem atualizar estado visual. `loadPool` (`RandomizerClient.tsx:167-169`) e `ActivePauseVotingToast.tsx:38-50` engolem erros silenciosamente. `ActivePauseVotingBanner.tsx:84,169-207` fixa quórum `2/2` e deixa ações vazias após votar. Toast duplica o banner já aberto em `/randomizer`.
- **Arquivos:** `src/components/game/RandomizerClient.tsx`, `src/components/game/PersonalQuestHub.tsx`, `src/components/game/ActivePauseVotingBanner.tsx`, `src/components/game/ActivePauseVotingToast.tsx`, `src/components/game/randomizer/RandomizerDisplayBox.tsx`, `src/components/game/randomizer/RandomizerSpecialGameCard.tsx`
- **Critério de aceite:** Diálogos `<Dialog>` seguros para Emergência e Conclusão; Roleta Solo com animação real; estados de erro recuperáveis; quórum real e feedback pós-voto claros.

<a id="item-UX04"></a>

#### `UX04` · TIER B / P2 — Copy PT-BR unificada, ARIA listbox, `prefers-reduced-motion` e higiene `web-design-guidelines`
- **Evidência:** Mistura EN/PT-BR em `RandomizerHeader`, `RandomizerNominations`, `RandomizerDisplayBox`, `RandomizerRollOverlay`, `SpecialReleaseBadge`, `HltbBadge` e `randomizer/page.tsx:11,36,41` (`"da sua backlog"`, `"Player"`). Nome hardcoded `"Lucas"` em `ActivePauseVotingToast.tsx:104`; risco de `"undefined's Choices"` em `RandomizerNominations.tsx:289`. Dropdown customizado (`RandomizerSpecialGameCard.tsx:206-255`) sem ARIA/teclado e com `outline-hidden`. `RandomizerRollOverlay` sem `role="dialog"`, `aria-modal`, `aria-live="off"` nem `Escape`. Ausência generalizada de `motion-reduce:animate-none`, `role="status"`, `aria-hidden="true"`, `aria-label`, `type="button"`, `tabular-nums`, `min-w-0`, `"…"` e uso de `transition-all`. Fronteira `M0`: `game-autocomplete.tsx:25,157,180,207` (`text-[11px]`).
- **Arquivos:** Todos os 13 componentes UI ativos de M3, `src/app/(main)/randomizer/page.tsx` *(+ opcional `src/components/ui/game-autocomplete.tsx`)*
- **Critério de aceite:** Copy 100% PT-BR coesa; semântica ARIA, teclado, foco visível e `prefers-reduced-motion` em todos os fluxos; zero `transition-all` e zero `"..."` residuais.

---

<a id="fase-05"></a>

## Fase 05 — Reparo da Suíte de Testes M3 & Limpeza de Código Legado (P1/P3)

**IDs:** `A3`, `B1` · **Badge:** `Testes / Clean Code`  
**Arquivos:** `tests/randomizer*.spec.ts`, `tests/api-pools-draw.spec.ts`, `tests/special-game-voting.spec.ts`, `tests/personal-quests-flow.spec.ts`, `tests/game-progress-quest-type-isolation.spec.ts`, `tests/quest-eligibility.spec.ts`, `tests/ai-hltb-batch.spec.ts`, `tests/past-incomplete-games-isolation.spec.ts`, `src/components/game/GameCard.tsx`, `src/app/lib/pool-actions.ts`, `src/app/lib/special-game-actions.ts`, `src/components/game/randomizer/RandomizerHeader.tsx`, `src/components/game/randomizer/RandomizerSpecialGameCard.tsx`, `src/lib/randomizer-players.ts`

### Prompt Consolidado da Fase 05 para Copiar

```text
Gamers Aposentados · Fase 05 · A3, B1 · Reparo da Suíte de Testes M3 & Limpeza de Código Legado
Leia docs/audits/2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 05.
Comece somente em leitura: resuma o plano interno (A3 → B1), os arquivos afetados e confirme comigo em lote a decisão:
- B1-1: src/components/game/GameCard.tsx e removeEntry (pool-actions.ts:327): se confirmados sem consumidores ativos no repositório, prefere (A) remover código morto ou (B) manter higienizado/traduzido?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. A3: desacoplar lógica pura/DB das Server Actions com @/auth (ex.: src/lib/randomizer-status-core.ts, src/lib/past-incomplete-games-core.ts, src/lib/personal-quests-core.ts) para destravar as 4 specs quebradas por next/server no Playwright; atualizar seletores EN → PT-BR em ai-hltb-batch.spec.ts e nas 4 specs E2E; remover upsert de contas fundadoras reais e visitor_guest@example.com órfão, garantindo fixtures efêmeras com cleanup em finally/afterAll (delta = 0); adicionar testes de regressão cobrindo C1–C3, A1–A2 e UX01–UX04.
2. B1: executar decisão B1-1 para GameCard.tsx e removeEntry; remover cast as unknown as SpecialProposalDTO[] em special-game-actions.ts:535; unificar os 2 <div> idênticos do indicador deslizante em RandomizerHeader.tsx:42-55; trocar o reset durante render (prevQuestType) em RandomizerSpecialGameCard.tsx:50-58 por key={questType} no pai; reduzir/documentar helpers legados em randomizer-players.ts preservando compatibilidade com módulos ainda não auditados.

Critérios de aceite da Fase 05:
- Todas as 13+ specs M3 executam sem erro de loader next/server e sem depender de contas fundadoras reais.
- Snapshot das tabelas do banco isolado após execução mostra delta = 0.
- Casts inseguros e duplicações estruturais removidos; npx tsc --noEmit passando.

Registre as evidências de A3 e B1 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 05

<a id="item-A3"></a>

#### `A3` · TIER A / P1 — Desacoplar cores puros para Playwright, atualizar seletores PT-BR e isolar fixtures
- **Evidência:** 4 specs quebram no loader ESM (`next/server` via `next-auth/lib/env.js`); `ai-hltb-batch.spec.ts` e 4 specs E2E usam labels EN antigos (`"Email"`, `"Password"`, `"Log in"`); 5 specs fazem `upsert` de `matheus31also@gmail.com` / `lucasedu17gomes@gmail.com`, deixam `visitor_guest@example.com` órfão ou criam usuários `@test.com` sem cleanup.
- **Arquivos:** `tests/*` listados em M3, novos helpers `src/lib/*-core.ts` (chamados pelas Server Actions existentes)
- **Critério de aceite:** 100% das specs M3 rodam de forma isolada, sem mutar contas reais, com `delta = 0` e cobertura de regressão para `C1`–`C3`, `A1`–`A2` e `UX01`–`UX04`.

<a id="item-B1"></a>

#### `B1` · TIER C / P3 — Limpeza de código morto, casts inseguros e micro-débitos estruturais
- **Evidência:** `GameCard.tsx` usa estilo legado shadcn com enums crus (`ACTIVE`/`COMPLETED`/`DROPPED`) e ícones invertidos (`🛡️ Main`/`⚔️ Side`). `removeEntry` (`pool-actions.ts:327`) potencialmente sem consumidores. Cast `as unknown as SpecialProposalDTO[]` em `special-game-actions.ts:535`. 2 `<div>` idênticos empilhados no pill de `RandomizerHeader.tsx:42-55`. Reset de 4 estados durante render (`prevQuestType`) em `RandomizerSpecialGameCard.tsx:50-58`. Helpers legados em `randomizer-players.ts`.
- **Arquivos:** `src/components/game/GameCard.tsx`, `src/app/lib/pool-actions.ts`, `src/app/lib/special-game-actions.ts`, `src/components/game/randomizer/RandomizerHeader.tsx`, `src/components/game/randomizer/RandomizerSpecialGameCard.tsx`, `src/lib/randomizer-players.ts`
- **Critério de aceite:** Zero casts `as unknown as` evitáveis, código morto tratado conforme decisão `B1-1` e `key={questType}` simplificando `RandomizerSpecialGameCard`.

---

<a id="fase-06"></a>

## Fase 06 — Homologação Integrada, Regressão Visual & Encerramento

**IDs:** `H1`, `H2` · **Badge:** `Homologação`  
**Arquivos:** Todas as 13+ specs de M3, `docs/audits/2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.md`, `docs/audits/MODULOS_E_AUDITORIA.md`

### Prompt Consolidado da Fase 06 para Copiar

```text
Gamers Aposentados · Fase 06 · H1, H2 · Homologação Integrada, Regressão Visual & Encerramento
Leia docs/audits/2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 06.
Comece somente em leitura: confirme que C1–C3, A1–A3, M1, UX01–UX04 e B1 estão registrados no Registro de Execução e apresente o checklist final de homologação. Aguarde meu "de acordo" antes de rodar o fechamento.

Após aprovação:
1. H1: execute npx tsc --noEmit, npm run lint (ou eslint focado), npx next build --webpack, 100% das specs M3 contra gamers_agent_db (delta = 0 nas tabelas), impeccable detect --json "src/app/(main)/randomizer/page.tsx" "src/components/game" e captura visual final Playwright headless (1440×900 + 390×844 em cyberpunk, theme-medieval, theme-ascendant e PersonalQuestHub), inspecionando 2–4 PNGs em MediaResolution "medium".
2. H2: confira os contratos nas fronteiras M3 ↔ M0/M2/M4/M5/M6/M7, feche o Registro de Execução (H1 e H2) e atualize o status de M3 para "Auditado e corrigido" em docs/audits/MODULOS_E_AUDITORIA.md.

Critérios de aceite da Fase 06:
- Build, TypeScript, Lint e todas as specs M3 verdes (delta = 0 no banco isolado).
- impeccable detect --json com 0 achados primários e 0 advisories em randomizer/page.tsx e src/components/game.
- Telemetria final confirma 0 overflow, nestedMainCount === 1, h1 presente, 0 alvos < 44px no Mobile e 0 vazamentos nos temas alternativos.
- Tracker de M3 atualizado para "Auditado e corrigido" em MODULOS_E_AUDITORIA.md.

Registre as evidências de H1 e H2 no Registro de Execução do plano unificado. Fim do ciclo de M3.
```

### Fichas Detalhadas da Fase 06

<a id="item-H1"></a>

#### `H1` · Homologação — Regressão automatizada, `impeccable detect` e captura final multi-tema
- **Escopo:** `npx tsc --noEmit`, lint, `npx next build --webpack`, 100% das specs M3 em `gamers_agent_db` (`delta = 0`), `impeccable detect --json` limpo e captura Playwright headless final (`cyberpunk`, `theme-medieval`, `theme-ascendant` e `PersonalQuestHub`).
- **Critério de aceite:** 100% dos checks verdes sem regressão visual ou funcional.

<a id="item-H2"></a>

#### `H2` · Homologação — Fronteiras `M3 ↔ M0/M2/M4/M5/M6/M7` e fechamento do Tracker
- **Escopo:** Revisar contratos exportados/consumidos nas fronteiras, concluir as 14 linhas do Registro de Execução e atualizar `M3` para `` `Auditado e corrigido` `` em `docs/audits/MODULOS_E_AUDITORIA.md`.
- **Critério de aceite:** Documentação, Tracker e evidências sincronizados.

---

<a id="dependencias"></a>

## Dependências entre Fases e Correções

- **Fase 01 (`C1` → `C2` → `C3`) antes de tudo:** Blinda superfícies expostas (`/api/games`, `/api/igdb`, `/api/ai/hltb`), fecha IDOR em `personal-quest-actions`/`quest-actions` e alinha `canAddGames`/`isLeader` antes de alterar locks ou UI.
- **Fase 02 (`A1` → `A2` → `M1`):** Depende da autorização/validação estabilizada na Fase 01 para aplicar `FOR UPDATE`, `crypto.randomInt`, sanitização de erros e batch `createMany`/`updateMany` sem conflito.
- **Fase 03 (`UX01` → `UX02`):** Corrige estrutura/camadas (`ActivePauseVotingBanner`, `<main>` aninhado, `<h1>`, alvos `44px`) primeiro, para que `UX02` migre os tokens multi-tema, `theme-ascendant` e zere o `impeccable detect` já sobre o layout final.
- **Fase 04 (`UX03` → `UX04`):** Depende do layout e tokens da Fase 03 para substituir `window.confirm()`, confirmar `Concluir Quest`, animar a Roleta Solo, unificar copy PT-BR e fechar a11y/higiene `web-design-guidelines`.
- **Fase 05 (`A3` → `B1`):** Desacopla cores puros e repara as 13+ specs M3 já sobre os contratos finais de `C1`–`C3`, `A1`–`A2` e `UX01`–`UX04`, e finaliza com limpeza segura de código legado (`B1`).
- **Fase 06 (`H1` → `H2`):** Executa exclusivamente após as Fases `01`–`05` concluídas.

---

<a id="registro"></a>

## Registro de Execução

| ID | Fase | Data | Estado | Evidências e testes | Pendências |
| :---: | :---: | :---: | :---: | :--- | :--- |
| `C1` | `01` | `2026-12-27` | `Concluído` | `GET /api/games` exige `auth()` (`401`), projeção explícita (`GAME_PUBLIC_SELECT`), paginação (`take` 50 padrão/100 máx., `skip >= 0`) e escopo por usuário/guildas (`GUILD_MASTER` vê catálogo paginado). `PUT /api/games` amplia check compartilhado (`otherReviewCount`, `wonPoolsCount`, `campaignContractCount`, `specialProposalCount`). `DELETE /api/games` usa `.catch(() => null)` + `DeleteGameSchema`. `POST /api/igdb` adiciona `igdbRateLimiter` (30/60s por usuário, `429` + `Retry-After`), `.catch(() => null)` e Zod (`query` 2..100). `npx tsc --noEmit` (0 erros) e `item-2-7-xp-exploit-validation-ratelimit.spec.ts` (verde). | Resolvido em `H1`: smoke HTTP `GET /api/games` sem sessão retornou `401`. |
| `C2` | `01` | `2026-12-27` | `Concluído` | Extraído `src/lib/personal-quests-core.ts` (`getUserPersonalActiveQuestsCore`) e `getUserPersonalActiveQuests()` não aceita mais `userId` arbitrário (usa apenas `session.user.id`). `PersonalQuestHub.tsx` e `tests/game-progress-quest-type-isolation.spec.ts` atualizados. `questGameIdSchema` adicionado; `updateQuestProgress`/`completeQuest`/`dropQuest` exigem `GameProgress` pré-existente (sem `upsert` cego) e `joinQuest` exige jogo existente + vínculo legítimo com guilda/indicação. Removido bypass `@test.com` de `pool-actions.ts` e role `"ADMIN"` de `pools-api.ts`; `createUserPool` valida `entries[].userId` ativos da guilda, existência de `gameId` e duplicidade. `randomizer/page.tsx` alinha `canAddGames`/`isLeader` a `activeGuild && myIsActive`. `pools-api-security.spec.ts`, `quest-progress-validation.spec.ts` e `item-2-5-bola-idor-authorization.spec.ts` verdes (28/28). | — |
| `C3` | `01` | `2026-12-27` | `Concluído` | `/api/ai/hltb` aplica `.catch(() => null)` + `HltbRequestSchema` (`titles` array 1..20 bruto, <= 6 distintos pós-dedup), move `GEMINI_API_KEY` de `?key=` na URL para header `x-goog-api-key`, extrai JSON com `extractJsonObject` (cercas markdown + brace matching), valida saída LLM com `HltbAiResponseSchema` (com dedup por `canonicalTitle`) e restringe `prisma.game.updateMany` a `hltb_time: null`. `npx tsc --noEmit` (0 erros), `git grep` sem `?key=` e `item-2-7-xp-exploit-validation-ratelimit.spec.ts` verde. | — |
| `A1` | `02` | `2026-12-28` | `Concluído` | `QuestDomainError`, `optionalScreenshotUrlSchema`, `personalGameInputSchema`, `rollPersonalQuestSchema`, `gameSelectionSchema` e `specialGameInputSchema` adicionados em `src/lib/quest-validation.ts` (import relativo de `./file-validation` preservando loader ESM). `SELECT id FROM users WHERE id = ... FOR UPDATE` aplicado em `setPersonalActiveQuest`, `rollPersonalQuest`, `joinQuest` e `resumeDroppedQuest`. Bloqueio de reativação de `COMPLETED` e reset de `progress_percentage: 0` ao reativar `DROPPED` em `personal-quest-actions.ts`. `getActiveGuild()` movido para fora de `$transaction` e checagem de slot ocupado adicionada em `joinQuest`; `questGameIdSchema` validado em `resumeDroppedQuest`. `cancelSpecialGameProposal` envolvido em `$transaction` com `FOR UPDATE` em `special_game_proposals`. Ordem canônica de locks (`guilds -> special_game_proposals`) aplicada em `voteSpecialGameProposal` (ambos os ramos). Validação de `ONLY_MAIN` adicionada em `insertSpecialGame` (pré e pós-lock), `proposeSpecialGame` e `voteSpecialGameProposal`. Match case-insensitive por `title` e validação de `imageUrl` aplicados em `saveSelections` e `insertSpecialGame`. `npx tsc --noEmit` (0 erros) e `tests/race-conditions-concurrency.spec.ts` (11/11 verdes). | — |
| `A2` | `02` | `2026-12-28` | `Concluído` | Substituído `Math.random()` por `crypto.randomInt(0, length)` em `pool-actions.ts` e `personal-quest-actions.ts`. `executeRoll` revalida membro ativo, líder (em emergência), `quest_mode` (`ONLY_MAIN`), `lastClosedPool` e elegibilidade das entradas sob lock antes de sortear. `voteSpecialGameProposal` aplica decisão `A2-1 (A)` via `calculateSpecialProposalThresholds` (maioria simples para aprovar e rejeição quando votos contrários inviabilizam o quórum), revalida `ONLY_MAIN`/elegibilidade/`lastPool` sob lock e reseta `progress_percentage: 0` ao reativar `DROPPED`. `insertSpecialGame` aplica decisão `A2-2 (A)` criando sempre pool fechada dedicada `is_special: true` preservando qualquer pote `OPEN`. Removido `email: true` de `proposeSpecialGame` e ampliada checagem de elegibilidade por `id`, `igdbId` e `title` case-insensitive. Erros Prisma/internos sanitizados em `pool-actions.ts`, `quest-actions.ts` e `personal-quest-actions.ts`. `tests/race-conditions-concurrency.spec.ts` (11/11 verdes) e `tests/pools-api-security.spec.ts` (13/13 verdes). | Resolvido em `H1`: `quest-progress-validation.spec.ts` 9/9 verdes contra servidor de produção. |
| `M1` | `02` | `2026-12-28` | `Concluído` | Substituídos loops N+1 de `tx.gameProgress.upsert` por `createMany({ skipDuplicates: true })` + `updateMany` (preservando `COMPLETED` e zerando `progress_percentage` em `SUGGESTED`/`DROPPED`) em `voteSpecialGameProposal` e `insertSpecialGame`. `validateGameEligibilityForPool` aceita `preloadedActiveUserIds` e `saveSelections` carrega `activeUserIds` 1 única vez fora do loop. Trocado `include: { user: true }` / `include: { votes: true, proposer: true }` por `select` mínimo em `getRandomizerStatus` e `voteSpecialGameProposal` (e `select` mínimo de título em `joinQuest`/`resumeDroppedQuest`/`personal-quest-actions`). Em `RandomizerClient.tsx`, removido import estático redundante de `PersonalQuestHub`, paralelizado `loadPool` com `Promise.all` + guard `loadRequestIdRef` contra race condition na troca `MAIN`/`SIDE` e pausado polling de 15s quando `document.hidden` (com listener `visibilitychange`). `npx tsc --noEmit` (0 erros) e `tests/race-conditions-concurrency.spec.ts` (11/11 verdes). | — |
| `UX01` | `03` | `2026-12-28` | `Concluído` | `ActivePauseVotingBanner.tsx` usa `@container` + `@3xl:flex-row` (evitando esmagamento na coluna `lg:grid-cols-2`), `line-clamp-2 @3xl:line-clamp-1 break-words` e `min-h-11`. `randomizer/page.tsx` troca `<main>` aninhado por `<section aria-label="Randomizer e Quests">` (`nestedMainCount: 2 -> 1`). `RandomizerHeader.tsx` promove `h2 -> h1` (`h1Count: 0 -> 1`) e `RandomizerSpecialGameCard.tsx` promove `span -> h3`. `RandomizerDisplayBox.tsx` adiciona `id="randomizer-display-box"`, `lg:sticky lg:top-24 scroll-mt-24`, alturas responsivas e `min-h-12`. `RandomizerClient.tsx` implementa barra fixa mobile `UX01-1 (A)` acima da `BottomNav` + `pb-24 lg:pb-8`. `PersonalQuestHub.tsx` usa switcher `grid-cols-2`, sub-abas `grid-cols-1 sm:grid-cols-2`, remover `h-11 w-11 sm:h-9 sm:w-9` e título solo `text-sm font-bold`. Alvos táteis elevados para `>= 44px` mobile / `>= 32px` desktop em `ActivePauseVotingToast`, `HltbBadge` (apenas `<button>` interativo), `RandomizerNominations` e `RandomizerHeader`. Playwright headless (`metrics-after.json`): `nestedMainCount = 1`, `h1Count = 1`, `horizontalOverflow = false`, `smallTargetsCount = 0` em todas as 6 visões, `DB_DELTA = 0`. `npx tsc --noEmit` (0 erros). | Resolvido em `H1`: `ActivePauseVotingBanner` populado reconfirmado sem sobreposição em `h1-medieval-desktop.png` (`306×28px`, 0 colisão). |
| `UX02` | `03` | `2026-12-28` | `Concluído` | Migrados todos os `#bd0df2`, `#180026`, `cyan-*`, `fuchsia-*` e `purple-*` hardcoded para tokens semânticos (`primary`, `secondary`, `var(--theme-glow)`, `bg-theme-card`, `border-theme`) nos 9 componentes M3 afetados (`git grep`: 0 matches), preservando `#bd0df2` no tema `cyberpunk`. Adicionada classe `.no-theme` nos botões estilizados de M3 (impedindo override `!important` dourado em `Roll the Dice` `disabled` em `theme-medieval` e nos demais mundos). `RandomizerClient.tsx` sincroniza `equippedTheme` com `useTheme()` + `MutationObserver` em `data-theme`. `RandomizerRollOverlay.tsx` e `ThemedEmblemIcon.tsx` adicionam suporte completo a `theme-ascendant` / `theme-darksouls` (`UX02-1 A`: `#e11d48`/`#9f1239`, `font-serif`, `GiMoon` + `GiChaliceDrops`), ajustam `theme-pixel` (`rounded-none` + sombra dura) e removem os 4 `animate-bounce` (com `motion-reduce:animate-none`). `SpecialReleaseBadge.tsx` remove `gradient-text` e `animate-pulse` externo. `impeccable detect --json` retornou `[]` (0 warnings, 0 advisories; antes: 5 achados), `purpleLeaks = 0` em `theme-medieval`/`theme-ascendant` (confirmado visualmente em `m3-guild-medieval-after-desktop.png`) e `npx tsc --noEmit` (0 erros). | Resolvido em `H1`: botão `Girar Roleta` `disabled` neutro e Roll Overlay `theme-ascendant` carmesim confirmados em `h1-medieval-desktop.png` e `h1-ascendant-roll-overlay-desktop.png`. |
| `UX03` | `04` | `2026-12-28` | `Concluído` | Decisões `UX03-1 (A)` e `UX03-2 (A)` aplicadas: `window.confirm()` substituído por `<Dialog>` temático no Sorteio de Emergência (`RandomizerClient.tsx`) com resumo de presentes/ausentes; `<Dialog>` de confirmação + `isCompleting`/spinner em `"Concluir Quest (100%)"` (`PersonalQuestHub.tsx`); Roleta Solo reutiliza `RandomizerRollOverlay` temático com `cycleText` e sync de tema; botão `Testar animação da roleta` demovido para link discreto abaixo do card (`RandomizerDisplayBox.tsx`) com `Escape` para sair; estado de erro recuperável + `"Tentar novamente"` em `loadPool` e erro inline em `ActivePauseVotingToast.tsx` (suprimido em `/randomizer` via `usePathname()`); pill `"Você já votou ✓"` e quórum real (`active_member_count` / `approval_quorum` em `SpecialProposalDTO` + `calculateSpecialProposalThresholds`) em `ActivePauseVotingBanner.tsx` e `RandomizerSpecialGameCard.tsx`; erro de `reloadActiveQuests` exposto ao usuário. Smoke checks Playwright headless passaram (`emergencyDialog`, `testRollEscape`, `toastSuppressedOnRandomizer`, `soloProgressbarAria`, `completeQuestDialog`), `DB_DELTA = 0`, `npx tsc --noEmit` (0 erros) e `npx next build --webpack` verde. | — |
| `UX04` | `04` | `2026-12-28` | `Concluído` | Copy PT-BR em toda a superfície M3 (mantendo título `"Randomizer"` por decisão do usuário; `"Pote de Indicações"`, `"Escolhas de {name}"`, `"+ Adicionar Jogo"`, `"Girar Roleta"`, `"Tempo médio (HLTB)"`, `"(3 meses)"`/`"(1 mês)"`, `"do seu backlog"`, `"Jogador"`, fallback `"Outro Jogador"` e remoção de `"Lucas"` hardcoded). Dropdown de `RandomizerSpecialGameCard.tsx` migrado para listbox ARIA (`ArrowUp`/`ArrowDown`/`Home`/`End`/`Escape`); `RandomizerRollOverlay.tsx` com `role="dialog"`, `aria-modal`, `aria-live="off"`, `sr-only` polite status e `Escape`; alertas com `role="status"`/`role="alert"` + `aria-live="polite"`, progresso solo com `role="progressbar"` (+ fix `flex-wrap`/`max-w-40` mobile em `PersonalQuestHub.tsx` após inspeção visual), `aria-hidden="true"`, `alt=""` no fundo desfocado, `focus-visible:ring-2`, `motion-reduce:animate-none`, zero `transition-all`, `tabular-nums`, `min-w-0`, `"…"`, `overscroll-contain` e `text-balance`. Fronteira `UX04-1 (A)`: `src/components/ui/game-autocomplete.tsx` atualizado (`text-[11px] -> text-xs`, combobox/listbox ARIA + teclado, `aria-label="Limpar busca"`, `"…"`). `impeccable detect --json` retornou `[]`, Playwright headless (`metrics-after.json`): `overflow=false`, `nestedMain=1`, `h1=1`, `smallTargets=0` em todas as 4 visões, `DB_DELTA=0`. Artifact: `phase04-visual-comparison.md`. | — |
| `A3` | `05` | `2026-12-28` | `Concluído` | Criados `src/lib/randomizer-status-core.ts` (`getRandomizerStatusCore`) e `src/lib/past-incomplete-games-core.ts` (`getPastIncompleteGamesCore`) e adicionado `getUserPersonalQuestHistoryCore` em `src/lib/personal-quests-core.ts` (delegados por `quest-actions.ts`, `pool-actions.ts` e `history-actions.ts`, zero `@/auth` nos cores). Destravadas as 4 specs afetadas por `next/server` no loader ESM (`randomizer-guild-isolation`, `past-incomplete-games-isolation`, `personal-quests-flow`, `game-progress-quest-type-isolation`). Seletores EN -> PT-BR atualizados e fixtures efêmeras com cleanup em `finally`/`afterAll` (removidos `upsert` de contas fundadoras reais, `visitor_guest@example.com` órfão e `/register`) em `ai-hltb-batch`, `randomizer`, `randomizer-igdb-id`, `api-pools-draw` (login único com `storageState` respeitando `LOGIN_IP_LIMIT=10`), `quest-eligibility` e `special-game-voting`. Adicionada `tests/m3-audit-regressions.spec.ts` cobrindo `C1`–`C3`, `A1`–`A2` e `UX01`–`UX04`. Ajustada verificação estrutural `.toLowerCase()` em `tests/item-1-5-lote-1-integrity.spec.ts` para `src/lib/auth-validation.ts`. Executadas **15 specs / 79 testes contra `gamers_agent_db`: `79/79 passed` (29.9s)**, **`SNAPSHOT_DELTA = 0`** em todas as 10 tabelas (`users`, `guilds`, `guild_members`, `games`, `game_progress`, `pools`, `pool_entries`, `special_game_proposals`, `special_game_votes`, `reviews`). | — |
| `B1` | `05` | `2026-12-28` | `Concluído` | Decisão `B1-1 (A)` aplicada: removido `src/components/game/GameCard.tsx` (0 consumidores) e removido `removeEntry` de `src/app/lib/pool-actions.ts` (0 consumidores em `src/`), com asserção atualizada em `tests/item-1-5-lote-1-integrity.spec.ts`. Removido cast inseguro `as unknown as SpecialProposalDTO[]` em `src/app/lib/special-game-actions.ts` via mapeamento tipado explícito. Unificados os 2 `<div>` idênticos do indicador deslizante em `src/components/game/randomizer/RandomizerHeader.tsx`. Substituído reset durante render (`prevQuestType`) em `src/components/game/randomizer/RandomizerSpecialGameCard.tsx` por `key={questType}` em `src/components/game/RandomizerClient.tsx`. Helpers legados de allowlist por e-mail em `src/lib/randomizer-players.ts` marcados como `@deprecated` preservando assinaturas para módulos ainda não auditados (`getFounderGuildSlugs` ativo). `npx tsc --noEmit` (0 erros) e `79/79` specs verdes. | — |
| `H1` | `06` | `2026-12-28` | `Concluído` | `npx next build --webpack` (`exit 0`, 42s, `.next/BUILD_ID` presente), `npx tsc --noEmit` (`exit 0`, 0 erros), `npm run lint` (`exit 0`, 0 erros; 2 warnings não bloqueantes: `prisma/seed.ts:902` e `PersonalQuestHub.tsx:51` `'currentUserId' is defined but never used`), ESLint focado M3 (0 erros, 1 warning). `impeccable detect --json "src/app/(main)/randomizer/page.tsx" "src/components/game"` retornou `[]` (`0` achados primários, `0` advisories). Suíte completa **15 specs / 79 testes** contra `gamers_agent_db` (`5435`) com `next start` em `localhost:3000`: **`79 passed (34.1s)`**, smoke HTTP `GET /api/games` sem sessão **`401`**, `quest-progress-validation.spec.ts` **`9/9`**, **`SNAPSHOT_DELTA = 0`** nas 10 tabelas. Captura Playwright headless final (`metrics-h1.json` + 4 PNGs inspecionados em `MediaResolution: "medium"`): `activeTheme === scopedTheme === expectedTheme` em `cyberpunk`, `theme-medieval` e `theme-ascendant`, `horizontalOverflow = false`, `nestedMainCount = 1`, `h1Count = 1`, `smallTargetsCount = 0`, `purpleLeaksCount = 0`, `ActivePauseVotingBanner` íntegro sem colisão (`306×28px`), `Girar Roleta` `disabled` neutro em `theme-medieval`, Roll Overlay carmesim em `theme-ascendant`, `appConsoleErrors = 0`, `pageErrors = 0`, `SNAPSHOT_DELTA = 0`. Artifact: `phase06-homologation-visual.md`. | — |
| `H2` | `06` | `2026-12-28` | `Concluído` | Contratos conferidos nas fronteiras: `M3 ↔ M0` (`game-autocomplete.tsx`, `file-validation.ts`/`isValidScreenshotUrl`, `rate-limiter.ts`, single `<main>` em `src/app/(main)/layout.tsx`), `M3 ↔ M2` (`getActiveGuild`, `Guild` regras/cotas, `GuildRole`, `pools-api.ts`), `M3 ↔ M4` (`ensureUserContractProgress` em `quest-actions.ts:555` e check `campaignContract` em `PUT /api/games`), `M3 ↔ M5/M6/M7` (`history-actions.ts` delegando a `getUserPersonalQuestHistoryCore`, `GameProgress.quest_type`, e helpers `@deprecated` em `randomizer-players.ts` preservados para `board/page.tsx`, `notice-board-actions.ts` e `gamification-actions.ts`). As 14 linhas do Registro de Execução fechadas e pendências de `C1`/`A2`/`UX01`/`UX02` encerradas. Tracker de **M3** atualizado para `Auditado e corrigido` em `docs/audits/MODULOS_E_AUDITORIA.md`. | — |

---

## Referências

- [`docs/audits/2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.pdf`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.pdf) *(versão editorial clicável — 16 páginas A4)*
- [`docs/audits/MODULOS_E_AUDITORIA.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/MODULOS_E_AUDITORIA.md)
- [`prisma/schema.prisma`](file:///c:/Users/mathe/Desktop/gamers-aposentados/prisma/schema.prisma)
- [`.agent/skills/impeccable/reference/project-calibration.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/.agent/skills/impeccable/reference/project-calibration.md)
- [`.agent/skills/web-design-guidelines/command.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/.agent/skills/web-design-guidelines/command.md)
- [`GEMINI.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/GEMINI.md)
