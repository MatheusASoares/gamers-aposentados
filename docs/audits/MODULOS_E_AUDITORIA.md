# 🧩 Manifesto de Módulos & Guia de Auditoria Modular

> **Documento de Arquitetura Lógica & Governança de Audits**  
> **Versão:** 1.1  
> **Estratégia:** Modularização lógica (sem movimentação física de pastas em `src/`), desenhada para permitir **auditorias completas módulo a módulo** com consumo mínimo de contexto e tokens.  
> **Referência Funcional:** [MAPA_FUNCIONAL.md](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/product/MAPA_FUNCIONAL.md)

---

## 🎯 Por que este Manifesto existe?

Auditar o repositório inteiro em uma única conversa esgota o limite de tokens antes de aprofundar em regras de negócio, queries Prisma, segurança e UX.  
Este documento particiona o sistema em **10 módulos lógicos (`M0` a `M9`)** com fronteiras explícitas. Para auditar qualquer módulo, basta ler **exclusivamente** os arquivos listados na seção daquele módulo e os respectivos modelos do [`prisma/schema.prisma`](file:///c:/Users/mathe/Desktop/gamers-aposentados/prisma/schema.prisma).

---

## 📊 Tracker de Auditorias por Módulo

Convenção de relatório de saída: `docs/audits/YYYY-MM-DD/audit-M{N}-{slug}.md`

> 📂 **Histórico de Auditorias Completas (Legado):**
>
> - [2026-07-15](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-07-15/project-audit.md) (`docs/audits/2026-07-15/project-audit.md`)
> - [2026-11-06](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-11-06/audit-report-2026.md) (`docs/audits/2026-11-06/audit-report-2026.md`)
> - [2026-11-23](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-11-23/audit-report-2026-11-23.md) (`docs/audits/2026-11-23/audit-report-2026-11-23.md`)

| Módulo | Nome                                                             | Última Auditoria |                      Status                      | Relatório                                                                                                                                                                                                                                                                 |
| :----: | :--------------------------------------------------------------- | :--------------: | :----------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **M0** | Core, Infraestrutura & Shared UI                                 |        —         |                    `Pendente`                    | —                                                                                                                                                                                                                                                                         |
| **M1** | Autenticação, Usuários & Segurança de Acesso                     |    2026-12-22    |              `Auditado e corrigido`              | [Plano](2026-12-21/audit-M1-auth-security-prompt-e-plano.md) · [PDF do plano](2026-12-21/audit-M1-auth-security-prompt-e-plano.pdf)                                                                                                                                       |
| **M2** | Guildas, Multi-Tenancy & Convites                                |    2026-12-26    |              `Auditado e corrigido`              | [Plano](2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md) · [PDF](2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.pdf) · [Plano UI/UX](2026-12-24/audit-M2-guild-uiux-prompt-e-plano.md) · [PDF UI/UX](2026-12-24/audit-M2-guild-uiux-prompt-e-plano.pdf) |
| **M3** | Randomizer, Pausa Ativa & Quests Pessoais                        |    2026-12-28    |              `Auditado e corrigido`              | [Plano](2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.md) · [PDF do plano](2026-12-26/audit-M3-randomizer-quests-prompt-e-plano.pdf)                                                                                                                               |
| **M4** | Notice Board (Mural de Contratos por IA)                         |    2026-12-29    |              `Auditado e corrigido`              | [Plano](2026-12-29/audit-M4-notice-board-prompt-e-plano.md) · [PDF do plano](2026-12-29/audit-M4-notice-board-prompt-e-plano.pdf)                                                                                                                                         |
| **M5** | Dashboard Central & Hub da Guilda                                |    2026-12-31    |              `Auditado e corrigido`              | [Plano](2026-12-30/audit-M5-dashboard-hub-prompt-e-plano.md) · [PDF do plano](2026-12-30/audit-M5-dashboard-hub-prompt-e-plano.pdf)                                                                                                                                       |
| **M6** | Reviews & Histórico de Quests                                    |        —         |                    `Pendente`                    | —                                                                                                                                                                                                                                                                         |
| **M7** | Perfil, Gamificação Individual, Wardrobe & Hall of Fame          |        —         |                    `Pendente`                    | —                                                                                                                                                                                                                                                                         |
| **M8** | Deals Tracker, Comparador Steam & Deal Oracle                    |        —         |                    `Pendente`                    | —                                                                                                                                                                                                                                                                         |
| **M9** | Builds Lottery (Roleta Anti-Meta, Grimório, Contratos & Sync IA) |    2026-12-16    | `2ª auditoria concluída · Gemini pendente (429)` | [Reauditoria](2026-12-16/audit-M9-builds-lottery-revisao-2.md) · [P0–P3](2026-12-16/audit-M9-builds-lottery.md) · [Plano](2026-12-16/audit-M9-builds-lottery-prompt-e-plano.md) · [PDF do plano](2026-12-16/audit-M9-builds-lottery-prompt-e-plano.pdf)                   |

> 💡 **Ordem recomendada de execução:** `M1` → `M2` → `M3` → `M4` → `M9` → `M8` → `M6` → `M7` → `M5` → `M0` (priorizando superfícies críticas de segurança, concorrência, multi-tenancy, acesso híbrido público e APIs externas/IA).

---

## 🕸️ Mapa de Dependências entre Módulos

```mermaid
flowchart TD
    M0["M0: Core, Infra & Shared UI"]
    M1["M1: Auth, Users & RBAC"]
    M2["M2: Guildas & Multi-Tenancy"]
    M3["M3: Randomizer, Pausa Ativa & Personal Quests"]
    M4["M4: Notice Board (IA)"]
    M5["M5: Dashboard & Hub"]
    M6["M6: Reviews & Histórico"]
    M7["M7: Perfil, XP & Wardrobe"]
    M8["M8: Deals Tracker & Deal Oracle"]
    M9["M9: Builds Lottery (ARPGs & Sync IA)"]

    M0 --> M1
    M0 --> M2
    M0 --> M3
    M0 --> M4
    M0 --> M5
    M0 --> M6
    M0 --> M7
    M0 --> M8
    M0 --> M9

    M1 --> M2
    M1 --> M3
    M1 --> M7
    M1 --> M9
    M2 --> M3
    M2 --> M4
    M2 --> M5
    M2 --> M6
    M2 --> M9
    M3 --> M4
    M3 --> M5
    M3 --> M6
    M3 --> M7
    M4 --> M5
    M6 --> M7
    M8 --> M5
```

---

## 📦 Especificação Detalhada dos Módulos

### M0 — Core, Infraestrutura & Shared UI

- **Escopo Funcional:** Fundação técnica do app, layouts globais, navegação (Desktop Sidebar/Header + Mobile BottomNav/Drawer), primitivos de UI reutilizáveis, cliente Prisma, cliente Gemini, utilitários de IGDB/imagem/rate-limit e scripts de manutenção.
- **Arquivos do Módulo:**
    - **Rotas, Layouts & Config:** `src/app/layout.tsx`, `src/app/globals.css`, `src/app/(main)/layout.tsx`, `src/app/(auth)/layout.tsx`, `next.config.ts`
    - **Libs & Infra:** `src/lib/prisma.ts`, `src/lib/gemini.ts`, `src/lib/igdb-utils.ts`, `src/lib/rate-limiter.ts`, `src/lib/file-validation.ts`, `src/lib/image-compressor.ts`, `src/lib/utils.ts`, `src/app/lib/igdb.ts`, `src/app/lib/backfill-art.ts`
    - **Componentes UI (`src/components/ui/*`):** `app-dropdown.tsx`, `avatar.tsx`, `badge.tsx`, `button.tsx`, `card.tsx`, `dialog.tsx`, `dropdown-menu.tsx`, `game-autocomplete.tsx`, `input.tsx`, `label.tsx`, `separator.tsx`, `tabs.tsx`, `themed-progress-bar.tsx`, `title-badge.tsx`, `user-avatar.tsx`, `user-link.tsx`
    - **Componentes Layout (`src/components/layout/*`):** `actions.ts`, `app-logo.tsx`, `auth-buttons.tsx`, `bottom-nav.tsx`, `breadcrumbs.tsx`, `header.tsx`, `mobile-nav.tsx`, `sidebar.tsx`
    - **Providers:** `src/components/providers/index.tsx`, `src/components/providers/theme-provider.tsx`
    - **Tipos & Scripts:** `src/types/api.ts`, `src/types/game.ts`, `src/scripts/migrate-to-guilds.ts`, `src/scripts/seed-roles.ts`, `src/scripts/verify-phase1.ts`
- **Modelos & Enums Prisma:** `Game` (entidade base compartilhada), `GameStatus`, `QuestType`, índices globais em `prisma/schema.prisma`.
- **Testes Relacionados:**
    - `tests/accessibility-labels.spec.ts`
    - `tests/blob-cleanup-memory.spec.ts`
    - `tests/game-autocomplete-guard.spec.ts`
    - `tests/igdb-sanitization.spec.ts`
    - `tests/schema-cascade-delete.spec.ts`
    - `tests/schema-indexes.spec.ts`
    - `tests/security-backfill.spec.ts`
- **Fronteiras:** Fornece base para M1–M8. Alterações em `ui/*`, `layout/*` ou `prisma.ts` impactam todo o sistema.
- **Checklist de Riscos Específicos:**
    - Ausência ou má configuração de security headers (`CSP`, `X-Frame-Options`, `Referrer-Policy`) em `next.config.ts`.
    - Rate limiter em memória (`rate-limiter.ts`) em ambiente serverless e limpeza de memória.
    - Sanitização de queries IGDB e execução segura de scripts/backfill.
    - Acessibilidade (labels, foco, contraste) e política anti-microtexto/Dual-Paradigm nos componentes `ui/*` e `layout/*`.

---

### M1 — Autenticação, Usuários & Segurança de Acesso

- **Escopo Funcional:** Login, registro de novos usuários, gestão de sessão (NextAuth v5 + JWT/DB), middleware/proxy de proteção de rotas, configurações de conta (alteração de senha, avatar, username), RBAC (`UserRole`) e upload seguro de mídia no Vercel Blob.
- **Arquivos do Módulo:**
    - **Rotas:** `src/app/(auth)/login/page.tsx`, `src/app/(auth)/register/page.tsx`
    - **APIs:** `src/app/api/auth/[...nextauth]/route.ts`, `src/app/api/upload/route.ts`
    - **Core Auth & Actions:** `src/auth.ts`, `src/auth.config.ts`, `src/lib/jwt-session-sync.ts`, `src/next-auth.d.ts`, `src/proxy.ts`, `src/app/lib/actions.ts`, `src/app/lib/user-actions.ts`, `src/lib/permissions.ts`
    - **Helpers Puros de M1:** `src/lib/auth-validation.ts`, `src/lib/credentials-rate-limit.ts`, `src/lib/oauth-account-linking.ts`, `src/lib/profile-image.ts`, `src/lib/register-user.ts`, `src/lib/settings-password-submit.ts`, `src/lib/settings-profile-submit.ts`, `src/lib/upload-handler.ts`
    - **Componentes:** `src/components/auth/login-form.tsx`, `src/components/auth/login-modal.tsx`, `src/components/auth/register-form.tsx`, `src/components/auth/register-modal.tsx`, `src/components/auth/settings-modal.tsx`, `src/components/auth/user-menu.tsx`
- **Modelos & Enums Prisma:** `User`, `Account`, `Session`, `UserRole` (`GUILD_MASTER`, `MEMBER`).
- **Testes Relacionados:**
    - `tests/auth.spec.ts`
    - `tests/auth-rate-limiting.spec.ts`
    - `tests/auth-registration-guild-isolation.spec.ts`
    - `tests/change-password.spec.ts`
    - `tests/rbac-permissions.spec.ts`
    - `tests/upload-sanitization.spec.ts`
    - `tests/auth-accessibility.spec.ts`
    - `tests/auth-modals-ux03.spec.ts`
    - `tests/auth-proxy-boundaries.spec.ts`
    - `tests/auth-ptbr-localization.spec.ts`
    - `tests/auth-session-claims-m2.spec.ts`
    - `tests/auth-timing-enumeration.spec.ts`
    - `tests/auth-validation.spec.ts`
    - `tests/jwt-session-revocation.spec.ts`
    - `tests/oauth-account-linking.spec.ts`
    - `tests/profile-image-update.spec.ts`
    - `tests/settings-modal-password.spec.ts`
    - `tests/settings-modal-profile.spec.ts`
- **Fronteiras:** Consome `rate-limiter.ts` e `file-validation.ts` de M0; provê sessão e permissões para M2–M8. _(Fronteira M1 ↔ M7: `setFavoriteGamesBase`, `setFavoriteGames` e `setFavoriteGamesOfYear` em `src/app/lib/user-actions.ts:153-266`, originalmente `:132-248`, foram confirmadas **não modificadas** na auditoria M1 e permanecem reservadas para auditoria no módulo **M7**.)_
- **Checklist de Riscos Específicos:**
    - Broken Access Control e proteção de rotas no `proxy.ts`.
    - Brute-force e enumeração de usuários no login/registro.
    - Validação de senha atual + hash `bcrypt` em troca de senha.
    - Upload arbitrário, spoofing de MIME type e path traversal em `/api/upload`.
    - Coerência entre `UserRole` em banco e constantes legadas de fundadores.

---

### M2 — Guildas, Multi-Tenancy & Convites

- **Escopo Funcional:** Criação, configuração e troca de guildas (`GuildSwitcher`), entrada via código/link de convite (`/invite/[code]`), gestão de elenco (`GuildRoster`, papéis `LEADER`/`MEMBER` e status `is_active`), regras customizadas da guilda (modo de quest, cotas de indicação, limite de quests ativas) e gamificação/recompensas da guilda (XP, níveis, mascotes, emblemas).
- **Arquivos do Módulo:**
    - **Rotas:** `src/app/(main)/guild/page.tsx`, `src/app/(main)/invite/[code]/page.tsx`
    - **Actions & Engines:** `src/app/lib/guild-actions.ts`, `src/app/lib/guild-gamification-actions.ts`, `src/lib/guild-xp-engine.ts`, `src/lib/guild-gamification-utils.ts`, `src/lib/guild-gamification-sync.ts`, `src/lib/constants/guild-rewards.ts`
    - **Helpers Puros de M2:** `src/lib/guild-radar-auth.ts`, `src/lib/guild-gamification-auth.ts`, `src/lib/guild-security.ts`, `src/lib/guild-validation.ts`, `src/lib/guild-governance.ts`, `src/lib/guild-concurrency.ts`, `src/lib/guild-client-ux.ts`
    - **Componentes (`src/components/guild/*` — 11 ativos):** `AcceptInviteButton.tsx`, `CreateGuildModal.tsx`, `GuildEmptyState.tsx`, `GuildHeader.tsx`, `GuildMascotCompanion.tsx`, `GuildRewardsCustomizationModule.tsx`, `GuildRoster.tsx`, `GuildSettingsModal.tsx`, `GuildStatusBanner.tsx`, `GuildSwitcher.tsx`, `JoinGuildModal.tsx` _(removidos em `B1`: `GuildCustomizerModal.tsx`, `GuildRewardsShowcase.tsx`)_
- **Modelos & Enums Prisma:** `Guild`, `GuildMember`, `GuildRole` (`LEADER`, `MEMBER`).
- **Testes Relacionados (16 specs):**
    - `tests/guild-custom-rules.spec.ts`
    - `tests/guild-gamification.spec.ts`
    - `tests/guild-radar.spec.ts`
    - `tests/guild-radar-auth.spec.ts`
    - `tests/guild-gamification-auth.spec.ts`
    - `tests/guild-security-c3.spec.ts`
    - `tests/guild-validation-a1.spec.ts`
    - `tests/guild-governance-a2.spec.ts`
    - `tests/guild-concurrency-a3.spec.ts`
    - `tests/guild-gamification-a4.spec.ts`
    - `tests/guild-queries-m1.spec.ts`
    - `tests/guild-typography-ux01.spec.ts`
    - `tests/guild-ux-a11y-ux02.spec.ts`
    - `tests/guild-modals-a11y-ux03.spec.ts`
    - `tests/guild-media-clipboard-m2.spec.ts`
    - `tests/guild-cosmetics-cleanup-b1.spec.ts`
- **Fronteiras:** Depende de M1 (sessão) e M0; fornece contexto de `guild_id` e regras de cota/slots para M3, M4, M5, M6 e M9. _(Fronteira M2 ↔ M5: `src/components/dashboard/GuildDashboardWidget.tsx` permanece compatível via `ActiveGuildDetailsDTO` e alias `@deprecated totalHoursPlayed` em `getGuildStats()`; os fallbacks legados `Math.max(2/3, guild.level)`, `.includes()` e a migração para `totalPlatinums` ficam reservados para auditoria no módulo **M5**. Fronteira M2 ↔ M0: em `UX11`/`UX08`, já foram corrigidos microtexto/semântica/ergonomia em `sidebar.tsx`, `bottom-nav.tsx`, `app-logo.tsx`, `user-avatar.tsx` e `dialog.tsx`; o restante de **M0** — incluindo scale `theme-pixel` `11.52px` e alinhamento `--primary` ↔ `--theme-primary` — permanece `Pendente`.)_
- **Checklist de Riscos Específicos:**
    - Isolamento multi-tenant: verificar se toda leitura/mutação checa `GuildMember` do usuário logado.
    - Escalação de privilégio: apenas `LEADER` / `owner_id` deve alterar configurações, cosméticos da guilda ou remover membros.
    - Validação de `invite_code` e prevenção de entrada duplicada ou vazamento de dados de guildas privadas.
    - Consistência de `quest_mode`, `main_quest_nominations`, `side_quest_nominations` e `max_active_quests`.

---

### M3 — Randomizer, Pausa Ativa & Quests Pessoais

- **Escopo Funcional:** Núcleo de escolha e andamento de jogos: gestão de potes (`Pool` / `PoolEntry`), integração IGDB e estimativa HLTB via IA, sorteio transacional com lock pessimista, fluxo de Pausa Ativa com votação por quórum (`SpecialGameProposal` / `SpecialGameVote`), progressão individual/conjunta de quests ativas e o Hub de Quests Pessoais (`PersonalQuestHub`).
- **Arquivos do Módulo:**
    - **Rotas:** `src/app/(main)/randomizer/page.tsx`
    - **APIs:** `src/app/api/pools/route.ts`, `src/app/api/igdb/route.ts`, `src/app/api/games/route.ts`, `src/app/api/ai/hltb/route.ts`
    - **Actions & Libs:** `src/app/lib/pool-actions.ts`, `src/app/lib/quest-actions.ts`, `src/app/lib/special-game-actions.ts`, `src/app/lib/personal-quest-actions.ts`, `src/lib/pools-api.ts`, `src/lib/quest-validation.ts`, `src/lib/randomizer-players.ts`, `src/lib/special-game-permissions.ts`
    - **Cores Puros de M3:** `src/lib/personal-quests-core.ts`, `src/lib/randomizer-status-core.ts`, `src/lib/past-incomplete-games-core.ts`
    - **Componentes:** `src/components/game/ActivePauseVotingBanner.tsx`, `src/components/game/ActivePauseVotingToast.tsx`, `src/components/game/HltbBadge.tsx`, `src/components/game/PersonalQuestHub.tsx`, `src/components/game/RandomizerClient.tsx`, `src/components/game/SpecialReleaseBadge.tsx` e `src/components/game/randomizer/*` (`RandomizerDisplayBox.tsx`, `RandomizerHeader.tsx`, `RandomizerNominations.tsx`, `RandomizerRollOverlay.tsx`, `RandomizerSpecialGameCard.tsx`, `ThemedEmblemIcon.tsx`, `types.ts`) _(removidos em `B1`: `GameCard.tsx` e `removeEntry`)_
- **Modelos & Enums Prisma:** `Pool`, `PoolEntry`, `PoolStatus`, `Game`, `GameProgress`, `SpecialGameProposal`, `SpecialGameVote`, `ProposalStatus`.
- **Testes Relacionados (15 specs — 79/79 verdes em `gamers_agent_db`, `delta = 0`):**
    - `tests/randomizer.spec.ts`, `tests/randomizer-guild-isolation.spec.ts`, `tests/randomizer-igdb-id.spec.ts`
    - `tests/api-pools-draw.spec.ts`, `tests/pools-api-security.spec.ts`, `tests/special-game-voting.spec.ts`
    - `tests/personal-quests-flow.spec.ts`, `tests/game-progress-quest-type-isolation.spec.ts`
    - `tests/quest-eligibility.spec.ts`, `tests/quest-progress-validation.spec.ts`
    - `tests/race-conditions-concurrency.spec.ts`, `tests/ai-hltb-batch.spec.ts`, `tests/past-incomplete-games-isolation.spec.ts`
    - `tests/m3-audit-regressions.spec.ts`, `tests/item-1-5-lote-1-integrity.spec.ts`
- **Fronteiras:** Consome `src/components/ui/game-autocomplete.tsx` (polido em `UX04-1`), `file-validation.ts` (`isValidScreenshotUrl`), `rate-limiter.ts` e `<main>` único de **M0**; lê regras/cotas/`getActiveGuild` de **M2**; aciona `ensureUserContractProgress` de **M4** (`quest-actions.ts:555`) e protege `CampaignContract` em `PUT /api/games`; delega `getUserPersonalQuestHistoryCore` para **M6** (`history-actions.ts`) e alimenta **M5**/**M7** via `GameProgress` (`quest_type`) e `xp-engine.ts`. Helpers legados por e-mail em `src/lib/randomizer-players.ts` permanecem marcados `@deprecated` para módulos ainda não auditados (`board/page.tsx`, `notice-board-actions.ts`, `gamification-actions.ts`).
- **Checklist de Riscos Específicos:**
    - Race conditions em sorteio, `saveSelections`, criação de proposta especial e votação concorrente (`FOR UPDATE` dentro da `$transaction`).
    - Isolamento estrito de `guild_id` em pools, propostas e elegibilidade de jogos anteriores.
    - Isolamento de `GameProgress.quest_type` entre quests da guilda e quests pessoais (evitar colisão com `Game.quest_type`).
    - Validação de limites de batch e rate-limit em `/api/ai/hltb`, `/api/igdb` e `/api/pools`.

---

### M4 — Notice Board (Mural de Contratos por IA)

- **Escopo Funcional:** Geração via Gemini de contratos de campanha sequenciais (`CampaignContract`) para o jogo ativo, controle de tokens/cooldown de IA do usuário, progressão linear (`LOCKED` → `AVAILABLE` → `COMPLETED`) sincronizada com `GameProgress` e conclusão automática ao atingir 100%.
- **Arquivos do Módulo:**
    - **Rotas:** `src/app/(main)/board/page.tsx`
    - **Actions, Services, Cores & Utils:** `src/app/lib/notice-board-actions.ts`, `src/lib/notice-board-core.ts`, `src/lib/notice-board-validation.ts`, `src/services/notice-board-service.ts`, `src/services/notice-board-progression.ts`, `src/lib/notice-board-utils.ts`
    - **Componentes:** `src/components/contracts/NoticeBoardMuralClient.tsx`
- **Modelos & Enums Prisma:** `CampaignContract`, `CampaignContractProgress` (índices `@@index([contract_id])` e `@@index([user_id, status])`), `ContractStatus` (`LOCKED`, `AVAILABLE`, `COMPLETED`; `FAILED` reservado por retrocompatibilidade — `B1-1 A`) e campos em `User` (`notice_board_tokens`, `last_token_reset`, `ai_cooldown_until`).
- **Testes Relacionados (4 specs — 25/25 verdes em `gamers_agent_db`, `delta = 0`):**
    - `tests/notice-board-multiuser.spec.ts`
    - `tests/notice-board-mural-fixes.spec.ts`
    - `tests/notice-board-rate-limiting.spec.ts`
    - `tests/m4-audit-regressions.spec.ts`
- **Fronteiras:** Consome `src/lib/gemini.ts` (`getGeminiClient`) de **M0**; `src/lib/guild-gamification-sync.ts` (`recalculateGuildsXPForUsersCore`, `recalculateUserGuildsXPAndLevelCore`) de **M2** (que também lê `contractProgresses` com `status: "COMPLETED"`); acionado por **M3** via `ensureUserContractProgress` em `src/app/lib/quest-actions.ts:555` e protegido contra edição compartilhada por `PUT /api/games` (`src/app/api/games/route.ts`); atualiza `GameProgress` e invoca `src/app/lib/xp-engine.ts` (`recalculateUserXPAndLevel`), lidos por **M5** e **M7**. Zero imports de `isRandomizerPlayer` / `RANDOMIZER_PLAYER_EMAILS` / `randomizer-players.ts` permanecem em M4 (o comentário legado em `src/lib/randomizer-players.ts` ainda cita `board/page.tsx` e `notice-board-actions.ts` apenas como nota documental).
- **Checklist de Riscos Específicos:**
    - Reserva atômica de `notice_board_tokens` antes da chamada de IA e estorno seguro em falhas ou colisões `P2002`.
    - Cálculo cumulativo de progresso (`[0, 100]`) sem soma duplicada e isolamento por usuário.
    - Autorização de ações administrativas (`clearNoticeBoardAction`) e proteção contra abuso de prompts/JSON inválido do Gemini.

---

### M5 — Dashboard Central & Hub da Guilda

- **Escopo Funcional:** Página inicial autenticada agregando Main Quest e Side Quest ativas, barras de progresso rápido, estatísticas consolidadas, Leaderboard comparativo, atividades recentes, radar da guilda, status de membros, onboarding e alertas de promoções monitoradas.
- **Arquivos do Módulo:**
    - **Rotas:** `src/app/(main)/page.tsx`
    - **Data Loaders:** `src/app/lib/data.ts`
    - **Componentes (`src/components/dashboard/*`):** `ActiveQuestHero.tsx`, `GuildDashboardWidget.tsx`, `GuildOnboardingBanner.tsx`, `GuildRadarWidget.tsx`, `GuildStatusCard.tsx`, `Leaderboard.tsx`, `RecentGames.tsx`, `SideQuestBar.tsx`, `StatsGrid.tsx`, `TrackedDealsAlert.tsx`, `UserProfileWidget.tsx`
    - **Ponto de Atenção / Limpeza:** `src/app/api/leaderboard` (diretório vazio sem `route.ts` — verificar e remover no audit de M5).
- **Modelos & Enums Prisma:** Consultas de leitura em `GameProgress`, `Pool`, `Review`, `Game`, `User`, `Guild`, `GuildMember`, `UserTrackedDeal`.
- **Testes Relacionados:**
    - `tests/dashboard.spec.ts`
    - `tests/dashboard-profile-query.spec.ts`
- **Fronteiras:** Módulo essencialmente agregador/leitor que consolida dados de M2, M3, M6, M7 e M8.
- **Checklist de Riscos Específicos:**
    - Queries N+1, waterfall de Server Components ou overfetching no SSR de `page.tsx` e `data.ts`.
    - Vazamento de dados entre guildas no feed recente, stats ou leaderboard.
    - Conformidade Dual-Paradigm (`lg` 4x1 vs mobile tátil) e regra anti-microtexto (`text-xs` mínimo em badges, `text-sm sm:text-base` em títulos/métricas).
    - `[BY DESIGN]` Preservar `ORDER BY RANDOM()` no dashboard sem sinalizar como bug.

---

### M6 — Reviews & Histórico de Quests

- **Escopo Funcional:** Criação, edição e listagem de reviews (nota, dificuldade, horas reais, texto e galeria de screenshots), além do arquivo histórico de quests concluídas/dropadas com filtros por ano/tipo/status e retomada de jogos dropados (`resumeDroppedQuest` / `joinQuest`).
- **Arquivos do Módulo:**
    - **Rotas:** `src/app/(main)/reviews/page.tsx`, `src/app/(main)/quests/page.tsx`
    - **Actions:** `src/app/lib/review-actions.ts`, `src/app/lib/history-actions.ts`
    - **Componentes Reviews (`src/components/reviews/*`):** `AddReviewModal.tsx`, `EditReviewModal.tsx`, `ReviewCard.tsx`, `ReviewsClient.tsx`
    - **Componentes Histórico (`src/components/history/*`):** `HistoryClient.tsx`, `QuestHistoryCard.tsx`
- **Modelos & Enums Prisma:** `Review`, `GameProgress`, `Game`.
- **Testes Relacionados:**
    - `tests/reviews.spec.ts`, `tests/edit-review-sync.spec.ts`, `tests/review-upload-parallel.spec.ts`
    - `tests/quest-history-guild-isolation.spec.ts`, `tests/join-quest-suggested.spec.ts`, `tests/resume-dropped-quest.spec.ts`
- **Fronteiras:** Upload de screenshots usa `/api/upload` (M1); retomada de quest altera `GameProgress` consumido por M3/M5; conclusão/review sincronizam dados exibidos em M7 e M8.
- **Checklist de Riscos Específicos:**
    - Verificação de ownership em criação/edição/exclusão de reviews e limpeza de blobs órfãos em edição.
    - Validação de faixas numéricas (`rating`, `difficulty`, `hours_played`) e URLs de `screenshots`.
    - Isolamento por guilda nas consultas de histórico e prevenção de conflito de slots ao retomar quests dropadas.

---

### M7 — Perfil, Gamificação Individual, Wardrobe & Hall of Fame

- **Escopo Funcional:** Página de perfil público/pessoal, motor de XP e níveis individuais (`xp-engine.ts`), celebração de Level Up (modal, partículas e áudio Web Audio API), armário de cosméticos (`REWARDS_CATALOG`: títulos, molduras, banners com efeitos, temas globais), Hall of Fame com reivindicação de platinas e vitrine Top 3 All-Time / Top 3 do Ano.
- **Arquivos do Módulo:**
    - **Rotas:** `src/app/(main)/profile/page.tsx`, `src/app/(main)/profile/[identifier]/page.tsx`
    - **Actions, Engine & Constants:** `src/app/lib/gamification-actions.ts`, `src/app/lib/xp-engine.ts`, `src/lib/constants/rewards.ts`
    - **Componentes Gamification (`src/components/gamification/*`):** `LevelUpAudio.ts`, `LevelUpCelebrationListener.tsx`, `LevelUpCelebrationModal.tsx`, `LevelUpParticles.tsx`
    - **Componentes Profile (`src/components/profile/*`):** `avatar-upload.tsx`, `banner-fx-overlay.tsx`, `favorite-games-module.tsx`, `hall-of-fame-gallery.tsx`, `rank-titles-switcher.tsx`, `rewards-customization-module.tsx`
- **Modelos & Enums Prisma:** `User` (`xp_points`, `level`, `equipped_title`, `equipped_frame`, `equipped_banner`, `equipped_theme`, `favoriteGames`, `favoriteGamesYear`), `GameProgress` (`is_platinum`, `platinum_at`).
- **Testes Relacionados:**
    - `tests/profile.spec.ts`
    - `tests/xp-gamification.spec.ts`
    - `tests/level-up-celebration.spec.ts`
- **Fronteiras:** Recebe eventos de conclusão de M3/M4 e atualiza tema global consumido por M0 (`theme-provider.tsx`). _(Fronteira M1 ↔ M7: `setFavoriteGamesBase`, `setFavoriteGames` e `setFavoriteGamesOfYear` em `src/app/lib/user-actions.ts:153-266`, originalmente `:132-248`, **não foram modificadas** na auditoria M1 e ficam sob escopo do módulo **M7**.)_
- **Checklist de Riscos Específicos:**
    - Validação server-side de `requiredLevel` ao equipar título, moldura, banner ou tema (nunca confiar apenas na UI).
    - Consistência matemática de XP/nível e recálculo idempotente ao alternar `is_platinum`.
    - Isolamento de `quest_type` ao adicionar jogos favoritos (não sobrescrever quests ativas).
    - Memory leaks em `AudioContext` (`LevelUpAudio.ts`), timers/animations de partículas e efeitos de banner em mobile.

---

### M8 — Deals Tracker, Comparador Steam & Deal Oracle

- **Escopo Funcional:** Monitoramento de ofertas e comparador Steam Family (USD vs BRL com câmbio real e fallback), integração com IsThereAnyDeal (ITAD) e Steam Storefront, catálogo curado, contador de Steam Sales, rastreamento pessoal de desejos/jogos possuídos/descartados e **Deal Oracle** (recomendações personalizadas por IA baseadas no histórico e gosto do jogador).
- **Arquivos do Módulo:**
    - **Rotas:** `src/app/(main)/deals/page.tsx`
    - **APIs:** `src/app/api/deals/compare/route.ts`, `src/app/api/deals/favorites/route.ts`, `src/app/api/deals/featured/route.ts`, `src/app/api/deals/oracle/route.ts`, `src/app/api/deals/oracle/dismiss/route.ts`, `src/app/api/deals/owned/route.ts`, `src/app/api/deals/reviews/route.ts`, `src/app/api/deals/search/route.ts`, `src/app/api/deals/tracked/route.ts`
    - **Services, Constants & Types:** `src/services/deals/curatedGames.ts`, `src/services/deals/currencyService.ts`, `src/services/deals/dealComparator.ts`, `src/services/deals/dealsCache.ts`, `src/services/deals/dealsOracleService.ts`, `src/services/deals/dealsService.ts`, `src/services/deals/itadClient.ts`, `src/services/deals/steamStoreClient.ts`, `src/lib/constants/steam-sales.ts`, `src/types/deals.ts`
    - **Componentes (`src/components/deals/*`):** `DealComparisonCard.tsx`, `DealOracleSection.tsx`, `DealsContainer.tsx`, `DealsSearch.tsx`, `DealsSkeleton.tsx`, `SteamSaleCountdownCard.tsx`, `TopDealsCarousel.tsx`
- **Modelos & Enums Prisma:** `UserTrackedDeal`, `UserDismissedDeal`, `UserOwnedDeal`, `UserOracleRecommendation`.
- **Testes Relacionados:**
    - `tests/deals-batch-payload-security.spec.ts`, `tests/deals-curated-pool.spec.ts`
    - `tests/deals-filtering-and-atl.spec.ts`, `tests/deals-oracle.spec.ts`
    - `tests/deals-steam-reviews.spec.ts`, `tests/deals-tracked-service.spec.ts`
- **Fronteiras:** Consome Gemini (M0) no Deal Oracle e sessão (M1); expõe `UserTrackedDeal` para o alerta `TrackedDealsAlert` em M5.
- **Checklist de Riscos Específicos:**
    - Limites de tamanho de payload e validação de input em rotas batch (`compare`, `reviews`, `search`).
    - Prevenção de SSRF e timeouts/circuit-breaking nas chamadas externas (Steam, ITAD, AwesomeAPI).
    - Crescimento ilimitado de `dealsCache.ts` em memória (TTL e eviction).
    - Autorização por `user_id` em `tracked`, `owned`, `dismiss` e `oracle`.
    - Legibilidade tipográfica de preços BRL/USD (`text-sm sm:text-base font-black`) e ausência de microtexto (`< 12px`) nos cards.

---

### M9 — Builds Lottery (Roleta Anti-Meta, Grimório, Contratos & Sync IA)

- **Escopo Funcional:** Gerador interativo anti-meta de sementes de builds para 5 Action RPGs (_Diablo IV, Path of Exile 2, Last Epoch, Titan Quest 2, No Rest for the Wicked_) com versionamento temporal por patch, Smart Locks hierárquicos, Modo Caos, gerador de nome temático, histórico volátil em `localStorage`, **Grimório Pessoal** (`SavedBuild`), **Roleta de Contrato** entre membros (`BuildChallenge`), exportação de Card PNG/Markdown e sincronização econômica de estado atual por jogo via IA.
- **Arquivos do Módulo:**
    - **Rotas:** `src/app/(main)/builds-lottery/page.tsx`
    - **Actions & Services:** `src/app/lib/builds-lottery-actions.ts`, `src/services/builds-lottery-sync-service.ts`
    - **Engine, Smart Locks & Utils (`src/lib/builds-lottery/*`):** `engine.ts`, `smart-locks.ts`, `validators.ts`, `name-generator.ts`, `session-history.ts`, `share-card.ts`, `share-seed.ts`
    - **Catálogos (`src/data/builds-lottery/*`):** `registry.ts`, `shared-chaos-modifiers.ts`, `catalogs/diablo-4.s16.ts`, `catalogs/poe-2.v1_0.ts`, `catalogs/last-epoch.s5.ts`, `catalogs/titan-quest-2.v1_0.ts`, `catalogs/nrftw.dez2026-attributes.ts`
    - **Componentes (`src/components/builds-lottery/*`):** `BuildsLotteryClient.tsx`, `GameSelectorHeader.tsx`, `LotteryConduitBoard.tsx`, `LotterySlotCard.tsx`, `ChaosModifierSlot.tsx`, `CharacterNameplate.tsx`, `LotteryFiltersPanel.tsx`, `SessionHistoryDrawer.tsx`, `PersonalGrimoireTab.tsx`, `SaveToGrimoireModal.tsx`, `MemberChallengesTab.tsx`, `ShareBuildCardModal.tsx`
    - **Tipos & Scripts:** `src/types/builds-lottery.ts`, `src/scripts/verify-builds-lottery.ts`
- **Modelos & Enums Prisma:** `SavedBuild`, `BuildChallenge`, `SavedBuildStatus`, `BuildChallengeStatus`, `LotteryCatalogOverride` para cache compartilhado por `game_id`.
- **Testes / Verificações Relacionadas:**
    - `npx tsx src/scripts/verify-builds-lottery.ts`
    - `npx tsx src/scripts/verify-builds-lottery-sync.ts`
- **Fronteiras:** Consome infraestrutura/UI/Gemini de M0, acesso híbrido público (`/builds-lottery` liberado em `src/auth.config.ts`) e `LoginModal` de M1, e contexto de membros da guilda ativa (`getActiveGuild`) de M2. **`[BY DESIGN]` Totalmente isolado de M7 (`xp-engine.ts`) e `guild-xp-engine.ts` — não concede nem altera XP.**
- **Checklist de Riscos Específicos:**
    - **Fidelidade Factual dos Catálogos:** garantir zero contaminação de jogos anteriores da mesma franquia (ex: classes/ascendancies de PoE 1 no PoE 2 ou maestrias de TQ 1 no TQ 2) e ausência de travas de contagem fixa no Zod que impeçam patches reais.
    - **Imparcialidade & Integridade da Engine:** evitar truncamento viciado (`maxCap`), garantir que `rerollSingleSlot` preserve slots independentes/nome e que Smart Locks respeitem relações `1:1` vs `N:M` sem conflito silencioso com filtros de exclusão.
    - **Imutabilidade Histórica:** `SavedBuild` e `BuildChallenge` devem renderizar sempre a partir de `roll_snapshot` mesmo quando o `systemModel` de um jogo mudar (ex: _No Rest for the Wicked_ migrando para 24 classes).
    - **Economia de IA & Concorrência (Sync por Jogo):** escopo estrito ao `activeGameId` selecionado, cache compartilhado no PostgreSQL com cooldown global (24h+), lock anti-clique duplo e validação Zod obrigatória antes de sobrescrever o catálogo.
    - **Segurança de Acesso Híbrido:** `?share=CODE` deve expor apenas campos públicos da semente (nunca e-mail ou dados privados), mantendo mutações de Grimório/Contratos/Sync protegidas por `auth()`.

---

## 🛡️ Protocolo de Auditoria Módulo a Módulo

### Formato Oficial de Auditoria (Plano Unificado por Fase + PDF Editorial)

- **Saída padrão única:** `docs/audits/YYYY-MM-DD/audit-M{N}-{slug}-prompt-e-plano.md` + `.pdf`
- **Estrutura obrigatória (skill global `audit-plan-unified`):** **(1)** Capa com Matriz de Prioridade `Tier S/A/B/C` clicável, **(2)** Índice por Fase (2–5 IDs correlatos por fase), **(3)** Protocolo Comum (`01–08`), **(4)** **1 prompt consolidado por Fase — nunca por ID** (1 chat limpo por Fase com aprovação em lote + fichas detalhadas por ID + pré-diagnóstico com `impeccable` e `web-design-guidelines` + comparativo visual Antes/Depois via Playwright headless nas fases de UI/UX), **(5)** Dependências e **(6)** Registro de Execução granular por ID.

### Os 5 Pilares Obrigatórios (+ Pilar 6 Condicional para Módulos com IA)

1. **Segurança (OWASP 2025 & Multi-Tenancy):** autenticação, autorização, RBAC, isolamento de `guild_id`/`user_id`, validação/sanitização de inputs, proteção de rotas/APIs (incluindo rotas híbridas públicas como `?share=CODE`) e segredos.
2. **Regras de Negócio, Integridade de Dados & Concorrência:** invariantes do domínio, locks pessimistas, transações atômicas, prevenção de TOCTOU, imparcialidade de sorteios/engines e consistência de estados no Prisma.
3. **Performance, Queries Prisma & Memory Leaks:** N+1, índices faltantes, payloads grandes, caches em memória sem TTL, listeners/timers/Web Audio não limpos (ex: `setInterval` de roletas sem cleanup).
4. **UX/UI, Acessibilidade & Regras do `GEMINI.md`:** executar **`impeccable`** (`critique` + `adapt` + `detect --json`, respeitando `.agent/skills/impeccable/reference/project-calibration.md`) + **`web-design-guidelines`** (`command.md`) — usando **fluxo `critique` dual-agent completo em módulos com UI pesada** e **modo enxuto (`detect` + `adapt` + `web-design-guidelines`) em módulos com UI leve** — acompanhado de captura **Playwright headless diagnóstica** (`1440×900` + `390×844`, telemetria DOM, smoke de interações/modais/temas e inspeção visual seletiva de 4–6 PNGs em `medium`). Cobrir Dual-Paradigm (Desktop `lg` `4x1` vs Mobile `2x2`/tátil `>= 44×44px`), política anti-microtexto (mínimo `text-xs` em badges, `text-sm sm:text-base` em títulos/métricas), coesão nos 5 temas sem vazamento de `#bd0df2`/roxo hardcoded e respeito à exceção oficial da marca (`#bd0df2` Cyberpunk Neon).
5. **Clean Code, Tipagem TypeScript & Cobertura de Testes:** duplicação de lógica, `any` implícito/explícito, tratamento de erros silencioso e lacunas nos specs/scripts de verificação do módulo.
6. **_(Condicional — Módulos `M4`, `M8` e `M9`)_ Governança de IA & Fidelidade Factual:** escopo estrito por item/jogo selecionado (nunca varrer listas inteiras à toa), cache compartilhado em banco com cooldown/circuit-breaker contra gasto duplicado, validação Zod antes de persistir saídas de LLM e checagem anti-alucinação de dados reais de jogos.

### Regras de Economia de Tokens (Token Budget)

- **1 módulo por conversa nova:** nunca auditar 2+ módulos no mesmo contexto se o módulo for médio/grande.
- **Leitura estrita por escopo:** ler apenas os arquivos listados no módulo alvo + o trecho relevante de `prisma/schema.prisma`. Não varrer `src/` inteiro.
- **Respeitar itens `[BY DESIGN]`:** não gastar tokens nem reportar falsos positivos sobre a paleta `#bd0df2` (exceção oficial em `GEMINI.md`), `ORDER BY RANDOM()` no Dashboard (`M5`), ou ausência de XP no `Builds Lottery` (`M9`).
- **Validação focada:** rodar `npx tsc --noEmit` e apenas os arquivos `.spec.ts` / scripts listados no módulo.
- **Inspeção visual controlada por orçamento:** usar Playwright headless (evitando `browser_subagent` interativo), inspecionando 4–6 PNGs prioritários em `MediaResolution: "medium"` no pré-diagnóstico e 2–4 PNGs no "Depois" de fases UI/UX, sem leituras em `"high"` ou capturas redundantes.
- **Persistência:** salvar o relatório em `docs/audits/YYYY-MM-DD/audit-M{N}-{slug}-prompt-e-plano.md` + `.pdf` e atualizar a tabela **Tracker de Auditorias** neste arquivo.

---

## 📋 Template Oficial de Prompt para Iniciar um Audit Modular

Copie e cole em uma **nova conversa**, substituindo `[M3]` pelo módulo desejado e `YYYY-MM-DD` pela data atual (**1 prompt consolidado por Fase — nunca por ID**, 1 chat limpo por Fase, com aprovação em lote, Registro de Execução granular por ID e pré-diagnóstico + Antes/Depois via Playwright headless nas fases de UI/UX, seguindo a skill global `audit-plan-unified`):

```markdown
Quero fazer a **auditoria completa e gerar o Plano Unificado de Correções (1 prompt por Fase, nunca por ID)** do módulo [M3], seguindo @docs/audits/MODULOS_E_AUDITORIA.md e a skill global `audit-plan-unified`.

Regras da sessão (somente leitura — não edite código da aplicação):

1. **Escopo estrito:** leia apenas a seção [M3] de @docs/audits/MODULOS_E_AUDITORIA.md, os arquivos listados nela e os respectivos modelos em @prisma/schema.prisma. Não faça varredura global do repositório.
2. **Pré-diagnóstico linha-a-linha:** audite os 5 pilares obrigatórios (e o Pilar 6 se o módulo for M4, M8 ou M9), respeitando os itens [BY DESIGN] (exceção Cyberpunk Neon `#bd0df2`, `ORDER BY RANDOM()` no Dashboard e ausência de XP no Builds Lottery). Bugs/requisitos extras (se houver): [LISTAR ou "apenas achados da auditoria"].
3. **Pré-diagnóstico Frontend (antes de fechar os IDs `UX*`):** quando o módulo tiver interface/UI, execute `impeccable` (`critique` dual-agent em UI pesada / modo enxuto `detect` + `adapt` em UI leve, respeitando `project-calibration.md`) + `web-design-guidelines` + Playwright headless diagnóstico (Desktop `1440×900` + Mobile `390×844`, telemetria DOM, smoke de interações/modais/temas e inspeção visual seletiva de 4–6 PNGs em `MediaResolution: "medium"`).
4. **Validação focada:** execute `npx tsc --noEmit` e apenas os testes/scripts listados para o módulo [M3].
5. **Entregáveis:** gere `docs/audits/YYYY-MM-DD/audit-M{N}-{slug}-prompt-e-plano.md` e a versão editorial `.pdf` (1 página por prompt consolidado de Fase + páginas complementares de detalhes quando necessário + links internos clicáveis) contendo:
    - Capa + Matriz de Prioridade `Tier S/A/B/C`;
    - Índice por Fase (2–5 IDs correlatos por fase);
    - Protocolo Comum (`01–08` com aprovação em lote, validação `impeccable detect` + `web-design-guidelines` e comparativo visual Antes/Depois via Playwright headless com inspeção seletiva em `medium` para fases UI/UX);
    - 1 prompt consolidado por Fase (**nunca por ID**) + fichas detalhadas por ID (+ fase de homologação `H1`/`H2`);
    - Dependências e Registro de Execução granular por ID.
6. Atualize o Tracker em @docs/audits/MODULOS_E_AUDITORIA.md.
```
