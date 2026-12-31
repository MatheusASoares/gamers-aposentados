# Gamers Aposentados · Módulo M5 (Dashboard Central & Hub da Guilda) — Plano Unificado de Correções

> **14 IDs (12 achados + 2 homologação) · 5 Fases · 5 Prompts Consolidados de Fase**  
> **Data:** 2026-12-30 · **Status:** `Auditado e corrigido` (Fases 01–05 concluídas e homologadas em 2026-12-31)  
> **Comece por:** [`Fase 01 — Segurança, Multi-Tenancy & Isolamento de Dados`](#fase-01) → primeiro ID crítico: [`C1`](#item-C1)

---

## Capa & Matriz de Prioridade

| Métrica                 | Valor                                                                                                                     |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------ |
| **Módulo**              | `M5` — Dashboard Central & Hub da Guilda (`src/app/(main)/page.tsx`, `src/app/lib/data.ts`, `src/components/dashboard/*`) |
| **Escopo**              | 12 achados (`3` Tier S · `5` Tier A · `3` Tier B · `1` Tier C) + `2` IDs de homologação (`H1`, `H2`)                      |
| **Fases & Prompts**     | **5 Fases** · **5 Prompts Consolidados** (1 chat limpo por Fase, nunca por ID)                                            |
| **Itens `[BY DESIGN]`** | Paleta `#bd0df2` no tema padrão `cyberpunk` (`GEMINI.md` Tier 2) · `ORDER BY RANDOM() LIMIT 5` em `page.tsx:93-108`       |

### Matriz de Prioridade Clicável

| Tier       | Severidade  | IDs (clique para ir à ficha)                                                                                                                                                                                                                         |
| :--------- | :---------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **TIER S** | **Crítica** | [`C1`](#item-C1) (Fase 01) · [`C2`](#item-C2) (Fase 01) · [`C3`](#item-C3) (Fase 02)                                                                                                                                                                 |
| **TIER A** | **Alta**    | [`A1`](#item-A1) (Fase 01) · [`A2`](#item-A2) (Fase 02) · [`UX01`](#item-UX01) (Fase 03 · UI/UX) · [`UX02`](#item-UX02) (Fase 03 · UI/UX) · [`UX03`](#item-UX03) (Fase 03 · UI/UX) · [`H1`](#item-H1) (Fase 05) · [`H2`](#item-H2) (Fase 05 · UI/UX) |
| **TIER B** | **Média**   | [`M1`](#item-M1) (Fase 02) · [`UX04`](#item-UX04) (Fase 04 · UI/UX) · [`M2`](#item-M2) (Fase 04)                                                                                                                                                     |
| **TIER C** | **Baixa**   | [`B1`](#item-B1) (Fase 04)                                                                                                                                                                                                                           |

### Escopo, Fronteiras & Itens Preservados

- **Fronteira M2 ↔ M5:** `GuildDashboardWidget.tsx` permanece compatível com `ActiveGuildDetailsDTO` e alias `@deprecated totalHoursPlayed` em `getGuildStats()`; os fallbacks legados `Math.max(2/3, guild.level)`, `.includes()` e a migração para `totalPlatinums` são tratados em [`A2`](#item-A2).
- **Fronteira M5 ↔ M6:** `src/app/lib/data.ts` (`getReviews`, `getGamesForReview`) é importado exclusivamente por `src/app/(main)/reviews/page.tsx` (M6), não por M5 `page.tsx`. O endurecimento de segurança/escopo é tratado em [`C2`](#item-C2).
- **Código morto confirmado:** `src/components/dashboard/GuildStatusCard.tsx` (257 linhas, **0 imports** em `src/` e `tests/`) e diretório vazio `src/app/api/leaderboard` (sem `route.ts`).
- **Itens `[BY DESIGN]` preservados:** exceção oficial Cyberpunk Neon (`#bd0df2`) no tema padrão `cyberpunk` (sinaliza-se apenas vazamento hardcoded nos outros 4 temas) e `ORDER BY RANDOM() LIMIT 5` em `src/app/(main)/page.tsx:93-108`.

### Evidência da Validação Dinâmica Inicial

| Verificação                                                  | Resultado           | Detalhes                                                                                                                                                                                                                                                                                                                                  |
| :----------------------------------------------------------- | :------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **TypeScript**                                               | `PASS`              | `npx tsc --noEmit` → exit `0` (`0` erros).                                                                                                                                                                                                                                                                                                |
| **Testes M5 (`gamers_agent_db`, porta `5435`)**              | `6/8 PASS · 2 FAIL` | `dashboard-profile-query.spec.ts:57` falha (labels em EN vs login PT-BR); `dashboard.spec.ts:19` falha (link `Quests` em `/` deslogado); `dashboard.spec.ts:37` passa por **tautologia** (`>= 0` para `"Atividade Recente"`).                                                                                                             |
| **Impeccable Assessment A** (`research` isolado)             | `16/40 · Poor`      | Carga cognitiva **5/8 falhas (Alta)**; vazamento multi-tema em 10/11 componentes; zero confirmação/`alert()` nativo em 8 mutações.                                                                                                                                                                                                        |
| **Impeccable Assessment B** (`detect --json`)                | `0` em `.tsx`       | `impeccable detect --json` em 12 `.tsx` → `[]` (exit `0`) com aviso explícito de _undercount_ (regras de DOM/CSS computado não rodam em `.tsx` estático).                                                                                                                                                                                 |
| **Playwright Headless Diagnóstico (`1440×900` + `390×844`)** | Capturado           | `horizontalOverflow: false` · `consoleErrors: 0` · `pageErrors: 0` · `h1Count: 0` · `unlabeledButtons: 2` · `mobileMicrotext: 6` · `smallTargets: 17` desktop / `20` mobile · `medievalMagentaLeaks: 91` elementos · `smoke: progressSliderOpened=true, leaderboardGlobalTab=true` · `cover_url === null` oculta título/badges/nominador. |

---

<a id="indice"></a>

## Índice por Fase

|        Fase        | Título                                                         | IDs & Tier                                                                     |         Badges         | Prompt PDF | Detalhes PDF |
| :----------------: | :------------------------------------------------------------- | :----------------------------------------------------------------------------- | :--------------------: | :--------: | :----------: |
| [**01**](#fase-01) | Segurança, Multi-Tenancy & Isolamento de Dados                 | [`C1`](#item-C1) `S` · [`C2`](#item-C2) `S` · [`A1`](#item-A1) `A`             |     Backend / SSR      | pág. `04`  |  pág. `05`   |
| [**02**](#fase-02) | Integridade de Domínio, Resiliência de Quests & Otimização SSR | [`C3`](#item-C3) `S` · [`A2`](#item-A2) `A` · [`M1`](#item-M1) `B`             |     Lógica / M2↔M5     | pág. `06`  |  pág. `07`   |
| [**03**](#fase-03) | Arquitetura Visual, Multi-Tema & Acessibilidade                | [`UX01`](#item-UX01) `A` · [`UX02`](#item-UX02) `A` · [`UX03`](#item-UX03) `A` | `UI/UX` · Antes/Depois | pág. `08`  |  pág. `09`   |
| [**04**](#fase-04) | Anti-Microtexto, Dual-Paradigm Mobile, Clean Code & Testes M5  | [`UX04`](#item-UX04) `B` · [`B1`](#item-B1) `C` · [`M2`](#item-M2) `B`         | `UI/UX` · Antes/Depois | pág. `10`  |  pág. `11`   |
| [**05**](#fase-05) | Homologação Final & Fechamento do Módulo M5                    | [`H1`](#item-H1) `A` · [`H2`](#item-H2) `A`                                    | `UI/UX` · Homologação  | pág. `12`  |  pág. `13`   |

- Ir direto para: [Protocolo Comum (`01–08`)](#protocolo) · [Dependências entre Fases](#dependencias) · [Registro de Execução](#registro) _(PDF: págs. `03`, `14`, `15`)_

---

<a id="protocolo"></a>

## Protocolo Comum (`01` a `08`)

> Compartilhado por **todas as Fases**. Leia este bloco apenas uma vez por chat limpo de Fase.

- **`01` Escopo estrito:** leia apenas este protocolo, a seção da **Fase atual** e os arquivos listados nela. Não faça varredura global do repositório.
- **`02` Primeira resposta somente em leitura (aprovação em lote):** apresente diagnóstico curto dos IDs da Fase, ordem interna de execução, dependências, plano de testes e **todas as dúvidas/decisões da Fase de uma só vez** (rotuladas por ID, ex.: `C1-1A`, `C2-1A`). Pare e aguarde um único **`"de acordo"`** antes de editar código.
- **`03` Execução sequencial controlada:** após aprovação, execute **todos os IDs da Fase atual em sequência**, respeitando dependências internas, corrigindo a causa-raiz e mantendo testes de regressão. Sem alterações paralelas em outros módulos.
- **`04` Invariantes do projeto:** preserve idioma PT-BR na UI, regras `GEMINI.md` (exceção `#bd0df2` apenas no tema `cyberpunk`, Dual-Paradigm Desktop/Mobile, anti-microtexto), banco real e fronteiras entre módulos (`M2`, `M6`, `M7`, `M8`).
- **`05` Segurança operacional:** sem ações destrutivas, sobrescrita de banco ou migrations irreversíveis sem confirmação explícita. Testes e fixtures efêmeras sempre em **`gamers_agent_db`** (`.env.agent`, porta `5435`) com limpeza em `finally`.
- **`06` Obrigatório para Fases UI/UX (`03`, `04`, `05`):** validar desktop e mobile (toque, teclado, foco, acessibilidade, coesão nos 5 temas e política tipográfica) e gerar **comparativo visual Antes/Depois via Playwright headless** (sem `browser_subagent` interativo):
    1. Reutilizar `scripts/visual-capture.mjs` (ou script em `scratch/` quando exigir telemetria/smoke extra) capturando **Desktop (`1440×900`)** e **Mobile (`390×844`)** antes e depois das edições, encerrando servidor/processos com `taskkill /PID <pid> /T /F` no Windows e removendo fixture efêmera em `finally`.
    2. Re-executar no "Depois": `impeccable detect --json` + checklist `web-design-guidelines` + telemetria DOM (`metrics.json`: `0` overflow horizontal, `0` alvos mobile `< 44×44px` nos controles alterados, `h1Count === 1`, `0` erros de console).
    3. Copiar PNGs finais para o diretório de artifacts da conversa e entregar **Artifact Markdown comparativo** (`carousel` / Antes × Depois).
    4. Inspecionar visualmente **2 a 4 PNGs-chave do "Depois"** em `MediaResolution: "medium"` para confirmar correção visual real.
    5. Em caso de bloqueio real de rede/sandbox ou ausência de dev server acessível, registrar explicitamente o impedimento + tabela estruturada Antes × Depois + testes automatizados.
- **`07` Fechamento da Fase:** apresentar resumo antes/depois por ID (com link para artifact visual quando houver UI/UX), arquivos afetados, testes realmente executados e pendências; registrar as evidências **de cada ID da Fase** no [Registro de Execução](#registro) deste `.md`.
- **`08` Um chat limpo por Fase (nunca 1 prompt por ID):** nunca avançar automaticamente para a próxima Fase.

---

<a id="fase-01"></a>

## Fase 01 — Segurança, Multi-Tenancy & Isolamento de Dados

- **IDs:** `C1` (`Tier S`) · `C2` (`Tier S`) · `A1` (`Tier A`)
- **Arquivos envolvidos:** `src/app/(main)/page.tsx`, `src/app/lib/data.ts`, `src/components/dashboard/TrackedDealsAlert.tsx`
- **Objetivo:** Blindar isolamento multi-tenant nas leituras do Dashboard, proteger `getReviews()` na fronteira M5↔M6 e corrigir alinhamento de quest ativa / regra `ONLY_MAIN` / validação de resposta em `TrackedDealsAlert`.

### PROMPT DA FASE 01 DE 05 _(copiar para 1 chat limpo)_

```text
[Gamers Aposentados · M5] · Fase 01 · C1, C2, A1 · Segurança, Multi-Tenancy & Isolamento de Dados

Leia APENAS: docs/audits/2026-12-30/audit-M5-dashboard-hub-prompt-e-plano.md (seções Protocolo Comum e Fase 01) e os arquivos listados na Fase 01: src/app/(main)/page.tsx, src/app/lib/data.ts, src/components/dashboard/TrackedDealsAlert.tsx. Não faça varredura global do repositório.

Comece SOMENTE EM LEITURA (sem editar código):
1. Diagnostique C1, C2 e A1 confirmando linhas e impactos atuais.
2. Apresente a ordem interna de execução (C1 → C2 → A1), o plano de validação focada e TODAS as dúvidas/decisões da Fase 01 em lote (C1-1A, C2-1A, A1-1A).
3. Pare e aguarde um único "de acordo" antes de editar qualquer arquivo.

Após aprovação, execute C1 → C2 → A1 em sequência respeitando o Protocolo Comum (01–08) e preservando [BY DESIGN] ORDER BY RANDOM() LIMIT 5 em rawRandomReviews.

Critérios de aceite da Fase 01:
- C1: rawRandomReviews filtrado por membros da guilda ativa (ou vazio sem guilda); nenhuma review/indicação/progresso vaza de outra guilda.
- C2: getReviews() valida auth(), filtra por guilda ativa/usuário e aplica limite explícito (ex.: take).
- A1: userActiveMainProgress/SideProgress respeitam guilda ativa e activeGuild.questMode !== "ONLY_MAIN"; TrackedDealsAlert valida shape e cancela fetch via AbortController no unmount.
- npx tsc --noEmit passa com 0 erros.

Registre as evidências de cada ID da Fase 01 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

<a id="item-C1"></a>

### Ficha `C1` · Tier S · Isolamento multi-tenant no feed, reviews aleatórias e indicações

- **Pilar:** 1 (Segurança & Multi-Tenancy)
- **Evidência:** [`src/app/(main)/page.tsx:93-108`](<file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/page.tsx#L93-L108>) executa `prisma.$queryRaw` em `reviews` sem filtro `guild_id` ou `user_id IN (guildMemberIds)`. Na captura diagnóstica (`m5-diag-desktop-interactions.png`), a guilda efêmera isolada `Esquadrão Diagnóstico` exibiu a review de `Matheus` (`Gauntlet Seven Sorrows`), membro de outra guilda. Também verificar `recentProgress` / `recentReviews` / `recentNominations` ([`page.tsx:121-155`](<file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/page.tsx#L121-L155>)) para garantir que apenas eventos dos membros da guilda ativa apareçam.
- **Escopo técnico:** Preservar **`[BY DESIGN] ORDER BY RANDOM() LIMIT 5`**, porém restringindo a query com `WHERE u.id = ANY(${guildMemberIds}::text[])` (ou retorno `[]` imediato quando `!activeGuild || guildMemberIds.length === 0`) e mantendo projeção mínima (`PUBLIC_USER_SELECT`).
- **Decisão em lote:** `C1-1A` — Sem guilda ativa (`!activeGuild`), `rawRandomReviews` deve retornar `[]` (estrito multi-tenant) ou manter amostra pública da comunidade? _(Recomendado: `[]` quando logado sem guilda; ou exibir apenas se `guildMemberIds.length > 0`.)_
- **Critério de aceite:** Nenhuma review/atividade de usuário fora de `guildMemberIds` aparece no SSR de `/` quando uma guilda está ativa; `ORDER BY RANDOM() LIMIT 5` preservado.

<a id="item-C2"></a>

### Ficha `C2` · Tier S · `getReviews()` sem `auth()`, sem filtro de guilda e sem limite (`M5 ↔ M6`)

- **Pilar:** 1 (Segurança & Multi-Tenancy)
- **Evidência:** [`src/app/lib/data.ts:3-31`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/data.ts#L3-L31) expõe `getReviews()` sem verificar sessão (`auth()`), sem filtrar por guilda/usuário e sem `take` (unbounded scan). Consumida por `src/app/(main)/reviews/page.tsx:19` (fronteira M5 ↔ M6).
- **Escopo técnico:** Adicionar verificação `auth()` (retornar `[]` se não autenticado), filtrar por membros da guilda ativa (`getActiveGuild()`) e aplicar limite paginado/explícito (`take: 50` ou parâmetro opcional). Garantir que `getGamesForReview()` (`data.ts:36-70`) também preserve isolamento de sessão.
- **Decisão em lote:** `C2-1A` — Limite padrão `take: 50` ou `take: 100` em `getReviews()` e fallback para reviews próprias caso o usuário não tenha guilda ativa?
- **Critério de aceite:** Chamada sem sessão retorna `[]`; chamada autenticada nunca vaza reviews de outra guilda e respeita limite `take`.

<a id="item-A1"></a>

### Ficha `A1` · Tier A · Quest ativa desalinhada à guilda, bypass de `ONLY_MAIN` e lifecycle em `TrackedDealsAlert`

- **Pilar:** 1 & 2 (Segurança / Regras de Negócio)
- **Evidência:**
    - [`src/app/(main)/page.tsx:195-221`](<file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/page.tsx#L195-L221>): `userActiveSideProgress` busca `gameProgress` sem checar `activeGuild.questMode !== "ONLY_MAIN"`, exibindo Side Quest mesmo em guilda configurada como `ONLY_MAIN`. Além disso, ambas as queries não consideram se o jogo pertence à guilda/pool ativa quando o usuário troca de guilda.
    - [`src/components/dashboard/TrackedDealsAlert.tsx:17-51`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/TrackedDealsAlert.tsx#L17-L51): `JSON.parse(raw)` sem validação estrutural/limite de itens, `fetch("/api/deals/tracked")` sem `AbortController` no cleanup do `useEffect` e erros engolidos apenas em `console.error`.
- **Escopo técnico:** Condicionar `userActiveSideProgress` a `activeGuild?.questMode !== "ONLY_MAIN"`; alinhar prioridade de `latestMainPool`/`latestSidePool` para a guilda ativa (preservando quest pessoal quando aplicável); validar `localStorage` com guarda/limite e adicionar `AbortController` no `useEffect` de `TrackedDealsAlert`.
- **Decisão em lote:** `A1-1A` — Em guilda `ONLY_MAIN`, ocultar completamente `SideQuestBar` ou exibir estado informativo? _(Recomendado: ocultar `SideQuestBar` e expandir `ActiveQuestHero` para largura total.)_
- **Critério de aceite:** Guilda `ONLY_MAIN` não consulta nem renderiza Side Quest; `TrackedDealsAlert` aborta fetch ao desmontar e ignora payloads malformados em `localStorage`.

---

<a id="fase-02"></a>

## Fase 02 — Integridade de Domínio, Resiliência de Quests & Otimização SSR

- **IDs:** `C3` (`Tier S`) · `A2` (`Tier A`) · `M1` (`Tier B`)
- **Arquivos envolvidos:** `src/app/(main)/page.tsx`, `src/components/dashboard/ActiveQuestHero.tsx`, `src/components/dashboard/SideQuestBar.tsx`, `src/components/dashboard/GuildDashboardWidget.tsx`, `src/components/dashboard/UserProfileWidget.tsx`, `src/components/dashboard/Leaderboard.tsx`, `src/components/dashboard/StatsGrid.tsx`
- **Objetivo:** Corrigir o bug crítico visual de quest sem capa, unificar cálculo de nível/gamificação (`M2 ↔ M5`), remover os 8 `alert()` nativos com confirmação inline para ações destrutivas e otimizar overfetching/timers no SSR.

### PROMPT DA FASE 02 DE 05 _(copiar para 1 chat limpo)_

```text
[Gamers Aposentados · M5] · Fase 02 · C3, A2, M1 · Integridade de Domínio, Resiliência de Quests & Otimização SSR

Leia APENAS: docs/audits/2026-12-30/audit-M5-dashboard-hub-prompt-e-plano.md (seções Protocolo Comum e Fase 02) e os arquivos listados na Fase 02. Não faça varredura global do repositório.

Comece SOMENTE EM LEITURA (sem editar código):
1. Diagnostique C3, A2 e M1 confirmando linhas e impactos atuais (incluindo drift de nível Lvl 9 vs Nível 14 e fallback quando game.cover_url === null).
2. Apresente a ordem interna de execução (C3 → A2 → M1), o plano de testes e TODAS as dúvidas/decisões da Fase 02 em lote (C3-1A, A2-1A, A2-1B, M1-1A).
3. Pare e aguarde um único "de acordo" antes de editar qualquer arquivo.

Após aprovação, execute C3 → A2 → M1 em sequência respeitando o Protocolo Comum (01–08).

Critérios de aceite da Fase 02:
- C3: ActiveQuestHero e SideQuestBar exibem título (<h2>), pill Main/Side Quest, SpecialReleaseBadge e nominador mesmo quando game.cover_url === null.
- A2: GuildDashboardWidget sem fallbacks Math.max(2/3) ou .includes(); nível consistente entre UserProfileWidget e Leaderboard; Leaderboard trata 0, 1, 2 e 3+ membros; ZERO alert() nativos (erros inline role="alert" + confirmação inline para COMPLETAR/DROPAR + loading spinner).
- M1: Queries SSR com select enxuto e sem fetch duplicado; setTimeout de StatsGrid limpo no unmount; priority de Image restrito ao acima-da-dobra.
- npx tsc --noEmit passa com 0 erros.

Registre as evidências de cada ID da Fase 02 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

<a id="item-C3"></a>

### Ficha `C3` · Tier S · Título, badges e nominador invisíveis quando `game.cover_url === null`

- **Pilar:** 2 & 4 (Integridade de UI / Resiliência de Dados)
- **Evidência:** Confirmado visualmente em `m5-diag-desktop-medieval.png`: [`ActiveQuestHero.tsx:118-174`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/ActiveQuestHero.tsx#L118-L174) e [`SideQuestBar.tsx:120-177`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/SideQuestBar.tsx#L120-L177) renderizam o bloco de título (`<h2>`), pill `"Main Quest"`/`"Side Quest"`, `SpecialReleaseBadge` e `"Indicado por"` **apenas dentro do ramo truthy** de `game.cover_url ? (...) : (<Gamepad2 />)`. Quando a capa é nula, o jogador não sabe qual jogo está jogando!
- **Escopo técnico:** Mover o bloco de conteúdo (thumbnail placeholder ou capa, pill, `SpecialReleaseBadge`, `<h2>` e nominador) para fora do condicional `game.cover_url`, exibindo placeholder estilizado apenas na área da capa.
- **Decisão em lote:** `C3-1A` — Usar ícone `Gamepad2` (Main) / `Compass` (Side) em placeholder 3:4 mantendo o mesmo layout com e sem capa? _(Recomendado: sim.)_
- **Critério de aceite:** Jogos com `cover_url: null` exibem título completo, pill, badge especial e nominador em ambos os cards.

<a id="item-A2"></a>

### Ficha `A2` · Tier A · Integridade de gamificação (`M2 ↔ M5`), drift de nível e eliminação de `alert()` / cliques acidentais

- **Pilar:** 2 & 4 (Regras de Negócio & UX Crítica)
- **Evidência:**
    - `GuildDashboardWidget.tsx:55,69`: fallbacks legados `Math.max(2/3, guild.level)` e `.includes()` frouxo na resolução de cosméticos (`M2 ↔ M5`); exibe `totalPools` em vez de considerar `totalPlatinums` quando disponível.
    - **Drift real capturado no Playwright:** para o mesmo usuário na mesma página (`m5-diag-desktop-fold.png` vs `m5-diag-desktop-interactions.png`), `UserProfileWidget` exibiu **`Lvl 9`** (calculado via `calculateLevelFromXP(user.xpPoints)`) enquanto `Leaderboard` exibiu **`Nível 14`** (lido direto de `u.level` no banco).
    - [`Leaderboard.tsx:99,122`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/Leaderboard.tsx#L99-L122): aba `"Duelo Fundadores"` faz `players.slice(0, 2)` assumindo sempre 2 jogadores (quebra layout com 0/1 membro e oculta 3+ membros).
    - [`ActiveQuestHero.tsx:218,303,332,341-354`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/ActiveQuestHero.tsx#L218) e [`SideQuestBar.tsx:218,302,331,340-353`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/SideQuestBar.tsx#L218): 8 `alert()` nativos bloqueantes e **zero confirmação** antes de `DROPAR` / `COMPLETAR`, sem spinner de loading.
- **Escopo técnico:** Match exato por `id`/`name`/`assetUrl` em `GuildDashboardWidget` (removendo `Math.max(2/3)` e `.includes()`); usar fonte única `calculateLevelFromXP(xp_points).level` em `UserProfileWidget` e `Leaderboard`; adaptar `Leaderboard` para exibir Duelo 1v1 apenas quando `players.length === 2` (fallback automático para ranking geral em `0`, `1` ou `3+`); substituir os 8 `alert()` por erro inline (`role="alert"`) + confirmação inline em 2 passos para `DROPAR` (e opcional para `COMPLETAR`) + spinner `Loader2`.
- **Decisões em lote:** `A2-1A` — Fonte única de nível em M5: sempre `calculateLevelFromXP(xp_points).level`? `A2-1B` — Confirmar 2 passos apenas em `DROPAR` ou também em `COMPLETAR`?
- **Critério de aceite:** Zero `alert()` em `src/components/dashboard/**`; nível idêntico em `UserProfileWidget` e `Leaderboard`; `Leaderboard` sem quebra com 0/1/3+ membros; match exato de cosméticos em `GuildDashboardWidget`.

<a id="item-M1"></a>

### Ficha `M1` · Tier B · Overfetching SSR, cleanup de timers e `priority` indevido

- **Pilar:** 3 (Performance, Queries Prisma & Memory Leaks)
- **Evidência:**
    - [`src/app/(main)/page.tsx:121-155,222-240`](<file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/page.tsx#L222-L240>): `include: { game: true }` e `include: { winner_game: true }` trazem colunas não usadas no SSR; `currentUserProfile.gameProgress` busca todo o histórico `COMPLETED` apenas para contar total/platinas e pegar o último jogo.
    - [`StatsGrid.tsx:86-96`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/StatsGrid.tsx#L86-L96): `setTimeout` aninhado sem cleanup no unmount (risco de atualização pós-desmontagem).
    - [`StatsGrid.tsx:114,132`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/StatsGrid.tsx#L114-L132): prop `priority` em imagens de um carrossel _below-the-fold_, competindo com o LCP da primeira dobra.
- **Escopo técnico:** Trocar `include` por `select` enxuto em `page.tsx`, usar refs + `clearTimeout` em `StatsGrid.tsx`, e remover `priority` de `StatsGrid.tsx` (mantendo apenas no hero acima da dobra).
- **Decisão em lote:** `M1-1A` — Manter `gameProgress` consolidado no mesmo `findUnique` (preservando o teste `dashboard-profile-query.spec.ts`), apenas restringindo `include: { game: true }` para `select: { title: true, cover_url: true }`? _(Recomendado: sim.)_
- **Critério de aceite:** Zero `include: { game: true }` supérfluo em `page.tsx`; `StatsGrid` limpa timers no unmount e não marca imagens below-the-fold como `priority`.

---

<a id="fase-03"></a>

## Fase 03 — Arquitetura Visual, Multi-Tema & Acessibilidade

- **IDs:** `UX01` (`Tier A`) · `UX02` (`Tier A`) · `UX03` (`Tier A`) · **Badge:** `UI/UX · Antes/Depois Playwright`
- **Arquivos envolvidos:** `src/app/(main)/page.tsx`, `src/components/dashboard/UserProfileWidget.tsx`, `src/components/dashboard/GuildDashboardWidget.tsx`, `src/components/dashboard/ActiveQuestHero.tsx`, `src/components/dashboard/SideQuestBar.tsx`, `src/components/dashboard/GuildOnboardingBanner.tsx`, `src/components/dashboard/GuildRadarWidget.tsx`, `src/components/dashboard/StatsGrid.tsx`, `src/components/dashboard/RecentGames.tsx`, `src/components/dashboard/Leaderboard.tsx`, `src/components/dashboard/TrackedDealsAlert.tsx`
- **Objetivo:** Elevar o Dashboard do score `16/40 (Poor)` para uma primeira dobra focada nas Quests Ativas, eliminar os 91 vazamentos magenta no modo multi-tema e corrigir falhas WCAG AA (`<h1>`, ARIA, contraste, `reduced-motion`).

### PROMPT DA FASE 03 DE 05 _(copiar para 1 chat limpo)_

```text
[Gamers Aposentados · M5] · Fase 03 · UX01, UX02, UX03 · Arquitetura Visual, Multi-Tema & Acessibilidade

Leia APENAS: docs/audits/2026-12-30/audit-M5-dashboard-hub-prompt-e-plano.md (seções Protocolo Comum e Fase 03) e os arquivos listados na Fase 03. Não faça varredura global do repositório.

Comece SOMENTE EM LEITURA (sem editar código):
1. Diagnostique UX01, UX02 e UX03 confirmando linhas e evidências de m5-diag-metrics.json (h1Count=0, 91 vazamentos #bd0df2 em theme-medieval, 2 botões sem aria-label, card-ception 3 níveis).
2. Apresente a ordem interna de execução (UX01 → UX02 → UX03), o plano de captura Antes/Depois Playwright e TODAS as dúvidas/decisões da Fase 03 em lote (UX01-1A, UX02-1A, UX03-1A).
3. Pare e aguarde um único "de acordo" antes de editar qualquer arquivo.

Após aprovação, capture o "Antes" (scripts/visual-capture.mjs + telemetria em scratch/ contra gamers_agent_db), execute UX01 → UX02 → UX03 em sequência respeitando o Protocolo Comum (01–08) e valide o "Depois" com impeccable detect --json + web-design-guidelines + Playwright headless (Desktop 1440×900 + Mobile 390×844 + tema cyberpunk/theme-medieval) + Artifact comparativo + inspeção visual de 2–4 PNGs em MediaResolution: "medium".

Critérios de aceite da Fase 03:
- UX01: Faixa superior compacta (User + Guild) promovendo Active Quests para a primeira dobra; 0 truncamento agressivo ("Comandante...", "ESQUADRÃ..."); card-ception <= 2 níveis; StatsGrid heading <= text-4xl; RecentActivity com empty state (sem buraco 50% no grid).
- UX02: 0 vazamentos hardcoded de #bd0df2/#d946ef/#12001a/purple-* fora de tokens semânticos (--theme-primary, --theme-glow, bg-theme-card); motion-reduce:animate-none em todo animate-pulse; zero transition-all nos componentes alterados.
- UX03: h1Count === 1; 0 botões sem aria-label; ARIA tablist/tab/tabpanel em Leaderboard; role="progressbar" com aria-valuenow nas barras de XP; contraste >= text-zinc-400; focus-visible:ring-2; data-testid únicos no feed.

Registre as evidências de cada ID da Fase 03 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

<a id="item-UX01"></a>

### Ficha `UX01` · Tier A · Arquitetura de primeira dobra, card-ception, truncamento e escala de `StatsGrid`

- **Pilar:** 4 (UX/UI — Hierarquia & Carga Cognitiva)
- **Evidência:** `UserProfileWidget` + `GuildDashboardWidget` (`min-h-[340px]` cada, 3 níveis de cards aninhados) ocupam toda a primeira dobra (`1440×900`) e empurram `ActiveQuestHero` para `y=1703px` (desktop) e `y=2901px` (mobile), truncando `"Comandante ..."` e `"ESQUADRÃ..."`. `StatsGrid.tsx:191` (`text-6xl` / `60px`) ofusca a quest ativa e sobrepõe o botão `<` à capa; `RecentGames.tsx:196` retorna `null` deixando metade do grid `xl:grid-cols-2` vazio.
- **Escopo técnico:** Compactar identidade (`UserProfileWidget` + `GuildDashboardWidget` em faixa `xl:grid-cols-2` enxuta ~160–200px sem tripla borda aninhada) ou posicionar Active Quests no topo; impedir quebra do header `"XP DA GUILDA"` e truncamento prematuro; reduzir título de `StatsGrid` para `text-2xl sm:text-3xl md:text-4xl` e reposicionar setas `<`/`>` fora da capa; adicionar empty state elegante em `RecentActivity`.
- **Decisão em lote:** `UX01-1A` — Prefere **(A)** Faixa compacta `User + Guild` lado a lado no topo (`xl:grid-cols-2`) com Quests logo abaixo já na 1ª dobra, ou **(B)** Quests Ativas no topo acima dos banners compactos?
- **Critério de aceite:** `ActiveQuestHero` visível já na primeira dobra desktop (`y < 600px`); zero truncamento em nomes curtos; `StatsGrid` menor que `ActiveQuestHero` e sem sobreposição de setas; empty state simétrico em `RecentActivity`.

<a id="item-UX02"></a>

### Ficha `UX02` · Tier A · Coesão multi-tema (91 vazamentos magenta), orçamento de glow e `motion-reduce`

- **Pilar:** 4 (UX/UI — Multi-Theme Craft & Performance Visual)
- **Evidência:** Na captura `theme-medieval` (`m5-diag-metrics.json`), **`91` elementos DOM** dentro de `<main>` ainda computaram `rgb(189, 13, 242)` por classes hardcoded em 10/11 componentes (`ActiveQuestHero.tsx:74,295`, `SideQuestBar.tsx:67,294`, `GuildDashboardWidget.tsx:110-124,214,230,299,309`, `GuildOnboardingBanner.tsx:13-18,54`, `GuildRadarWidget.tsx:22,28,55,104,127`, `StatsGrid.tsx:218,230,244,251`, `RecentGames.tsx:85,154,205,213,226`, `Leaderboard.tsx:53-55,78,112,128,172-181,249`, `TrackedDealsAlert.tsx:66`). Além disso, `animate-pulse` infinito sem `motion-reduce:animate-none` e uso amplo de `transition-all`.
- **Escopo técnico:** Substituir todo `#bd0df2`, `#d946ef`, `#12001a` e `purple-*` hardcoded por tokens semânticos (`bg-theme-primary`, `text-theme-primary`, `border-theme-primary`, `accent-[var(--theme-primary)]`, `shadow-[0_0_20px_var(--theme-glow)]`, `bg-theme-card`, SVG `stroke="var(--theme-primary)"`). Aplicar `motion-reduce:animate-none` em todo `animate-pulse`, remover pulso decorativo de ícones estáticos e trocar `transition-all` por propriedades explícitas (`transition-colors`, `transition-transform`).
- **Decisão em lote:** `UX02-1A` — Preservar acento dourado/âmbar apenas em medalhas de Ouro, Platinas e badges `Main Quest` / `Recorde Histórico` (significado semântico), convertendo todo o resto para tokens do tema ativo?
- **Critério de aceite:** `medievalMagentaLeaks === 0` em `theme-medieval`; `0` `transition-all` em `src/components/dashboard/*`; todo `animate-pulse` acompanha `motion-reduce:animate-none`.

<a id="item-UX03"></a>

### Ficha `UX03` · Tier A · Acessibilidade WCAG AA (`<h1>`, ARIA, contraste, `focus-visible` e `data-testid`)

- **Pilar:** 4 (Acessibilidade & `web-design-guidelines`)
- **Evidência:** `h1Count: 0` em toda a página; `2` botões sem `aria-label` (`StatsGrid.tsx:241-255`); abas sem `role="tablist"`/`role="tab"`/`aria-selected` (`Leaderboard.tsx:91-118`); barras de XP sem `role="progressbar"` (`UserProfileWidget.tsx:160`, `GuildDashboardWidget.tsx:274`); textos `text-zinc-600` (~2.7:1) em `RecentGames.tsx:247`, `Leaderboard.tsx:221,263`, `SideQuestBar.tsx:64,73`; `data-testid` duplicado no feed (`activity-event-review` ×2, `activity-event-completed` ×2).
- **Escopo técnico:** Adicionar `<h1>` semântico (título discreto ou `sr-only`), `aria-label` + navegação teclado (`ArrowLeft`/`ArrowRight`) + `aria-live="polite"` em `StatsGrid`, ARIA tabs em `Leaderboard`, `role="progressbar"` + `aria-valuenow`/`min`/`max` em barras de XP, elevar `text-zinc-600` para `>= text-zinc-400`, aplicar `focus-visible:ring-2 focus-visible:ring-theme-primary` e incluir índice/ID no `data-testid` dos itens de `RecentActivity`.
- **Decisão em lote:** `UX03-1A` — Preferem `<h1>` `sr-only` (mantendo estética limpa sem header extra) ou cabeçalho `<h1>` visível discreto?
- **Critério de aceite:** `h1Count === 1`, `unlabeledButtons === 0`, `duplicateTestIds === []`, contraste WCAG AA em footers/labels secundários e navegação por teclado validada.

---

<a id="fase-04"></a>

## Fase 04 — Anti-Microtexto, Dual-Paradigm Mobile, Clean Code & Testes M5

- **IDs:** `UX04` (`Tier B`) · `B1` (`Tier C`) · `M2` (`Tier B`) · **Badge:** `UI/UX · Antes/Depois Playwright`
- **Arquivos envolvidos:** `src/components/dashboard/*`, `src/components/dashboard/GuildStatusCard.tsx` _(remover)_, `src/app/api/leaderboard` _(remover pasta vazia)_, `tests/dashboard.spec.ts`, `tests/dashboard-profile-query.spec.ts`, `tests/m5-audit-regressions.spec.ts` _(novo)_
- **Objetivo:** Erradicar microtexto e alvos táteis `< 44×44px`, ativar carrossel horizontal mobile no `GuildRadarWidget`, remover código morto, extrair `QuestHeroCard` compartilhado e restaurar 100% da suíte M5 com testes reais de regressão.

### PROMPT DA FASE 04 DE 05 _(copiar para 1 chat limpo)_

```text
[Gamers Aposentados · M5] · Fase 04 · UX04, B1, M2 · Anti-Microtexto, Dual-Paradigm Mobile, Clean Code & Testes M5

Leia APENAS: docs/audits/2026-12-30/audit-M5-dashboard-hub-prompt-e-plano.md (seções Protocolo Comum e Fase 04) e os arquivos listados na Fase 04. Não faça varredura global do repositório.

Comece SOMENTE EM LEITURA (sem editar código):
1. Diagnostique UX04, B1 e M2 confirmando linhas, microtextos (< 12px), alvos mobile (< 44×44px), duplicação ActiveQuestHero/SideQuestBar e falhas nos specs M5.
2. Apresente a ordem interna de execução (B1 → UX04 → M2), o plano de captura Antes/Depois Playwright e TODAS as dúvidas/decisões da Fase 04 em lote (UX04-1A, B1-1A, M2-1A).
3. Pare e aguarde um único "de acordo" antes de editar qualquer arquivo.

Após aprovação, execute B1 → UX04 → M2 em sequência respeitando o Protocolo Comum (01–08) e valide o "Depois" com impeccable detect --json + web-design-guidelines + Playwright headless (Desktop 1440×900 + Mobile 390×844) + Artifact comparativo + inspeção visual de 2–4 PNGs em MediaResolution: "medium".

Critérios de aceite da Fase 04:
- B1: GuildStatusCard.tsx e pasta vazia src/app/api/leaderboard removidos; QuestHeroCard extraído eliminando duplicação e eslint-disable; props/helpers mortos (userName, theme.border/badge) removidos; key determinístico nas listas.
- UX04: 0 microtexto < 12px no DOM mobile/desktop (GuildOnboardingBanner, GuildDashboardWidget, Leaderboard, TrackedDealsAlert); Intl.NumberFormat("pt-BR") + tabular-nums em métricas/BRL; alvos mobile >= 44×44px; GuildRadarWidget com snap-x no mobile; chips rápidos (+25%, 50%, 75%, 100%) e Escape no slider; CTA Randomizer no empty state de SideQuestBar; CSS válido (active:scale-[0.98], sem --tw-shadow-color inválido).
- M2: tests/dashboard.spec.ts, tests/dashboard-profile-query.spec.ts e tests/m5-audit-regressions.spec.ts 100% verdes em gamers_agent_db (0 tautologias).

Registre as evidências de cada ID da Fase 04 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

<a id="item-UX04"></a>

### Ficha `UX04` · Tier B · Anti-microtexto, `tabular-nums`, alvos `>= 44×44px`, carrossel mobile e paridade `QuestHeroCard`

- **Pilar:** 4 (UX/UI — `GEMINI.md` Tier 2 Dual-Paradigm & Anti-Microtexto)
- **Evidência:** `6` elementos `< 12px` no mobile (`GuildDashboardWidget.tsx:212` `10px`, `Leaderboard.tsx:157,175,238` `10px`, `TitleBadge` `11px`), mais `text-[9px]` em `GuildOnboardingBanner.tsx:18` e `text-[10px]` em `TrackedDealsAlert.tsx:78,82`; `20` alvos mobile `< 44×44px` (`Hall of Fame` 38px, `Sede da Guilda` 38px, `Ver Mural de Contratos` 40px, abas `Leaderboard` 28–30px, links de medalha `8×24px`, `Histórico` `69×16px`); `GuildRadarWidget.tsx:46-47` comenta carrossel mobile mas usa `grid-cols-1`; `TrackedDealsAlert.tsx:91` usa `.toFixed(2)` em vez de `Intl.NumberFormat("pt-BR")`; `SideQuestBar.tsx:56-79` sem CTA Randomizer; `active:scale-98` e `rgba(var(--tw-shadow-color),0.3)` inválidos.
- **Escopo técnico:** Elevar todo microtexto para `>= text-xs font-bold`; aplicar `Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })` e `tabular-nums`; ampliar controles interativos mobile para `min-h-[44px] min-w-[44px]` (tornando o card inteiro de medalha clicável); aplicar `flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4` em `GuildRadarWidget`; adicionar chips rápidos de progresso + tecla `Escape` no slider e CTA `"Ir ao Randomizer"` no empty state de Side Quest; corrigir classes Tailwind inválidas.
- **Decisão em lote:** `UX04-1A` — Caso `TitleBadge` (`src/components/ui/title-badge.tsx`, M0) seja responsável pelo único `11px` restante, ajustar localmente via prop/className em M5 para não vazar escopo para M0? _(Recomendado: sim, override `text-xs` em `UserProfileWidget`.)_
- **Critério de aceite:** `microtextCount === 0` no desktop e mobile; alvos interativos principais mobile `>= 44×44px`; carrossel horizontal real no mobile em `GuildRadarWidget`; formatação BRL com vírgula.

<a id="item-B1"></a>

### Ficha `B1` · Tier C · Limpeza de código morto, extração `QuestHeroCard` e `key` determinístico

- **Pilar:** 5 (Clean Code & Tipagem TypeScript)
- **Evidência:** `src/components/dashboard/GuildStatusCard.tsx` (257 linhas, **0 imports** em `src/`/`tests/`, texto legado `"Guilda dos Fundadores"` / `"Matheus & Lucas"`); diretório vazio `src/app/api/leaderboard` sem `route.ts`; duplicação de ~300 linhas entre `ActiveQuestHero.tsx` e `SideQuestBar.tsx` (com `eslint-disable react-hooks/set-state-in-effect`); props/helpers mortos (`userName` em `ActiveQuestHero.tsx:36,42`, `theme.border`/`theme.badge` não aplicados); `key={idx}` em listas dinâmicas (`RecentGames.tsx:220`, `Leaderboard.tsx:124`, `GuildRadarWidget.tsx:143`); inconsistência `"Abandonado"` vs `"Dropado"`.
- **Escopo técnico:** Remover `GuildStatusCard.tsx` e `src/app/api/leaderboard`; extrair `QuestHeroCard.tsx` reutilizado por `ActiveQuestHero` e `SideQuestBar` (eliminando duplicação e `eslint-disable` via `key={game.id}` no estado interno ou derivação limpa); remover props/variáveis mortas; usar chaves determinísticas (`event.id`/composta, `player.id`, `m.id || m.name`); unificar terminologia para `"Dropado"`.
- **Decisão em lote:** `B1-1A` — Confirmar exclusão de `GuildStatusCard.tsx` (0 imports) e `src/app/api/leaderboard` (diretório vazio)?
- **Critério de aceite:** `GuildStatusCard.tsx` e `src/app/api/leaderboard` removidos; `QuestHeroCard.tsx` compartilhado sem `eslint-disable`; zero `key={idx}` nas listas alteradas.

<a id="item-M2"></a>

### Ficha `M2` · Tier B · Reparo dos specs M5 e criação de `tests/m5-audit-regressions.spec.ts`

- **Pilar:** 5 (Cobertura de Testes & Regressão)
- **Evidência:** `tests/dashboard-profile-query.spec.ts:78-80` procura labels em inglês (`"Email"`, `"Password"`, `"Log in"`) após a localização PT-BR de `/login` em M1; `tests/dashboard.spec.ts:19-25` falha em `/` deslogado procurando link `Quests`; `tests/dashboard.spec.ts:37-43` tem asserção tautológica `expect(count).toBeGreaterThanOrEqual(0)` procurando `"Atividade Recente"` (o título real é `"Histórico do Asilo"`).
- **Escopo técnico:** Atualizar seletores PT-BR em `dashboard-profile-query.spec.ts`; corrigir `dashboard.spec.ts` (sem tautologia e alinhado ao comportamento real de `/`); criar `tests/m5-audit-regressions.spec.ts` cobrindo: (1) isolamento multi-tenant de `rawRandomReviews` e `getReviews()` (`C1`/`C2`), (2) `ONLY_MAIN` ocultando Side Quest (`A1`), (3) renderização de título/pill/nominador quando `cover_url === null` (`C3`), (4) consistência de nível `UserProfileWidget` == `Leaderboard` e ausência de `alert()` (`A2`), (5) `h1Count === 1` e `0` botões sem `aria-label` (`UX03`).
- **Decisão em lote:** `M2-1A` — Em `dashboard.spec.ts`, autenticar com usuário efêmero nos testes que validam navegação (`Quests`/`Histórico do Asilo`) e manter 1 smoke deslogado?
- **Critério de aceite:** 100% dos testes em `tests/dashboard.spec.ts`, `tests/dashboard-profile-query.spec.ts` e `tests/m5-audit-regressions.spec.ts` verdes em `gamers_agent_db`.

---

<a id="fase-05"></a>

## Fase 05 — Homologação Final & Fechamento do Módulo M5

- **IDs:** `H1` (`Tier A`) · `H2` (`Tier A` · `UI/UX`)
- **Arquivos envolvidos:** apenas execução de verificações, Artifact visual final e atualização do Tracker em `docs/audits/MODULOS_E_AUDITORIA.md` + Registro de Execução deste `.md`.
- **Objetivo:** Comprovar tecnicamente e visualmente todas as correções das Fases 01–04 com zero regressões e encerrar M5 como `Auditado e corrigido`.

### PROMPT DA FASE 05 DE 05 _(copiar para 1 chat limpo)_

```text
[Gamers Aposentados · M5] · Fase 05 · H1, H2 · Homologação Final & Fechamento do Módulo M5

Leia APENAS: docs/audits/2026-12-30/audit-M5-dashboard-hub-prompt-e-plano.md (seções Protocolo Comum, Fase 05 e Registro de Execução). Não faça varredura global do repositório e não edite código de aplicação salvo se encontrar regressão (nesse caso, reporte antes).

Comece SOMENTE EM LEITURA:
1. Confira que C1–B1 e M2 estão marcados como Concluídos no Registro de Execução.
2. Apresente o checklist de homologação H1/H2 e aguarde um único "de acordo".

Após aprovação, execute H1 → H2:
- H1: npx tsc --noEmit, npm run lint (focado em M5), suíte M5 completa em gamers_agent_db (dashboard.spec.ts, dashboard-profile-query.spec.ts, m5-audit-regressions.spec.ts), npm run build, impeccable detect --json e checklist web-design-guidelines.
- H2: Captura visual Playwright headless final (Desktop 1440×900 + Mobile 390×844) cobrindo temas cyberpunk, theme-medieval e theme-pixel, telemetria DOM (0 overflow, h1=1, 0 unlabeled, 0 microtext, 0 magenta leaks em medieval), Artifact Markdown comparativo e inspeção visual de 2–4 PNGs em MediaResolution: "medium".
- Atualize o status de M5 em docs/audits/MODULOS_E_AUDITORIA.md para "Auditado e corrigido".

Critérios de aceite da Fase 05:
- H1 e H2 100% verdes com delta = 0 e evidências registradas em cada linha do Registro de Execução.

Registre as evidências de cada ID da Fase 05 no Registro de Execução do plano unificado. Fim da auditoria do módulo M5.
```

<a id="item-H1"></a>

### Ficha `H1` · Tier A · Gate técnico final (`tsc`, `lint`, testes M5, `build`, `detect`)

- **Pilar:** Homologação Técnica
- **Escopo:** Executar `npx tsc --noEmit`, ESLint focado nos arquivos de M5, todos os specs M5 contra `gamers_agent_db` (`delta = 0`), `npm run build`, `impeccable detect --json "src/app/(main)/page.tsx" "src/components/dashboard"` e checklist `web-design-guidelines`.
- **Critério de aceite:** Todos os comandos com exit `0`; `0` regressões; relatório de comandos e saídas anexado ao Registro de Execução.

<a id="item-H2"></a>

### Ficha `H2` · Tier A · Verificação visual final multi-tema Playwright headless & fechamento Tracker

- **Pilar:** Homologação Visual (`UI/UX`)
- **Escopo:** Capturar estado final via Playwright headless (`1440×900` + `390×844`) nos temas `cyberpunk`, `theme-medieval` e `theme-pixel` (incluindo estado com e sem `cover_url`); confirmar telemetria DOM limpa (`h1Count=1`, `horizontalOverflow=false`, `unlabeledButtons=0`, `microtextCount=0`, `medievalMagentaLeaks=0`, `consoleErrors=0`); gerar Artifact Markdown comparativo Antes × Depois; inspecionar 2–4 PNGs em `MediaResolution: "medium"`; atualizar linha `M5` em `docs/audits/MODULOS_E_AUDITORIA.md` para `Auditado e corrigido`.
- **Critério de aceite:** Artifact visual entregue com PNGs inspecionados e Tracker atualizado.

---

<a id="dependencias"></a>

## Dependências entre Fases e Correções

1. **Segurança antes de domínio (`Fase 01 → Fase 02`):** `C1` (isolamento multi-tenant em `page.tsx`), `C2` (`getReviews()` na fronteira M5↔M6) e `A1` (`ONLY_MAIN` + `TrackedDealsAlert`) definem exatamente quais queries e estados chegam aos componentes antes de refatorar lógica de gamificação (`A2`) ou otimizar `select`s (`M1`).
2. **Resiliência antes de layout (`Fase 02 → Fase 03`):** `C3` (quest sem `cover_url`) e `A2` (confirmação inline + zero `alert()` + nível unificado) estabilizam o DOM funcional dos cards antes da reestruturação visual de primeira dobra (`UX01`), migração de tokens multi-tema (`UX02`) e camada semântica WCAG AA (`UX03`).
3. **Extração antes de polimento e testes (`B1 → UX04 → M2` na Fase 04):** Extrair `QuestHeroCard` (`B1`) _antes_ de aplicar microtextos/alvos táteis/chips de progresso (`UX04`) evita aplicar os mesmos ajustes duas vezes em `ActiveQuestHero` e `SideQuestBar`. `M2` fecha a fase travando em teste todas as invariantes estabilizadas nas Fases 01–04.
4. **Gate final consolidado (`Fase 04 → Fase 05`):** `H1` (build/tsc/specs) e `H2` (captura multi-tema + fechamento Tracker) só executam após todos os IDs `C1–B1` e `M2` estarem concluídos.

---

<a id="registro"></a>

## Registro de Execução & Referências

|    ID    | Fase |    Data    |   Estado    | Evidências e testes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Pendências                                                                                                                                                                                                                               |
| :------: | :--: | :--------: | :---------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  **C1**  |  01  | 2026-12-30 | `Concluído` | `[BY DESIGN]` aprovado pelo usuário: `rawRandomReviews` em `src/app/(main)/page.tsx` mantém amostra pública global com `ORDER BY RANDOM() LIMIT 5` e projeção mínima pública (opiniões diversas entre guildas). Feed da guilda (`recentReviews`, `recentProgress`) padronizado para reutilizar `guildMemberIds` e manter isolamento estrito ao lado de `recentPools` e `recentNominations`. `npx tsc --noEmit` + `npx eslint` exit `0`.                                                                                                                                                                                                                                                                                                                                                                                                                    | Na Fase 04 (`M2`), ajustar expectativa de teste para reviews globais `[BY DESIGN]` e isolamento apenas do feed da guilda.                                                                                                                |
|  **C2**  |  01  | 2026-12-30 | `Concluído` | `src/app/lib/data.ts`: `import { auth }` movido para o topo; `getReviews(limit = 100)` exige sessão (`[]` se deslogado), aplica clamp defensivo (`1..200`) com `take: safeLimit` e mantém escopo global comunitário `[BY DESIGN]` aprovado pelo usuário (sem filtro de guilda). Compatibilidade preservada com `src/app/(main)/reviews/page.tsx`. `npx tsc --noEmit` + `npx eslint` exit `0`.                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Na Fase 04 (`M2`), validar `getReviews()` sem sessão (`[]`), com `take` limitado e escopo global autenticado.                                                                                                                            |
|  **A1**  |  01  | 2026-12-30 | `Concluído` | `src/app/(main)/page.tsx`: flag `isOnlyMainMode` unifica `latestSidePool` e impede consulta de `userActiveSideProgress` em guildas `ONLY_MAIN`; Bloco 2 prioriza progresso no `winner_game_id` da guilda ativa (evitando sobreposição por quest `ACTIVE` de outra guilda) e JSX oculta `<SideQuestBar />` expandindo `<ActiveQuestHero />`. `src/components/dashboard/TrackedDealsAlert.tsx`: guards de shape para `localStorage` (teto `50` itens) e resposta da API, além de `AbortController` no cleanup e silenciamento de `AbortError`. `npx tsc --noEmit` + `npx eslint` exit `0`.                                                                                                                                                                                                                                                                   | Testes automatizados E2E/unitários de `ONLY_MAIN` e `TrackedDealsAlert` previstos na Fase 04 (`M2`).                                                                                                                                     |
|  **C3**  |  02  | 2026-12-30 | `Concluído` | `ActiveQuestHero.tsx` e `SideQuestBar.tsx`: bloco de conteúdo (pill `Main Quest`/`Side Quest`, `SpecialReleaseBadge`, `<h2>` e `Indicado por`) movido para fora do condicional `game.cover_url`, mantendo placeholder 3:4 estilizado (`Gamepad2` / `Compass`) apenas na área da capa. `npx tsc --noEmit` + `npx eslint` exit `0`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Teste E2E com `cover_url === null` previsto na Fase 04 (`M2`).                                                                                                                                                                           |
|  **A2**  |  02  | 2026-12-30 | `Concluído` | `GuildDashboardWidget.tsx`: match exato (`matchesGuildReward`) sem `.includes()` nem fallbacks `Math.max(2/3, guild.level)`; `stats` tipado com `totalPlatinums?` (mantendo `totalHoursPlayed?` compatível) e grid `3` colunas (`Zerados` · `Platinas` · `Potes`). `page.tsx` + `Leaderboard.tsx`: fonte única `calculateLevelFromXP(xp_points).level` (eliminando drift `Lvl 9` vs `Nível 14`); aba `Duelo Fundadores` exibida apenas quando `players.length === 2` com fallback automático para `Geral` (`0`, `1`, `3+` membros). `ActiveQuestHero.tsx` e `SideQuestBar.tsx`: `0` `alert()`, erro inline `role="alert"`, confirmação inline em 2 passos para `COMPLETAR` e `DROPAR`, spinner `Loader2` e `try/catch/finally`. `npx tsc --noEmit` + `npx eslint` exit `0` (`0` erros; 4 warnings pré-existentes de `eslint-disable` pendentes para `B1`). | Specs de regressão (`A2`) previstos na Fase 04 (`M2`).                                                                                                                                                                                   |
|  **M1**  |  02  | 2026-12-30 | `Concluído` | `src/app/(main)/page.tsx`: adicionados `QUEST_GAME_SELECT` e `ACTIVITY_GAME_SELECT`; removidos todos os `include: { game: true }` e `include: { winner_game: true }` (e `level: true` não usado em `guildMembersWithCompleted`), mantendo `currentUserProfile.gameProgress` consolidado no mesmo `findUnique` (`dashboard-profile-query.spec.ts`). `StatsGrid.tsx`: timers `setTimeout` guardados em `useRef` com cleanup `clearTimeout` no unmount; removida prop `priority` de ambos `<Image />` below-the-fold. `npx tsc --noEmit` + `npx eslint` exit `0`.                                                                                                                                                                                                                                                                                             | Validação de performance/LCP final na Fase 05 (`H1`/`H2`).                                                                                                                                                                               |
| **UX01** |  03  | 2026-12-30 | `Concluído` | Banners panorâmicos `w-full` (`UserProfileWidget` + `GuildDashboardWidget`, `5-4-3`) restaurados por preferência explícita do usuário (`activeQuestTopYDesktop: 857px`, `[BY DESIGN]`) com anti-truncamento em `h2` (`"Comandante Aposentado"` e `"ESQUADRÃO DIAGNÓSTICO"` completos em `cyberpunk` e `theme-medieval`) e `whitespace-nowrap` no header `"XP da Guilda"`. `GuildRadarWidget` retrabalhado em painel `.glass-card` editorial unificado (mesma linguagem de `Histórico do Asilo` / `Fila do INSS`, 1 linha por guilda sem truncar nomes, `INITIAL_VISIBLE = 4` + botão `Mostrar mais N esquadrões`). `StatsGrid`: `h3` em `36px` e setas no header. `RecentGames`: empty state simétrico. `npx tsc --noEmit`, `npx eslint`, `impeccable detect --json` (`[]`) e `next build` exit `0`.                                                       | Na Fase 04 (`UX04`): refinar `tracking`/`padding` de `ZERADOS`/`PLATINAS`/`POTES` em `GuildDashboardWidget` (`theme-medieval` `1440px`). Carrossel mobile em `GuildRadarWidget` dispensado (lista editorial `.glass-card` sem overflow). |
| **UX02** |  03  | 2026-12-30 | `Concluído` | Migrados 10/10 componentes M5 para tokens CSS reais (`var(--theme-primary)`, `rgba(var(--theme-primary-rgb), ...)`, `var(--theme-title-accent)`, `var(--theme-glow)`) e SVG `SilverMedalIcon` com `stroke="var(--theme-primary)"`. Varredura estática `#bd0df2\|#d946ef\|#12001a\|purple-\|#a855f7\|transition-all`: `0` ocorrências nos 10 arquivos M5. Adicionado `motion-reduce:animate-none` nos `animate-pulse` e `animate-fade-in-up`/`animate-in`. Playwright `theme-medieval`: `24 → 1` vazamento residual. `impeccable detect --json` → `[]`.                                                                                                                                                                                                                                                                                                     | O `1` vazamento residual em `theme-medieval` vem de `src/components/profile/banner-fx-overlay.tsx:126` (fora dos 11 arquivos de M5).                                                                                                     |
| **UX03** |  03  | 2026-12-30 | `Concluído` | Adicionado `<h1 className="sr-only">` em `page.tsx` (`h1Count: 0 → 1`). `StatsGrid`: `<section aria-roledescription="carrossel">`, `ArrowLeft`/`ArrowRight`, `aria-live="polite"`, botões com `aria-label` (`unlabeledButtonsCount: 2 → 0`). `Leaderboard`: `role="tablist"`/`tab`/`tabpanel` + `aria-selected` + setas. Barras XP em `UserProfileWidget`/`GuildDashboardWidget`: `role="progressbar"` (`progressbarCount: 2 → 4`). Contraste elevado para `>= text-zinc-400` (removido `opacity-60` em `SideQuestBar`), `focus-visible:ring-2` nos controles e `data-testid` únicos com índice em `RecentGames` (`duplicateTestIds: 2 → 0`). Artifact visual: `fase03-antes-depois.md`.                                                                                                                                                                   | Specs automatizados de acessibilidade previstos na Fase 04 (`M2`).                                                                                                                                                                       |
| **UX04** |  04  | 2026-12-30 | `Concluído` | `TrackedDealsAlert.tsx`: `text-[10px] → text-xs`, `Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })` + `tabular-nums` (`(R$ 49,90)`), `min-h-[44px]` e `X` `h-11 w-11`. `UserProfileWidget.tsx`: override local `<TitleBadge className="text-xs" />` (sem tocar M0) e `Hall of Fame` `min-h-[44px]`. `GuildDashboardWidget.tsx`: grid panorâmico ajustado para `5-3-4` com `whitespace-nowrap` em `ZERADOS`/`PLATINAS`/`POTES` (sem truncamento) e `Sede da Guilda` `min-h-[44px]`. `GuildOnboardingBanner.tsx`: botões `min-h-[44px]`. `GuildRadarWidget.tsx`: lista editorial mantida (`UX04-1B`), `Explorar Quests` e `Mostrar mais` `min-h-[44px] sm:min-h-[40px]`. `Leaderboard.tsx`: abas `min-h-[44px]`, cards inteiros de medalha `Main`/`Side` como `<Link min-h-[44px]>`, XP formatado com `toLocaleString("pt-BR")`. `StatsGrid.tsx`: setas `h-11 w-11`, `Ver Todas` `min-h-[44px]`. `QuestHeroCard.tsx`: chips rápidos `+25%`/`50%`/`75%`/`100%`, `Escape` para cancelar, `tabular-nums`, CTA `Ir ao Randomizer` na Side Quest vazia e todos os controles `min-h-[44px]`. Telemetria Playwright (`fase04-antes-depois.md`): `microtextDesktop: 2→0`, `microtextMobile: 3→0`, `smallTargetsControlsMobile: 16→0`, `sliderQuickChips: ["+25%","50%","75%","100%"]`, `escapeClosedSlider: true`, `sideQuestHasRandomizerCta: true`, `impeccable detect --json`: `[]`. | Homologação final multi-tema na Fase 05 (`H2`). |
|  **B1**  |  04  | 2026-12-30 | `Concluído` | Removidos `src/components/dashboard/GuildStatusCard.tsx` (`0` imports) e diretório vazio `src/app/api/leaderboard`. Criado `src/components/dashboard/QuestHeroCard.tsx` compartilhado (sem `useEffect`, sem `eslint-disable`, reset via `key={game.id}` e `draftPercentage`, sem `userName` nem `theme.border`/`theme.badge` mortos, terminologia unificada `"Dropado"`). `ActiveQuestHero.tsx` e `SideQuestBar.tsx` reduzidos a wrappers finos; prop `userName` removida de `src/app/(main)/page.tsx`; `tests/item-1-5-lote-2-polish.spec.ts` (`1.5.9`) atualizado para validar `QuestHeroCard`. Chaves determinísticas sem `idx` em `RecentGames.tsx` e `GuildRadarWidget.tsx`. `npx tsc --noEmit` + `npx eslint` exit `0` (`0` erros, `0` warnings). | Nenhuma. |
|  **M2**  |  04  | 2026-12-30 | `Concluído` | `tests/dashboard-profile-query.spec.ts`: alinhado `select` enxuto (`M1`) e seletores PT-BR (`#email`, `#password`, `button[type="submit"]`, `waitForSelector`). `tests/dashboard.spec.ts`: smoke deslogado (`h1=1`, `0` JS errors) + suíte autenticada com fixture efêmera em `gamers_agent_db` validando navegação, `StatsGrid`, `Histórico do Asilo` (sem tautologia), `Fila do INSS` e CTA Randomizer. Criado `tests/m5-audit-regressions.spec.ts` cobrindo `C1` (isolamento feed + review global `[BY DESIGN]`), `C2` (contrato `auth()` + `take`), `A1` (`ONLY_MAIN` + `TrackedDealsAlert` malformado/BRL), `C3` (`cover_url === null`), `A2` (nível unificado ignorando `level: 99`, confirmação 2 passos, `0` `alert()`, `1` vs `2` membros) e `UX03`/`UX04` (`h1=1`, `0` unlabeled, `0` duplicateTestIds, `progressbar`, `tablist`, `0` microtext, chips `+25%/50%/75%/100%`, `Escape`). Execução em `gamers_agent_db`: **9/9 PASS (29.9s)**. | Nota pré-existente fora de M5: `tests/item-1-5-lote-2-polish.spec.ts:88` falha esperando `"guild_id: null"` diretamente em `getRandomizerStatus` (`src/app/lib/quest-actions.ts`). |
|  **H1**  |  05  | 2026-12-31 | `Concluído` | Gate técnico final `100%` verde (sem edição em `src/**`/`tests/**`): `npx tsc --noEmit` exit `0` (`0` erros); `npx eslint` (M5 + 3 specs) exit `0` (`0` erros, `0` warnings); `impeccable.cmd detect --json "src/app/(main)/page.tsx" "src/components/dashboard"` → `[]` (exit `0`); checklist `web-design-guidelines` aprovado nos 12 arquivos de M5 (nota cosmética menor: `TrackedDealsAlert.tsx:143` `<Trophy />` sem `aria-hidden`); suíte Playwright M5 em `gamers_agent_db` (`dashboard.spec.ts`, `dashboard-profile-query.spec.ts`, `m5-audit-regressions.spec.ts`): **9/9 PASS (`34.9s`, `delta = 0`)**; `npm run build` exit `0` (compilado em `6.9s`, TS em `9.6s`, `26/26` rotas); porta `3000` livre. | Nenhuma. |
|  **H2**  |  05  | 2026-12-31 | `Concluído` | Captura visual multi-tema Playwright headless (`scratch/m5-h2-visual-homologation.mjs`, porta isolada `3198`, `gamers_agent_db`, fixtures limpas em `finally`, `dbUser.equipped_theme` sincronizado por tema) em Desktop `1440×900` + Mobile `390×844` para `cyberpunk`, `theme-medieval` e `theme-pixel`. Telemetria (`m5-h2-metrics.json`): `horizontalOverflow=false` (6/6), `h1Count=1`, `unlabeledButtons=0`, `duplicateTestIds=[]`, `smallTargetsMobileCount=0`, `m5MagentaLeaksCount=0` em `theme-medieval` e `theme-pixel`, `microtextCount=0` em `cyberpunk` e `theme-medieval`, `coverNullQuestVerified=true`, `levelConsistency=true` (`Lvl 8 == Nível 8`, ignorando DB `level: 99`), `consoleErrors=[]`, `pageErrors=[]`. PNGs inspecionados em `MediaResolution: "medium"`; Artifact comparativo: `fase05-homologacao-m5.md`. | Fronteiras externas: `1` vazamento magenta residual em `src/components/profile/banner-fx-overlay.tsx:126` (M7, aprovado em `H2-1A`); `9` itens `< 12px` e largura de `Press Start 2P` apenas em `theme-pixel` (escala global M0). |

### Documentos de Referência

- Manifesto de Módulos: [`docs/audits/MODULOS_E_AUDITORIA.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/MODULOS_E_AUDITORIA.md)
- Schema Prisma: [`prisma/schema.prisma`](file:///c:/Users/mathe/Desktop/gamers-aposentados/prisma/schema.prisma)
- Calibração Impeccable: [`.agent/skills/impeccable/reference/project-calibration.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/.agent/skills/impeccable/reference/project-calibration.md)
- Diretrizes Web Interface: [`.agent/skills/web-design-guidelines/command.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/.agent/skills/web-design-guidelines/command.md)
- Script reutilizável de captura visual: [`scripts/visual-capture.mjs`](file:///c:/Users/mathe/Desktop/gamers-aposentados/scripts/visual-capture.mjs)
- Rotas & dados de M5: [`src/app/(main)/page.tsx`](<file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/page.tsx>) · [`src/app/lib/data.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/data.ts)
