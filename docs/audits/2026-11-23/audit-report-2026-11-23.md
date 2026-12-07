# 🛡️ Relatório de Auditoria Completa — Bugs, Segurança, Performance e Qualidade

> **Projeto:** Gamers Aposentados  
> **Auditores:** `@debugger` & `@security-auditor`  
> **Data:** 23 de Novembro de 2026  
> **Status dos Checks Estáticos:** ✅ TypeScript (`npx tsc --noEmit`: 0 erros) | ⚠️ ESLint (`npm run lint`: 0 erros, 62 warnings) | ⚠️ Security Scan (sem security headers em `next.config.ts`)  
> **Escopo Analisado:** `src/auth*.ts`, `src/proxy.ts`, `src/app/lib/`, `src/app/api/`, `src/app/(main)/`, `src/components/`, `src/lib/`, `src/services/`, `prisma/schema.prisma`, `next.config.ts`, `package.json`

---

## 📋 Status da Auditoria Anterior (06/11/2026)

Todos os itens pendentes de `docs/audits/2026-11-06/audit-report-2026.md` foram verificados:
- ✅ **1.1 Injeção em Guilda dos Fundadores (`src/app/lib/actions.ts`)** — Corrigido.
- ✅ **1.2 Fallback de Fundadores em `getRandomizerStatus` (`src/app/lib/quest-actions.ts`)** — Corrigido *(porém restou um fallback residual em `pool-actions.ts:57-65`, documentado abaixo)*.
- ✅ **1.3 Filtro Hardcoded no Histórico (`src/app/lib/history-actions.ts`)** — Corrigido.
- ✅ **1.4 Vazamento em `getPastIncompleteGames` (`src/app/lib/pool-actions.ts`)** — Corrigido *(porém falta verificação de membership/auth para `targetGuildId`, documentado abaixo)*.
- ℹ️ **Itens `[BY DESIGN]` preservados (não re-sinalizados):** `ORDER BY RANDOM()` no dashboard (`src/app/(main)/page.tsx`) e paleta Cyberpunk Neon `#bd0df2` (exceção oficial em `GEMINI.md`).

---

## 📑 Sumário Executivo

| Categoria | 🔴 Crítico | 🟠 Alto | 🟡 Médio | 🟢 Baixo |
| :--- | :---: | :---: | :---: | :---: |
| **1. Bugs Críticos & Integridade de Dados** | 4 | 6 | 5 | 2 |
| **2. Segurança (OWASP 2025)** | 4 | 5 | 4 | 1 |
| **3. Performance & Memory Leaks** | 0 | 3 | 3 | 1 |
| **4. Qualidade de Código, Tipos & A11y** | 0 | 1 | 4 | 3 |

---

## 🚨 1. Bugs Críticos & Erros de Lógica

### 1.1 [RESOLVIDO] Barra de Progresso do Notice Board Soma Porcentagens Cumulativas (>100%) e Auto-Scroll Quebrado
* **Arquivo:** [`src/components/contracts/NoticeBoardMuralClient.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/contracts/NoticeBoardMuralClient.tsx#L105)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/notice-board-mural-fixes.spec.ts`)
* **Severidade:** 🔴 **Crítica (Bug Funcional Visível ao Usuário)**
* **Solução Aplicada:**
  - Criado helper puro `calculateCampaignProgressPercentage()` em [`src/lib/notice-board-utils.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/notice-board-utils.ts) calculando o maior marco cumulativo concluído (`[0, 100]`, isolado por `currentUserId`).
  - Alinhado o atributo do card para `data-active-card` (correspondendo ao `querySelector` do auto-scroll) e removido o prefixo `+` do badge `{contract.progress_percentage}% Total`.
  - Separada a prop `canClearContracts` (`isRandomizerPlayer(userEmail)`) em [`src/app/(main)/board/page.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/board/page.tsx) para ocultar "Clear Contracts" de membros comuns.
* **Detalhes (Original):**
  1. **Cálculo de Progresso Incorreto (L228–231):** Cada `CampaignContract.progress_percentage` armazena a porcentagem **cumulativa** (ex.: `25, 50, 75, 100` em `notice-board-actions.ts:199-202`). Porém o componente **soma** os valores dos contratos concluídos com `.reduce((acc, c) => acc + c.progress_percentage, 0)`, resultando em `25 + 50 + 75 + 100 = 250%` (ou até `449%` em trilhas de 8 contratos). Deveria usar `Math.max(0, ...completedPercentages)`.
  2. **Seletor de Auto-Centralização Quebrado (L105 vs L397):** O `useEffect` busca `container.querySelector('[data-active-card="true"]')`, mas o card renderiza `data-active={isAvailable ? "true" : "false"}`. A divergência de nome de atributo impede que o scroll horizontal centralize o contrato ativo.
  3. **Botão "Clear Contracts" Exibido para Membros Comuns (L326):** Renderizado para qualquer `isPlayer` (qualquer membro da guilda), enquanto a Server Action `clearNoticeBoardAction` rejeita todos exceto `isRandomizerPlayer(email)`.

---

### 1.2 [RESOLVIDO] Corrupção de `quest_type` Compartilhado Quebra Quests Pessoais e Limites de Slot
* **Arquivos:** [`src/app/lib/personal-quest-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/personal-quest-actions.ts#L105-L168), [`src/app/lib/user-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/user-actions.ts#L155-L163)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/game-progress-quest-type-isolation.spec.ts`)
* **Severidade:** 🔴 **Crítica (Integridade de Dados & Regra de Negócio)**
* **Solução Aplicada:**
  - Adicionada coluna `quest_type QuestType?` + índice composto `@@index([user_id, status, quest_type])` em `GameProgress` ([`prisma/schema.prisma`](file:///c:/Users/mathe/Desktop/gamers-aposentados/prisma/schema.prisma)) com migration SQL e backfill ([`20261201110000_add_quest_type_to_game_progress`](file:///c:/Users/mathe/Desktop/gamers-aposentados/prisma/migrations/20261201110000_add_quest_type_to_game_progress/migration.sql)).
  - Criados `resolveProgressQuestType()` e `buildProgressQuestTypeWhere()` em [`src/lib/quest-validation.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/quest-validation.ts) e propagados em Quests Pessoais, Pools, Special Games, `resumeDroppedQuest`, Dashboard (`/`), Notice Board (`/board`), Perfil (`/profile`), Histórico e Motores de XP (individual e guilda).
* **Detalhes (Original):**
  - `Game.quest_type` vive na tabela global `games` (com `igdb_id @unique`), e `setFavoriteGamesBase` (`user-actions.ts:160`) cria todo jogo favoritado com `quest_type: "SIDE_QUEST"`.
  - Se um usuário escolhe esse jogo como **Main Quest pessoal** (`setPersonalActiveQuest` / `rollPersonalQuest`):
    1. A trava (L105–118) verifica se há `GameProgress` ativo com `game.quest_type === "MAIN_QUEST"` → encontra 0.
    2. O jogo já existe no banco com `quest_type: "SIDE_QUEST"` (L123–132), então `GameProgress` é marcado como `ACTIVE` sem alterar `quest_type`.
    3. `getUserPersonalActiveQuests` (L57–58) classifica o jogo em `activeSide` (sobrescrevendo visualmente a Side Quest), `activeMain` continua `null`, e o usuário consegue ativar infinitas Main Quests simultâneas.

---

### 1.3 [RESOLVIDO] Race Conditions em Operações Críticas (Potes Duplicados, Votos Concorrentes e Gasto Negativo de Tokens de IA)
* **Arquivos:**
  - [`src/app/lib/special-game-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/special-game-actions.ts#L105-L450)
  - [`src/app/lib/notice-board-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/notice-board-actions.ts#L23-L190)
  - [`src/app/lib/pool-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/pool-actions.ts#L258-L290)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/race-conditions-concurrency.spec.ts`)
* **Severidade:** 🔴 **Crítica (Concorrência & Consumo Indevido de API)**
* **Solução Aplicada:**
  - `special-game-actions.ts`: Adicionado lock pessimista `FOR UPDATE` na guilda em `proposeSpecialGame` e na proposta em ambos os fluxos (aprovação/rejeição) de `voteSpecialGameProposal`, além de revalidação de quest ativa dentro da transação antes de aceitar.
  - `notice-board-actions.ts`: Reserva atômica de 1 token via `updateMany` (`notice_board_tokens > 0` e sem cooldown) **antes** da chamada de IA, com estorno automático (`increment: 1`) em caso de erro ou colisão concorrente `P2002` (retornando `{ success: true, cached: true }`).
  - `pool-actions.ts`: Adicionado lock pessimista `SELECT id FROM guilds ... FOR UPDATE` em `saveSelections` antes do `findFirst`/`create` do pote `OPEN`.
* **Detalhes (Original):**
  1. **`voteSpecialGameProposal` (`special-game-actions.ts:196-414`):** Valida `proposal.status !== "PENDING"` **fora** da `$transaction` e não aplica lock pessimista (`SELECT ... FOR UPDATE`). Dois votos simultâneos atingem quórum em paralelo e criam **duas `Pool` fechadas duplicadas** para a mesma proposta. Além disso, nunca revalida `getRandomizerStatus` dentro da transação (pode ativar um jogo especial mesmo se um sorteio regular acabou de travar a categoria). `proposeSpecialGame` (L106–151) também sofre de TOCTOU, permitindo múltiplas propostas `PENDING` simultâneas.
  2. **`generateNoticeBoardAction` (`notice-board-actions.ts:31-151`):** Verifica `currentTokens <= 0` **antes** da chamada lenta de IA (`generateContractsForGame`, ~5–15s) e só executa `notice_board_tokens: { decrement: 1 }` **depois**. Um usuário com 1 token pode disparar 10 requisições paralelas para jogos distintos, consumindo 10 gerações pagas de Gemini e deixando `notice_board_tokens` negativo (`-9`). Duas requisições simultâneas para o mesmo `gameId` também pagam duas vezes à IA antes de a segunda falhar com `P2002` em `@@unique([game_id, sequence_order])`.
  3. **`saveSelections` (`pool-actions.ts:260-286`):** O lock `SELECT ... FOR UPDATE` ocorre **após** `findFirst` + `create`. Dois membros salvando seleções ao mesmo tempo quando ainda não existe pote `OPEN` criam **dois potes `OPEN` duplicados** para o mesmo `(guild_id, type)`.

---

### 1.4 [RESOLVIDO] Revalidação para Rota Inexistente (`/dashboard`) e Dessincronização Sistêmica de XP de Guilda
* **Arquivos:**
  - [`src/lib/guild-gamification-sync.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/guild-gamification-sync.ts)
  - [`src/app/lib/guild-gamification-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/guild-gamification-actions.ts)
  - [`src/app/lib/notice-board-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/notice-board-actions.ts)
  - [`src/app/lib/review-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/review-actions.ts)
  - [`src/app/lib/quest-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/quest-actions.ts)
  - [`src/app/lib/gamification-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/gamification-actions.ts)
  - [`src/app/lib/personal-quest-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/personal-quest-actions.ts), [`pool-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/pool-actions.ts), [`special-game-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/special-game-actions.ts)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-1-4-revalidation-guild-xp-sync.spec.ts`)
* **Severidade:** 🔴 **Crítica (Cache Stale & Gamificação Inconsistente)**
* **Solução Aplicada:**
  - Removidas todas as chamadas `revalidatePath` para rotas inexistentes (`/dashboard`, `/dashboard/reviews`, `/games/:id`, `/leaderboard`) em 8 arquivos de Server Actions, substituindo pelas rotas reais (`/`, `/board`, `/quests`, `/profile`, `/guild`).
  - Criado `recalculateGuildsXPForUsers` / `recalculateUserGuildsXPAndLevel` (com módulo puro em `src/lib/guild-gamification-sync.ts`) e acionado em `createReview`, `updateReview`, `deleteReview`, `completeContractAction`, `uncompleteContractAction`, `clearNoticeBoardAction`, `updateQuestProgress`, `completeQuest`, `dropQuest` e `claimPlatinumBonus` para todas as guildas do usuário.
  - `clearNoticeBoardAction` agora preserva `COMPLETED`/`DROPPED` e outras guildas (zera apenas `ACTIVE` da guilda ativa e recalcula XP das guildas afetadas); `completeContractAction` usa `upsert` e `uncompleteContractAction` aplica trava LIFO.
* **Detalhes:**
  1. **Rota `/dashboard` Não Existe:** O app usa `/` (`src/app/(main)/page.tsx`) e `/board`, `/reviews`. Porém `completeContractAction` (L363) e `uncompleteContractAction` (L493) chamam **apenas** `revalidatePath("/dashboard")` — deixando `/`, `/board`, `/profile` e `/guild` com cache obsoleto. O mesmo padrão aparece em 20+ ocorrências (`revalidatePath("/dashboard")` e `revalidatePath("/dashboard/reviews")`).
  2. **XP da Guilda Nunca Recalculado em Contratos, Reviews e Drops:** `computeGuildGamificationData` (`src/lib/guild-gamification-utils.ts:171-174`) soma `+100 XP` por review e `+50 XP` por contrato concluído, mas `createReview`, `updateReview`, `deleteReview`, `completeContractAction`, `uncompleteContractAction` e `dropQuest` **nunca** chamam `recalculateGuildXPAndLevel`.
  3. **Usuário em Múltiplas Guildas:** `updateQuestProgress`, `completeQuest` e `claimPlatinumBonus` recalculam apenas `getActiveGuild()`, deixando as demais guildas do membro desatualizadas.
  4. **`clearNoticeBoardAction` Destrutivo Globalmente (`notice-board-actions.ts:252-260`):** Executa `gameProgress.updateMany({ where: { game_id: gameId }, data: { progress_percentage: 0 } })` para **todos os usuários de todas as guildas**, inclusive corrompendo registros já concluídos (`status: "COMPLETED"` com `progress_percentage: 0`).
  5. **Falhas de Sequência no Notice Board:** `completeContractAction` (L345) usa `update` em vez de `upsert` para o próximo contrato (lança `P2025` se o registro faltar); `uncompleteContractAction` (L413–483) permite desfazer um contrato anterior mantendo os posteriores `COMPLETED`, criando "buracos" na trilha.

---

### 1.5 [RESOLVIDO] Bugs de Integridade em Pools, Guildas, Auth e UI (Alta / Média Severidade)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-1-5-lote-1-integrity.spec.ts` e `tests/item-1-5-lote-2-polish.spec.ts`)
* **Solução Aplicada:** Corrigidos os 13 itens em dois lotes — **Lote 1 (`1.5.1`–`1.5.6`)**: isolamento do fallback de Fundadores, bloqueio de espectadores em `saveSelections`, lock `FOR UPDATE` + status `OPEN` em `removeEntry`, lock + revalidação + flags especiais em `insertSpecialGame`, bloqueio de dono único em `leaveGuild`, e normalização/lookup case-insensitive de e-mail; **Lote 2 (`1.5.7`–`1.5.13`)**: nota `>= 8` no Oráculo, validação de `steamAppId` (`src/lib/steam-app-id.ts` → `400`), sync de slider via `useEffect`, envio de descrição vazia, contagem dinâmica/fallback no banner de Pausa Ativa, retry `P2002` + unicidade de `invite_code` em `createGuild`, e suporte a `{ guild_id: null }` em `getRandomizerStatus`.

| # | Severidade | Arquivo & Linhas | Descrição do Bug |
| :--- | :--- | :--- | :--- |
| **1.5.1** | 🟠 Alta | [`src/app/lib/pool-actions.ts:57-65`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/pool-actions.ts#L57-L65) | `validateGameEligibilityForPool` ainda cai no fallback da guilda dos Fundadores (`["fundadores", "aposentados"]`) se uma guilda tiver 0 membros ativos, bloqueando jogos com base no histórico de outra guilda. |
| **1.5.2** | 🟠 Alta | [`src/app/lib/pool-actions.ts:210-224`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/pool-actions.ts#L210-L224) | `saveSelections` checa `if (!membership)` mas **não verifica `membership.is_active`**, permitindo que espectadores (`is_active: false`) enviem indicações e inflem `pool.entries.length`, liberando sorteios prematuros. |
| **1.5.3** | 🟠 Alta | [`src/app/lib/pool-actions.ts:380-408`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/pool-actions.ts#L380-L408) | `removeEntry(entryId)` **não verifica se `pool.status === "OPEN"`** nem aplica lock na pool — usuários podem deletar indicações de potes `CLOSED`, corrompendo o histórico de quests. |
| **1.5.4** | 🟠 Alta | [`src/app/lib/pool-actions.ts:658-736`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/pool-actions.ts#L658-L736) | `insertSpecialGame` não marca `is_special: true` na `Pool` nem `is_special_release: true` no `Game`, além de checar `getRandomizerStatus` fora da transação (TOCTOU). |
| **1.5.5** | 🟠 Alta | [`src/app/lib/guild-actions.ts:680-694`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/guild-actions.ts#L680-L694) | `leaveGuild` permite que o único membro/dono saia da guilda, deixando uma `Guild` órfã com 0 membros vinculada a `owner_id` (`onDelete: Restrict`). |
| **1.5.6** | 🟠 Alta | [`src/app/lib/actions.ts:33-54`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/actions.ts#L33-L54), [`src/auth.ts:14`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/auth.ts#L14) | E-mail não é normalizado (`.toLowerCase().trim()`) no cadastro nem no login (`prisma.user.findUnique({ where: { email } })`), permitindo contas duplicadas (`User@x.com` vs `user@x.com`) e falha de login por caixa alta. |
| **1.5.7** | 🟡 Média | [`src/services/deals/dealsOracleService.ts:119`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/deals/dealsOracleService.ts#L119) | `reviews: { where: { rating: { gte: 4 } } }` em uma escala de **0 a 10** trata jogos medianos (nota 4 ou 5) como favoritos para calibrar o Oráculo (deveria ser `>= 7` ou `>= 8`). |
| **1.5.8** | 🟡 Média | [`src/app/api/deals/favorites/route.ts:54,159,196`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/deals/favorites/route.ts#L54) (e `owned`, `compare`, `oracle/dismiss`) | `Number(steamAppId)` / `parseInt` sem checar `Number.isInteger` / `Number.isNaN` passa `NaN` para o campo `Int?` do Prisma e retorna `500` em vez de `400`. |
| **1.5.9** | 🟡 Média | [`src/components/dashboard/ActiveQuestHero.tsx:43`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/ActiveQuestHero.tsx#L43), [`SideQuestBar.tsx:42`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/SideQuestBar.tsx#L42) | `useState(progress?.progress_percentage || 0)` não é sincronizado ao trocar de guilda ou após concluir contratos no `/board`; o slider abre com porcentagem antiga. |
| **1.5.10** | 🟡 Média | [`src/components/guild/GuildSettingsModal.tsx:94`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/guild/GuildSettingsModal.tsx#L94) | Envia `description: description.trim() || undefined`; como o backend testa `data.description !== undefined`, o líder nunca consegue limpar a descrição da guilda. |
| **1.5.11** | 🟡 Média | [`src/components/game/ActivePauseVotingBanner.tsx:143,160`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/game/ActivePauseVotingBanner.tsx#L143) | Texto hardcoded `"Quórum: 1/2 Votos"` em vez da contagem real de votos e fallback hardcoded `"Lucas"` como nome do proponente. |
| **1.5.12** | 🟢 Baixa | [`src/app/lib/guild-actions.ts:298-306`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/guild-actions.ts#L298-L306) | `createGuild` não verifica unicidade de `inviteCode` (4 dígitos aleatórios) nem faz retry em `P2002` para `slug`/`invite_code`. |
| **1.5.13** | 🟢 Baixa | [`src/app/lib/quest-actions.ts:235-242`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/quest-actions.ts#L235-L242) | `getRandomizerStatus` não inclui `{ guild_id: null }` para a guilda dos Fundadores (diferente de `history-actions.ts` e `/api/pools`). |

---

## 🔒 2. Vulnerabilidades e Falhas de Segurança (OWASP 2025)

### 2.1 [RESOLVIDO] Escalação de Privilégio via Callback `jwt` (`trigger === "update"`)
* **Arquivos:** [`src/auth.config.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/auth.config.ts#L37-L70), [`src/auth.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/auth.ts#L33-L49), [`src/lib/jwt-session-sync.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/jwt-session-sync.ts)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-2-1-jwt-privilege-escalation.spec.ts`)
* **Severidade:** 🔴 **Crítica (OWASP A01 / A07 — Broken Access Control & Auth Failures)**
* **Solução Aplicada:** Removido o bloco `if (trigger === "update")` de `auth.config.ts` que aceitava claims enviadas pelo cliente; em `auth.ts`, `trigger === "update"` passa a ignorar `params.session` e re-hidratar todas as claims diretamente do PostgreSQL via `hydrateTokenFromDatabase`.
* **Descrição (Original):**
  ```typescript
  if (trigger === "update") {
      const s = session?.user ? { ...session, ...session.user } : session;
      if (s?.username) token.username = s.username;
      if (s?.role) token.role = s.role;
      if (s?.notice_board_tokens !== undefined) token.notice_board_tokens = s.notice_board_tokens;
      if (s?.ai_cooldown_until !== undefined) token.ai_cooldown_until = s.ai_cooldown_until;
  ```
  No NextAuth v5, o objeto `session` em `trigger === "update"` vem **diretamente do cliente** (`POST /api/auth/session` / `useSession().update(...)`). Qualquer usuário autenticado pode enviar `{ role: "GUILD_MASTER", notice_board_tokens: 999, ai_cooldown_until: null }` no console do navegador e reemitir um JWT assinado pelo servidor com `session.user.role = "GUILD_MASTER"` — ganhando `isLeader`/`isMaster` em `RandomizerPage` (`src/app/(main)/randomizer/page.tsx:22-28`) e forjando claims sensíveis sem validação no banco.

---

### 2.2 [RESOLVIDO] Vazamento de Hash de Senha (`password` Bcrypt) e E-mails de Usuários para o Cliente
* **Arquivos:**
  - [`src/app/api/pools/route.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/pools/route.ts#L10-L92)
  - [`src/app/(main)/page.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/page.tsx#L23-L355)
  - [`src/components/dashboard/Leaderboard.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/Leaderboard.tsx#L9-L15)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-2-2-sensitive-data-leak.spec.ts`)
* **Severidade:** 🔴 **Crítica (OWASP A01 / A04 — Sensitive Data Exposure)**
* **Solução Aplicada:** Substituídos todos os `user: true` e `nominator: true` por `select` explícito (`PUBLIC_POOL_USER_SELECT` / `PUBLIC_USER_SELECT` com apenas `id`, `name`, `username`, `image`), aplicado o mesmo `select` em `activeUsers` e removido `email` de `playersStats` / `PlayerStats`.
* **Descrição (Original):**
  1. Em `GET /api/pools`, `include: { entries: { include: { game: true, user: true } } }` serializa **todos os campos** de `User` — incluindo `password` (hash bcrypt!) e `email` — diretamente na resposta JSON da API.
  2. Em `src/app/(main)/page.tsx`, as queries de `latestMainPool`, `latestSidePool`, `userActiveMainProgress`, `userActiveSideProgress`, `fallbackMainProgress` e `fallbackSideProgress` usam `include: { nominator: true }` e passam os objetos **inteiros** como props para os Client Components `<ActiveQuestHero>` e `<SideQuestBar>`. O Next.js serializa o objeto `nominator` completo — **incluindo o hash `password` e `email` do usuário que indicou o jogo** — no payload RSC Flight enviado ao navegador!
  3. Além disso, `page.tsx:335` passa o `email` de todos os membros ativos ao Client Component `<Leaderboard>`.

---

### 2.3 [RESOLVIDO] Vazamento Público (Sem Autenticação) de Propostas e E-mails de Todas as Guildas na Home `/`
* **Arquivos:** [`src/app/(main)/page.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/page.tsx#L173-L175), [`src/app/lib/special-game-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/special-game-actions.ts#L585-L645)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-2-3-public-proposals-leak.spec.ts`)
* **Severidade:** 🔴 **Crítica (OWASP A01 — Unauthenticated PII Disclosure)**
* **Solução Aplicada:** `getPendingSpecialGameProposals` agora exige sessão autenticada (`auth()`), aplica comportamento fail-closed quando não há `targetGuildId`, valida vínculo do usuário em `GuildMember`, filtra estritamente por `guild_id: targetGuildId` e remove `email: true` de `proposer` e `votes[].user`; a Home `/` só invoca a action quando `userId && activeGuild` existem.
* **Descrição (Original):**
  - A rota `/` é pública em `src/auth.config.ts:14`.
  - Para um visitante **não autenticado**, `activeGuild` é `null`.
  - `page.tsx:162` executa `getPendingSpecialGameProposals(undefined, activeGuild?.id)`. Como `targetGuildId` é `undefined`, a query omite o filtro `guild_id` e retorna **todas as propostas `PENDING` de todas as guildas**, selecionando explicitamente `email: true` de `proposer` e de todos os `votes[].user` (L515, L519), e serializa tudo no `<ActivePauseVotingBanner>` da página inicial pública!

---

### 2.4 [RESOLVIDO] Exposição do Token OAuth Privado da Twitch/IGDB como Server Action Pública
* **Arquivos:** [`src/lib/igdb-client.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/igdb-client.ts), [`src/app/lib/igdb.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/igdb.ts), [`src/app/lib/backfill-art.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/backfill-art.ts)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-2-4-igdb-token-exposure.spec.ts`)
* **Severidade:** 🔴 **Crítica (OWASP A02 / A04 — Secret Exposure)**
* **Solução Aplicada:** `getTwitchToken` e `sanitizeApicalypseQuery` foram movidos para o módulo interno server-side `src/lib/igdb-client.ts` (sem `"use server"`); `src/app/lib/igdb.ts` teve `"use server"` e ambas as exportações removidas, e `backfill-art.ts` passou a importar de `@/lib/igdb-client`.
* **Descrição (Original):**
  - O arquivo possui `"use server"` na linha 1 e exporta `export const getTwitchToken = unstable_cache(...)` (L43).
  - No Next.js App Router, **toda função assíncrona exportada de um arquivo `"use server"` torna-se um endpoint RPC invocável externamente pelo cliente**. Qualquer cliente pode invocar `getTwitchToken` e obter o `access_token` OAuth Bearer da conta Twitch/IGDB do servidor.
  - Adicionalmente, `export { sanitizeApicalypseQuery }` (L54) exporta uma função síncrona de um módulo `"use server"`, violando a especificação do Next.js. A solução é mover `getTwitchToken` e `sanitizeApicalypseQuery` para um módulo server-only sem `"use server"` (ex.: `src/lib/igdb-client.ts`).

---

### 2.5 [RESOLVIDO] Falhas de Autorização / IDOR (BOLA) em Server Actions e Rotas de API
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-2-5-bola-idor-authorization.spec.ts`)
* **Severidade:** 🟠 **Alta (OWASP A01 — Broken Object Level Authorization)**
* **Solução Aplicada:**
  - `executeRoll` (`pool-actions.ts`): exige vínculo como membro ativo (`is_active: true`) da guilda dona da pool, aplica lock `FOR UPDATE` na guilda e revalida dentro da transação se a categoria não está travada por quest `ACTIVE`.
  - `getOpenPool`, `getPastIncompleteGames`, `getRandomizerStatus` e `getGuildStats`: passam a exigir `auth()` e vínculo em `GuildMember` para a guilda consultada (com `select` público em `getOpenPool`). Em `history-actions.ts` (`getQuestHistoryByYear` e `getAvailableYears`), exige `auth()` e comportamento fail-closed quando `!guildId`, mantendo permitida a leitura autenticada do histórico de outras guildas no seletor de `/quests`.
  - `promoteMember` (`guild-actions.ts`): bloqueia alteração do cargo de `guild.owner_id`.
  - Removidas dos módulos `"use server"` (`gamification-actions.ts`, `guild-gamification-actions.ts`) todas as exportações sem `auth()` de recálculo de XP (`recalculateUserXPAndLevel`, `recalculateGuildXPAndLevel`, `recalculateGuildsXPForUsers`, `recalculateUserGuildsXPAndLevel`, `recalculateAllGuildsXPAndLevel`), movidas para módulos internos (`src/lib/guild-gamification-sync.ts` e `xp-engine.ts`).
* **Ocorrências Verificadas (Original):**
  1. **`executeRoll(poolId)` ([`pool-actions.ts:412-441`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/pool-actions.ts#L412-L441)):** Quando `forceEmergency` não é `true`, **não verifica se o chamador é membro da guilda dona da pool** nem verifica `getRandomizerStatus`. Qualquer usuário logado de outra guilda pode disparar o sorteio de uma pool alheia (ou sortear com quest já travada).
  2. **`getOpenPool` (`pool-actions.ts:117`), `getPastIncompleteGames` (`pool-actions.ts:554`), `getRandomizerStatus` (`quest-actions.ts:213`), `getQuestHistoryByYear` & `getAvailableYears` (`history-actions.ts:38,170`), `getGuildStats` (`guild-actions.ts:753`):** Todas são Server Actions exportadas que aceitam `targetGuildId` / `guildId` **sem verificar se o usuário autenticado pertence à guilda** (várias nem chamam `auth()`). Em `history-actions.ts`, omitir `targetGuildId` sem guilda ativa retorna o histórico de **todas as guildas**.
  3. **`promoteMember` ([`guild-actions.ts:582-617`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/guild-actions.ts#L582-L617)):** Ao contrário de `kickMember` (L642), `promoteMember` **não protege `guild.owner_id`** — qualquer co-líder pode rebaixar o fundador da guilda para `MEMBER` e sequestrar a gestão da guilda.
  4. **Ações de Recálculo de XP Sem Autenticação ([`gamification-actions.ts:13`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/gamification-actions.ts#L13), [`guild-gamification-actions.ts:16,95`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/guild-gamification-actions.ts#L16)):** `recalculateUserXPAndLevel(userId)`, `recalculateGuildXPAndLevel(guildId)` e `recalculateAllGuildsXPAndLevel(chunkSize)` são exportadas diretamente em arquivos `"use server"` sem `auth()` nem verificação de permissão — vetor trivial de DoS no PostgreSQL.

---

### 2.6 [RESOLVIDO] Bypass de Cosméticos Bloqueados & Injeção de Strings/URLs Arbitrárias
* **Arquivos:** [`src/app/lib/gamification-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/gamification-actions.ts#L98-L195), [`src/app/lib/guild-gamification-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/guild-gamification-actions.ts#L74-L125), [`src/app/lib/user-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/user-actions.ts#L15-L35)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-2-6-cosmetics-url-validation.spec.ts`)
* **Severidade:** 🟠 **Alta (OWASP A01 / A06)**
* **Solução Aplicada:** `equipFrame`, `equipBanner`, `equipTheme` e os 4 campos de `equipGuildCosmeticsAction` passaram a rejeitar explicitamente qualquer valor fora de `REWARDS_CATALOG` / `GUILD_REWARDS_CATALOG` (mantendo apenas `"cyberpunk"` e `"Guilda Recruta"` como padrões nível 1) antes de checar desbloqueio por nível; `updateProfileImage` passou a validar via `isValidScreenshotUrl` (`src/lib/file-validation.ts`).
* **Descrição (Original):**
  - `equipFrame`, `equipBanner`, `equipTheme` e todos os 4 campos de `equipGuildCosmeticsAction` validam `if (item && !isRewardUnlocked(...))` em vez de `if (!item || !isRewardUnlocked(...))` (como `equipTitle:93` faz corretamente). Qualquer string ou URL externa fora do catálogo passa silenciosamente e é salva no banco (e no cookie `gp_theme`).
  - `updateProfileImage` (`user-actions.ts:18`) checa apenas `imageUrl.startsWith("https://")` em vez de usar a allowlist `isValidScreenshotUrl` (`src/lib/file-validation.ts`), permitindo tracking pixels de domínios arbitrários.

---

### 2.7 [RESOLVIDO] Exploit de XP Infinito, Prompt Injection e Ausência de Rate Limiting em APIs
* **Arquivos:** [`src/lib/rate-limiter.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/rate-limiter.ts), [`src/app/api/games/route.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/games/route.ts), [`src/app/api/ai/hltb/route.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/ai/hltb/route.ts), [`src/app/lib/review-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/review-actions.ts), [`src/app/api/deals/tracked/route.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/deals/tracked/route.ts), [`src/app/api/pools/route.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/pools/route.ts)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-2-7-xp-exploit-validation-ratelimit.spec.ts`)
* **Severidade:** 🟠 **Alta (OWASP A01 / A05 / A06)**
* **Solução Aplicada:**
  - `POST/PUT /api/games`: schemas Zod com `hltbTime` inteiro `1..500`, `coverUrl` validada via `isValidScreenshotUrl` e bloqueio de edição de jogos já vinculados a outros usuários (exceto `GUILD_MASTER`).
  - `POST /api/ai/hltb`: rate limit por usuário (`aiHltbRateLimiter`, 5 req/min quando há chamada à IA), sanitização/limite de `120` chars nos títulos, serialização `JSON.stringify` no prompt e gravação restrita a títulos solicitados com `mainStory` inteiro `1..500`.
  - `createReview` / `updateReview`: `.int()` em notas/dificuldade/horas, `.max(10000)` em `reviewText` e exigência de `GameProgress.status === "COMPLETED"` em `createReview`.
  - `POST /api/deals/tracked`: exige `auth()` (`401`) e valida lote com Zod até `.max(100)` itens.
  - `GET/POST/PUT /api/pools`: retorna `404` quando `!activeGuild && poolId`, aplica Zod em `POST`/`PUT` e impede alterar/reabrir potes `CLOSED`.
* **Descrição (Original):**
  1. **`POST/PUT /api/games`:** Sem validação Zod. Qualquer usuário pode criar ou editar um jogo com `hltbTime: 999999` e depois chamar `completeQuest(game.id)` para atingir **Nível 999 instantaneamente** (além de poder renomear/corromper jogos globais usados por outras guildas).
  2. **`POST /api/ai/hltb`:** Sem rate limit (permite exaurir facilmente a cota free de 15 RPM do Gemini). Interpola `titles` sem limite de tamanho direto no prompt (prompt injection) e grava `aiResult.title` / `aiResult.mainStory` direto no banco sem conferir se o título estava na requisição nem se `mainStory` é inteiro seguro (`1..500` — floats como `5.5` derrubam a transação Prisma).
  3. **`createReview` (`review-actions.ts:36-79`):** Não valida no servidor se o usuário concluiu (`COMPLETED`) o jogo (permite farmar +250 XP por review forjada), nem exige `.int()` em `rating`, `difficulty`, `hoursPlayed` (floats causam erro Prisma) ou `.max()` em `reviewText`.
  4. **`POST /api/deals/tracked`:** Sem `auth()` no handler e sem limite `.max()` em `body.items` (payload com milhares de itens dispara milhares de chamadas à Steam/ITAD).
  5. **`POST/PUT /api/pools`:** Sem validação Zod; `PUT` sem `action: "draw"` permite reabrir potes `CLOSED` arbitrariamente; `GET /api/pools?id=x` sem guilda ativa retorna HTTP `200` com `{ error: "Pool not found" }` em vez de `404`.

---

### 2.8 [RESOLVIDO] Hardening de Infraestrutura e Defense-in-Depth (Média / Baixa)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-2-8-infrastructure-hardening.spec.ts`)
* **Solução Aplicada:**
  - Adicionados Security Headers em [`next.config.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/next.config.ts) (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `Content-Security-Policy`).
  - Corrigida extração de IP em [`src/lib/rate-limiter.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/rate-limiter.ts) (priorizando `x-vercel-forwarded-for`, `cf-connecting-ip`, `x-real-ip` e usando o último IP de `x-forwarded-for`) + criado `uploadRateLimiter`.
  - Protegido [`/api/upload`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/upload/route.ts) com rate limit (`10/min`), validação `instanceof File` e erro HTTP 500 genérico.
  - Removida exposição de `details` interno nos erros HTTP 500 das 9 rotas de API (`ai/hltb`, `igdb`, `deals/*`).
  - Adicionado rate limit (`5/15min`) em `changePassword` ([`user-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/user-actions.ts)) e suporte a definição de senha inicial para contas OAuth sem senha.
* **Detalhes (Original):**
* **Security Headers Ausentes (`next.config.ts`):** Nenhuma configuração de `headers()` (`X-Frame-Options`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `Content-Security-Policy`).
* **IP Spoofing no Rate Limiter (`src/lib/rate-limiter.ts:106-109`):** `getClientIp()` confia no primeiro IP de `x-forwarded-for`, que é forjável pelo cliente se o proxy apenas anexar IPs (preferir `x-vercel-forwarded-for` / `x-real-ip` ou último IP confiável). Além disso, `InMemoryRateLimiter` reinicia em cold starts serverless.
* **Upload Sem Rate Limit e Sem Validação de Tipo `File` (`src/app/api/upload/route.ts:16,57`):** Não verifica `file instanceof File`, não possui rate limit (risco de abuso de cota no Vercel Blob) e expõe `error.message` no HTTP 500.
* **Vazamento de Erros Internos (`details: String(err)`):** Retornado em respostas HTTP 500 nas rotas `deals/compare`, `deals/favorites`, `deals/featured`, `deals/owned`, `deals/reviews`, `deals/search`, `deals/tracked`, `ai/hltb` e `igdb`.
* **`changePassword` (`src/app/lib/user-actions.ts:72`):** Sem rate limiting contra brute-force de `currentPassword` (e exige `currentPassword` mesmo para contas OAuth que ainda não têm senha definida).

---

## ⚡ 3. Problemas de Performance & Memory Leaks

### 3.1 [RESOLVIDO] Memory Leak no Cache em Memória Sem Limite de Entradas
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-3-1-deals-cache-lru.spec.ts`)
* **Solução Aplicada:**
  - Adicionado limite configurável de entradas em `InMemoryCache` (`maxEntries = 500`, `pruneIntervalMs = 5 min`) em [`src/services/deals/dealsCache.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/deals/dealsCache.ts), mantendo `dealsCache` e `CACHE_TTL` compatíveis.
  - Implementado **eviction LRU O(1)** usando a ordem de inserção do `Map` (atualização de recência no `get` e remoção da entrada mais antiga ao atingir `maxEntries` no `set`), além de descarte de TTL `<= 0` e método `prune()` oportunístico sem `setInterval`.
  - Substituído `new RegExp(\`^\${pattern}\`)` por `key.startsWith(pattern)` em `deletePattern(string)`, evitando erros com metacaracteres de regex em chaves dinâmicas.
* **Arquivo:** [`src/services/deals/dealsCache.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/deals/dealsCache.ts#L1-L115)
* **Severidade:** 🟠 **Alta**
* **Descrição (Original):** `InMemoryCache` usa um `Map` sem `maxEntries`, sem eviction (LRU/FIFO) e sem `prune()` periódico. Entradas expiradas nunca são removidas até serem consultadas novamente. Requisições com queries únicas em `/api/deals/search?q=<aleatório>` crescem a heap indefinidamente até OOM.

---

### 3.2 [RESOLVIDO] Fan-Out Descontrolado contra Steam/ITAD & Cache-Busting DoS
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-3-2-deals-fanout-and-refresh-guard.spec.ts`)
* **Solução Aplicada:**
  - Criado o utilitário [`mapWithConcurrency`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/concurrency.ts) para limitar chamadas simultâneas sem perder ordenação nem usar dependências externas.
  - Limitado o fan-out com `mapWithConcurrency` em [`dealsService.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/deals/dealsService.ts) (`STEAM_CONCURRENCY = 6` em `getCuratedPoolDeals()`, enriquecimentos de `getFeaturedDeals()` e `resolveTrackedDeals()`), [`steamStoreClient.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/deals/steamStoreClient.ts) (`STEAM_CONCURRENCY = 6` em `getFeaturedSpecials()`) e [`itadClient.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/deals/itadClient.ts) (`ITAD_CONCURRENCY = 8` em `getTopDeals()`).
  - Adicionada proteção em duas camadas para `GET /api/deals/featured?refresh=true`: rate limit por IP (`1 req / 60s` retornando HTTP `429` + `Retry-After`) via `dealsRefreshRateLimiter` em [`featured/route.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/deals/featured/route.ts) e [`rate-limiter.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/rate-limiter.ts), somado ao cooldown global no servidor (`FEATURED_REFRESH_COOLDOWN_MS = 5 min`) em `DealsService.tryInvalidateFeaturedCache()`.
* **Arquivos:** [`src/services/deals/dealsService.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/deals/dealsService.ts), [`src/services/deals/steamStoreClient.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/deals/steamStoreClient.ts), [`src/services/deals/itadClient.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/deals/itadClient.ts), [`src/app/api/deals/featured/route.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/deals/featured/route.ts), [`src/lib/concurrency.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/concurrency.ts)
* **Severidade:** 🟠 **Alta**
* **Descrição (Original):**
  - `getCuratedPoolDeals()` dispara `50 × 3 = 150` `fetch()` simultâneos à Steam Store em um único `Promise.all`; `SteamStoreClient.getFeaturedSpecials()` dispara até 80 candidatos em paralelo (~240–320 requests); `ItadClient.getTopDeals()` dispara até 150 `getGameInfo()` em paralelo. Sem semáforo de concorrência (ex.: 5–8 simultâneos), a Steam bloqueia o IP com HTTP `429`.
  - `GET /api/deals/featured?refresh=true` limpa todo o cache global (`dealsCache.deletePattern(...)`) sem cooldown ou rate limit no servidor, permitindo que um único cliente force centenas de requisições externas por segundo.

---

### 3.3 [RESOLVIDO] Memory Leaks e Render Thrashing em Componentes React
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-3-3-react-leaks-and-thrashing.spec.ts`)
* **Solução Aplicada:**
  - [`GuildMascotCompanion.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/guild/GuildMascotCompanion.tsx): reutilização de `AudioContext` único via `audioCtxRef` com `.close()` no unmount, substituição de `setMouseOffset` por `requestAnimationFrame` + `parallaxRef.current.style.transform` direto no DOM (0 re-renders no `mousemove`) e cleanup de `timeoutRef`.
  - [`PersonalQuestHub.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/game/PersonalQuestHub.tsx): intervalo da roleta movido para `rollIntervalRef` com cleanup no unmount e guarda `isMountedRef` nas atualizações assíncronas de `handleRollSolo`.
  - [`LevelUpCelebrationListener.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/gamification/LevelUpCelebrationListener.tsx): `window.triggerLevelUpTest` restrito a `NODE_ENV !== "production"` com `delete` no cleanup.
  - [`game-autocomplete.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/ui/game-autocomplete.tsx): adicionado `AbortController` no `fetch("/api/igdb")` cancelando buscas pendentes ao digitar ou desmontar.
  - [`DealsContainer.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/deals/DealsContainer.tsx): timer de `cooldown` estabilizado com dependência booleana `isCooldownActive` e rollback otimista em `handleToggleTrack` via updater funcional preservando alterações concorrentes.
  - [`RandomizerClient.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/game/RandomizerClient.tsx): removida chamada duplicada de `getPendingSpecialGameProposals` no mount, repassado `activeGuild?.id` em todas as chamadas de propostas especiais e adicionado cleanup de `testRollTimeoutRef`.
* **Severidade:** 🟠 **Alta**
* **Ocorrências (Original):**
  1. **[`src/components/guild/GuildMascotCompanion.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/guild/GuildMascotCompanion.tsx#L89-L193):**
     - **Leak de `AudioContext` (L93):** Cria `new AudioContext()` a cada clique e **nunca chama `ctx.close()`** (Chrome/Safari limitam a ~6 contextos ativos, quebrando o áudio após 6 interações).
     - **Render Storm no `mousemove` (L156–176):** `window.addEventListener("mousemove")` chama `setMouseOffset(...)` a cada pixel movido, causando 60–120+ re-renders React por segundo no componente (incluindo `<video>`). Deve usar `requestAnimationFrame` + atualização direta via `ref.current.style.transform`.
     - **Timer sem cleanup (L190):** `timeoutRef` não é limpo no unmount.
  2. **[`src/components/game/PersonalQuestHub.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/game/PersonalQuestHub.tsx#L165-L174):** `setInterval` criado em `handleRollSolo` não fica em `ref` nem tem cleanup no unmount; navegar durante o sorteio executa `rollPersonalQuest()` e `setState` após desmontar.
  3. **[`src/components/gamification/LevelUpCelebrationListener.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/gamification/LevelUpCelebrationListener.tsx#L71-L85):** Anexa `window.triggerLevelUpTest` em produção e não faz `delete` no cleanup, retendo closure de `setModalState`.
  4. **[`src/components/ui/game-autocomplete.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/ui/game-autocomplete.tsx#L36-L69):** Fetch de busca sem `AbortController` — respostas lentas de buscas anteriores podem sobrescrever resultados mais recentes ou atualizar estado após unmount.
  5. **[`src/components/deals/DealsContainer.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/deals/DealsContainer.tsx#L231-L237):** `useEffect` de `cooldown` recria `setInterval` a cada 1 segundo (60 ciclos de create/clear) por ter `[cooldown]` como dependência; além disso, o rollback otimista (L387, L399) captura `trackedDeals` obsoleto em cliques concorrentes.
  6. **[`src/components/game/RandomizerClient.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/game/RandomizerClient.tsx#L177-L265):** Chama `getPendingSpecialGameProposals` em duplicidade no mount (L177 via `loadPool` e L240 no `useEffect`), omite `activeGuild?.id` em L177, L254 e L262, e não limpa `setTimeout` em `handleTestRoll` (L506).

---

### 3.4 [RESOLVIDO] Queries Redundantes e Waterfalls no Banco
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-3-4-db-queries-and-waterfalls.spec.ts`)
* **Solução Aplicada:**
  - [`src/app/(main)/page.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/%28main%29/page.tsx): consolidadas `completedProgresses`, `activeUsers` e `allDbUsers` em uma única query `guildMembersWithCompleted`, e movidas `userActiveMainProgress`, `userActiveSideProgress` e `currentUserProfile` para o `Promise.all` inicial (mantendo em segundo passo apenas o fallback dependente de `latestMainPool`/`latestSidePool`).
  - [`src/app/(main)/profile/[identifier]/page.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/%28main%29/profile/%5Bidentifier%5D/page.tsx): removido o `$queryRaw` redundante de `equipped_frame`/`equipped_banner`/`equipped_theme` (lidos diretamente de `user`) e incluído `gameProgress` concluído na query inicial (de 3 queries seriais para 1).
  - [`src/services/deals/dealsOracleService.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/deals/dealsOracleService.ts): substituídas todas as 11 chamadas manuais `$queryRaw`/`$executeRaw` por queries tipadas do Prisma Client (`userDismissedDeal`, `userOwnedDeal`, `userOracleRecommendation`) e paralelizadas as leituras em `getUserTasteProfile()`.
* **Detalhes (Original):**
* **[`src/app/(main)/page.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/page.tsx#L140-L399):** Busca membros e `gameProgress` concluídos da guilda múltiplas vezes (em `activeGuild`, `completedProgresses`, `activeUsers` e novamente em `allDbUsers` fora do `Promise.all` inicial, criando um waterfall serial).
* **[`src/app/(main)/profile/[identifier]/page.tsx:50`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/profile/[identifier]/page.tsx#L50):** Executa um `$queryRaw` redundante para buscar `equipped_frame`, `equipped_banner` e `equipped_theme`, colunas que já estão no `schema.prisma` e já foram carregadas em `user` na linha 33.
* **[`src/services/deals/dealsOracleService.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/deals/dealsOracleService.ts#L136-L160):** Usa `$queryRaw` / `$executeRaw` manuais para `user_dismissed_deals`, `user_owned_deals` e `user_oracle_recommendations` (todos já modelados no Prisma Client).

---

## 🧹 4. Qualidade de Código, Tipagem TypeScript & Acessibilidade

### 4.1 [RESOLVIDO] Exports Não-Padrão em Arquivos `route.ts` do App Router
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-4-1-route-exports-compliance.spec.ts`)
* **Solução Aplicada:**
  - Extraídos `resolveUserActiveGuild`, `getUserPools`, `createUserPool` (tipado com `body: unknown`) e `updateUserPool` para [`src/lib/pools-api.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/pools-api.ts).
  - Extraídos e unificados `SyncItemSchema`, `BatchSyncSchema`, `processFavoritesSync` e `processOwnedSync` para [`src/lib/deals-sync.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/deals-sync.ts).
  - Mantidos exclusivamente os handlers HTTP (`GET`, `POST`, `PUT`, `DELETE`) em [`src/app/api/pools/route.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/pools/route.ts), [`src/app/api/deals/favorites/route.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/deals/favorites/route.ts) e [`src/app/api/deals/owned/route.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/deals/owned/route.ts), atualizando os imports das suítes dependentes.
* **Severidade:** 🟠 **Alta (Risco de Falha em `next build`)**
* **Descrição (Original):** No Next.js App Router, arquivos `route.ts` devem exportar **exclusivamente** handlers HTTP (`GET`, `POST`, etc.) e constantes de segmento (`dynamic`, `maxDuration`, etc.). Mover schemas e lógica testável para `src/services/` ou `src/lib/` evita falhas no `next build` mantendo os testes unitários limpos.

### 4.2 [RESOLVIDO] Tipos `any`, Dependências de Hooks e 62 Warnings de ESLint
* **Status:** ✅ **Resolvido no Ambiente Local e Validado via TypeScript + ESLint (`--max-warnings 0`)**
* **Solução Aplicada:**
  - Eliminados todos os `any` explícitos: `body: unknown` em [`pools-api.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/pools-api.ts), narrowing tipado de `progress.status` em [`ActiveQuestHero.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/ActiveQuestHero.tsx) e [`SideQuestBar.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/SideQuestBar.tsx), e tipagem explícita dos payloads em [`tests/deals-batch-payload-security.spec.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/tests/deals-batch-payload-security.spec.ts) e [`tests/pools-api-security.spec.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/tests/pools-api-security.spec.ts).
  - Memoizada `reloadActiveQuests` com `useCallback` no `useEffect` de [`PersonalQuestHub.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/game/PersonalQuestHub.tsx) e anotados pontualmente os `setState` de sincronização de prop em `ActiveQuestHero.tsx` e `SideQuestBar.tsx`.
  - Removidos todos os imports/variáveis não utilizados nos 20 componentes de `src/` e 3 specs em `tests/`, zerando os 63 warnings com `npx eslint src tests --max-warnings 0`.
* **Detalhes (Original):**
* **Explicit `any` em produção (4 ocorrências):**
  - [`src/app/api/pools/route.ts:86,135`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/api/pools/route.ts#L86) (`body: any`)
  - [`src/components/dashboard/ActiveQuestHero.tsx:193`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/ActiveQuestHero.tsx#L193) (`status={progress.status as any}`)
  - [`src/components/dashboard/SideQuestBar.tsx:189`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/dashboard/SideQuestBar.tsx#L189) (`status={progress.status as any}`)
  - *(+11 ocorrências de `any` em `tests/deals-batch-payload-security.spec.ts` e `tests/pools-api-security.spec.ts`)*
* **Hook com dependência ausente:** [`src/components/game/PersonalQuestHub.tsx:94`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/game/PersonalQuestHub.tsx#L94) (`reloadActiveQuests`).
* **Warnings acumulados:** 44 imports/variáveis não utilizados em componentes e testes (ex.: `HistoryClient.tsx`, `GuildRoster.tsx`, `SteamSaleCountdownCard.tsx`, `ActivePauseVotingBanner.tsx`, `PersonalQuestHub.tsx`).

### 4.3 [RESOLVIDO] Código Morto e Dependências Duplicadas
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-4-3-dead-code-and-gemini-lazy.spec.ts`)
* **Solução Aplicada:**
  - Removido o SDK legado `@google/generative-ai` de [`package.json`](file:///c:/Users/mathe/Desktop/gamers-aposentados/package.json) e `package-lock.json`, mantendo apenas `@google/genai`.
  - Refatorado [`src/lib/gemini.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/gemini.ts) para inicialização lazy via `getGeminiClient()` (sem `dotenv.config` nem throw no `import`) e atualizado [`src/services/notice-board-service.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/notice-board-service.ts).
  - Ativado o "Bônus de Mofo (+20%)" real em [`src/app/lib/xp-engine.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/xp-engine.ts) e [`scripts/backfill-xp.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/scripts/backfill-xp.ts) via `getFailedRollsCountByGameIds()`, contabilizando participações sem vitória em potes `CLOSED`.
* **Detalhes (Original):**
* **`package.json`:** Instala **ambos** `@google/genai` (`^1.46.0`) e o SDK legado depreciado `@google/generative-ai` (`^0.24.1`).
* **[`src/lib/gemini.ts:5-9`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/gemini.ts#L5-L9):** Executa `dotenv.config({ path: ".env.local" })` e lança exceção no `import` se `GEMINI_API_KEY` estiver ausente (deveria inicializar de forma lazy dentro de um getter `getGeminiClient()`).
* **[`src/app/lib/xp-engine.ts:237,318`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/xp-engine.ts#L237):** Passa `failedRollsCount: 0` fixo, tornando o "Bônus de Mofo (+20%)" código morto.

### 4.4 [RESOLVIDO] Acessibilidade (WCAG) & Política Anti-Microtexto (`GEMINI.md` Tier 2)
* **Status:** ✅ **Resolvido no Ambiente Local e Coberto por Testes** (`tests/item-4-4-accessibility-and-typography.spec.ts`)
* **Solução Aplicada:**
  - [`GuildMascotCompanion.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/guild/GuildMascotCompanion.tsx): adicionados `role="button"`, `tabIndex={0}`, `onKeyDown` (`Enter`/`Space`), `aria-label` e anel de foco `focus-visible` ao mascote interativo.
  - [`GuildSettingsModal.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/guild/GuildSettingsModal.tsx): associados `htmlFor`/`id` em todos os campos e sliders, adicionados `aria-label` nos sliders, `role="group"`/`aria-pressed` no seletor de modo e atualizado microtexto para `text-xs`.
  - Substituídos `text-[9px]` e `text-[10px]` por `text-xs` em [`PersonalQuestHub.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/game/PersonalQuestHub.tsx), [`NoticeBoardMuralClient.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/contracts/NoticeBoardMuralClient.tsx) e [`settings-modal.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/auth/settings-modal.tsx).
* **Detalhes (Original):**
* **[`src/components/guild/GuildMascotCompanion.tsx:285`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/guild/GuildMascotCompanion.tsx#L285):** Mascote clicável é um `<div onClick>` sem `role="button"`, `tabIndex={0}`, `onKeyDown` e `aria-label`.
* **[`src/components/guild/GuildSettingsModal.tsx:137-288`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/guild/GuildSettingsModal.tsx#L137-L288):** `<label>` sem `htmlFor` e inputs/sliders sem `id`/`aria-label`.
* **Violações da Política Anti-Microtexto (mínimo `text-xs`):**
  - `PersonalQuestHub.tsx:394` (`text-[9px]`)
  - `GuildSettingsModal.tsx:223,242` (`text-[10px]`)
  - `NoticeBoardMuralClient.tsx:277` (`text-[10px]`)
  - `settings-modal.tsx:322` (`text-[10px]`)

---

## 💡 5. Recomendações e Exemplos de Correção

### Correção 1: Bloquear Escalação de Privilégio no JWT (`src/auth.config.ts`)
Nunca aceite `role`, `notice_board_tokens` ou `ai_cooldown_until` vindos do cliente em `trigger === "update"`. Recarregue do banco (no `auth.ts`, fora do Edge config) ou permita atualizar apenas campos não-privilegiados já validados no servidor:

```typescript
// src/auth.config.ts (dentro de callbacks.jwt)
if (trigger === "update") {
    const s = session?.user ? { ...session, ...session.user } : session;
    // APENAS campos visuais/perfil não-privilegiados (role/tokens/cooldown NUNCA vêm do cliente!)
    if (typeof s?.name === "string") token.name = s.name;
    if (typeof s?.username === "string") token.username = s.username;
    if (typeof s?.image === "string") token.image = s.image;
    if (s?.equipped_frame !== undefined) token.equipped_frame = s.equipped_frame;
    if (s?.equipped_title !== undefined) token.equipped_title = s.equipped_title;
    if (s?.equipped_banner !== undefined) token.equipped_banner = s.equipped_banner;
    if (s?.equipped_theme !== undefined) token.equipped_theme = s.equipped_theme;
}
```
> **Recomendação complementar:** Em `src/auth.ts`, sobrescreva o callback `jwt` para reconsultar `role`, `notice_board_tokens` e `ai_cooldown_until` diretamente no Prisma quando `trigger === "update"`.

---

### Correção 2: Eliminar Vazamento de `password` e `email` (`page.tsx`, `/api/pools`, `special-game-actions.ts`)
Use `select` explícito em todas as relações `user` / `nominator` e não carregue propostas sem guilda ativa:

```typescript
const PUBLIC_USER_SELECT = {
    id: true,
    name: true,
    username: true,
    image: true,
} as const;

// Em src/app/(main)/page.tsx:
include: { winner_game: { include: { nominator: { select: PUBLIC_USER_SELECT } } } }

// E só buscar propostas se o usuário estiver autenticado e com guilda ativa:
activeGuild ? getPendingSpecialGameProposals(undefined, activeGuild.id) : Promise.resolve([]),

// Em src/app/api/pools/route.ts:
include: {
    entries: {
        include: {
            game: true,
            user: { select: PUBLIC_USER_SELECT },
        },
    },
    winner_game: true,
}
```

---

### Correção 3: Separar `getTwitchToken` de `"use server"` (`src/app/lib/igdb.ts`)
Mova `getTwitchToken` para `src/lib/igdb-auth.ts` (sem `"use server"`, idealmente com `import "server-only"`), deixando `src/app/lib/igdb.ts` exportar apenas as Server Actions seguras (`searchGamesIGDB`, `getGameContextIGDB`), e adicione verificação de `auth()` em `searchGamesIGDB`.

---

### Correção 4: Lock Pessimista em `voteSpecialGameProposal` e Reserva Atômica de Token no Notice Board
```typescript
// src/app/lib/special-game-actions.ts (dentro de prisma.$transaction)
await tx.$executeRaw`SELECT id FROM special_game_proposals WHERE id = ${proposalId} FOR UPDATE`;
const lockedProposal = await tx.specialGameProposal.findUnique({ where: { id: proposalId } });
if (!lockedProposal || lockedProposal.status !== "PENDING") {
    throw new Error("Esta proposta não está mais aberta para votação.");
}
```

```typescript
// src/app/lib/notice-board-actions.ts (reserva atômica ANTES da chamada de IA)
if (!isGM) {
    const reserved = await prisma.user.updateMany({
        where: {
            id: user.id,
            notice_board_tokens: { gt: 0 },
            OR: [{ ai_cooldown_until: null }, { ai_cooldown_until: { lte: now } }],
        },
        data: { notice_board_tokens: { decrement: 1 } },
    });
    if (reserved.count === 0) {
        return { success: false, error: "Sem tokens disponíveis ou em cooldown." };
    }
}
// Se generateContractsForGame() ou a transação falhar, devolver 1 token no catch!
```

---

### Correção 5: Porcentagem e Auto-Scroll no `NoticeBoardMuralClient.tsx`
```typescript
// L228-231: Maior porcentagem cumulativa concluída (não somar!)
const totalCampaignPercentage = contracts.reduce((maxPct, c) => {
    const p = getUserProgress(c);
    return p?.status === "COMPLETED" ? Math.max(maxPct, c.progress_percentage || 0) : maxPct;
}, 0);

// L105: Alinhar seletor com o atributo renderizado em L397
const activeCard = container.querySelector('[data-active="true"]') as HTMLElement | null;
```

---

### Correção 6: Corrigir Leak de `AudioContext` e Parallax em `GuildMascotCompanion.tsx`
```typescript
// Reutilizar um único AudioContext (ou encerrar no onended)
osc.onended = () => {
    ctx.close().catch(() => {});
};

// Substituir setMouseOffset em mousemove por rAF + DOM ref direto
const tiltRef = useRef<HTMLDivElement>(null);
useEffect(() => {
    if (!interactive) return;
    let rafId = 0;
    const handleMouseMove = (e: MouseEvent) => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
            rafId = 0;
            if (!containerRef.current || !tiltRef.current) return;
            const rect = containerRef.current.getBoundingClientRect();
            const x = Math.max(-1, Math.min(1, (e.clientX - (rect.left + rect.width / 2)) / (window.innerWidth / 2)));
            const y = Math.max(-1, Math.min(1, (e.clientY - (rect.top + rect.height / 2)) / (window.innerHeight / 2)));
            tiltRef.current.style.transform = `perspective(600px) rotateY(${x * 16}deg) rotateX(${y * -10}deg)`;
        });
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => {
        window.removeEventListener("mousemove", handleMouseMove);
        if (rafId) cancelAnimationFrame(rafId);
    };
}, [interactive]);
```

---

### Correção 7: Adicionar Security Headers em `next.config.ts`
```typescript
async headers() {
    return [
        {
            source: "/(.*)",
            headers: [
                { key: "X-Frame-Options", value: "DENY" },
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
                { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
            ],
        },
    ];
}
```

---

## 🎯 Prioridade Recomendada de Execução (Roadmap)

1. **P0 — Urgente (Segurança Crítica):**
   - Corrigir `auth.config.ts` (`trigger === "update"` privilege escalation).
   - Corrigir vazamento de `password` hash & `email` em `page.tsx`, `/api/pools` e `getPendingSpecialGameProposals` na `/` pública.
   - Remover `getTwitchToken` de `"use server"` (`src/app/lib/igdb.ts`).
2. **P1 — Alta (Autorização, Concorrência & Bugs Visíveis):**
   - Corrigir IDORs em `executeRoll`, `promoteMember`, `getOpenPool`, `getPastIncompleteGames`, `getQuestHistoryByYear`, `recalculate*XP*`.
   - Fechar exploits de `hltbTime` em `/api/games`, prompt/rate-limit em `/api/ai/hltb`, cosméticos fora do catálogo e `createReview`.
   - Adicionar locks pessimistas / reserva atômica em `voteSpecialGameProposal`, `generateNoticeBoardAction` e `saveSelections`.
   - Corrigir barra >100% + auto-scroll em `NoticeBoardMuralClient.tsx`, revalidações `/dashboard` → `/` & `/board`, e recálculo de Guild XP.
3. **P2 — Média (Performance, Leaks & Arquitetura):**
   - Adicionar `maxEntries`/pruning em `dealsCache.ts` e semáforo de concorrência em `dealsService.ts` / `steamStoreClient.ts` / `itadClient.ts`.
   - Corrigir leaks em `GuildMascotCompanion.tsx`, `PersonalQuestHub.tsx`, `LevelUpCelebrationListener.tsx`, `GameAutocomplete.tsx`.
   - Mover helpers exportados de `route.ts` para `src/services/`, adicionar security headers em `next.config.ts`, e resolver `Game.quest_type` em quests pessoais.
4. **P3 — Baixa (Limpeza & Conformidade):**
   - Remover `@google/generative-ai` não usado, limpar os 62 warnings do ESLint, corrigir microtextos `text-[9px]`/`text-[10px]` e labels de acessibilidade em `GuildSettingsModal.tsx`.
