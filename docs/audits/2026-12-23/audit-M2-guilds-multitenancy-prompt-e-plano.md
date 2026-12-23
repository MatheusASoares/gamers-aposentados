# Plano Unificado de Correções — Módulo M2 (Guildas, Multi-Tenancy & Convites)

> **Projeto:** Gamers Aposentados  
> **Módulo:** `M2 — Guildas, Multi-Tenancy & Convites`  
> **Data:** 23 de Dezembro de 2026  
> **Formato:** Padrão Unificado (`14 achados acionáveis / 5 fases / 16 prompts individuais`)  
> **PDF Editorial:** [`audit-M2-guilds-multitenancy-prompt-e-plano.pdf`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.pdf) *(21 páginas clicáveis — 1 prompt por página)*  
> **Escopo & Fronteiras:** Auditoria restrita aos 19 arquivos do módulo M2, modelos `Guild`/`GuildMember`/`GuildRole` em [`prisma/schema.prisma`](file:///c:/Users/mathe/Desktop/gamers-aposentados/prisma/schema.prisma) e 3 specs M2. Consumidores externos (`M3` Randomizer, `M5` Dashboard/Radar, `M6` Histórico e `M9` Builds Lottery) mantêm seus contratos públicos intactos; apenas achados da auditoria linha-a-linha foram incluídos.

---

## Evidências da Validação Dinâmica (`2026-12-23`)

- **`npx tsc --noEmit`:** **PASSOU** (0 erros).
- **Suíte Playwright M2 (3 arquivos / 17 testes totais):** **14 passaram**, **2 falharam**, **1 intencionalmente omitido por risco de mutação no banco real**.
  - `tests/guild-custom-rules.spec.ts`: **4/4 passaram** (cria/remove fixture própria).
  - `tests/guild-radar.spec.ts`: **5/5 passaram** (cria/remove fixtures próprias).
  - `tests/guild-gamification.spec.ts`: **5/7 testes puros passaram** e **2 falharam** (`calculateGuildLevelFromXP` e `getGuildScaleFactor` ainda esperam a curva linear antiga, divergindo da curva sub-linear atual `Base 720` / potência `0.65` em `src/lib/guild-xp-engine.ts`). O 8º teste (`Guild XP and Level in database updates correctly`, linhas `107-124`) foi **deliberadamente pulado** na auditoria porque executa `prisma.guild.findFirst()` seguido de `prisma.guild.update()` sem rollback, o que sobrescreveria `equipped_title` e `equipped_emblem` de uma guilda real no PostgreSQL local (registrado como `A5`).

---

## Prioridade dos Achados

| Tier | Severidade | Qtd | IDs |
| :--- | :--- | :---: | :--- |
| **TIER S** | Crítica | 3 | `C1`, `C2`, `C3` |
| **TIER A** | Alta | 6 | `A1`, `A2`, `A3`, `A4`, `A5`, `UX01` |
| **TIER B** | Média | 4 | `M1`, `UX02`, `UX03`, `M2` |
| **TIER C** | Baixa | 1 | `B1` |
| **Homologação** | Fechamento | 2 | `H1`, `H2` |

> **Comece pela blindagem multi-tenant e de privilégios:** `C1` fecha a exposição sem autenticação de todas as guildas em `getOtherGuildsRadar()` e `getAllGuildsForSelector()`; na sequência, `C2` elimina o RBAC legado por e-mail em `runBackfillGuildXP()` e o risco de troca de aba em `equipGuildCosmeticsAction()`, e `C3` endurece entropia/rate-limit de `invite_code`, cookie `active_guild_id` e validação de `avatarUrl`.

---

## 0. Protocolo Comum (Válido para Todos os 16 Prompts)

- **01** Trabalhar exclusivamente em `c:\Users\mathe\Desktop\gamers-aposentados`. Ler apenas esta seção `0`, o item `[ID]` atual e os arquivos listados nele. Não fazer varredura global do repositório.
- **02** Primeira resposta **somente em leitura**: diagnóstico curto, escopo, dependências, testes e dúvidas que mudam a solução. Parar e aguardar **`"de acordo"`** antes de editar código.
- **03** Após aprovação, limitar a intervenção estritamente ao ID atual. Reproduzir o caso quando aplicável, corrigir a causa-raiz e manter teste de regressão. Evitar alterações paralelas em outros módulos.
- **04** Preservar `GEMINI.md`: PT-BR nas mensagens ao usuário, exceção de marca `#bd0df2`, Diretriz Responsiva Dual-Paradigm e Política Anti-Microtexto (`>= text-xs` / `12px`). Respeitar contratos consumidos por `M3`, `M5`, `M6` e `M9`.
- **05** Não executar comandos destrutivos, reset de banco ou migrations irreversíveis sem confirmação explícita. Nunca rodar o 8º teste legado de `tests/guild-gamification.spec.ts` antes de corrigi-lo em `A5`.
- **06** Não invocar `browser_subagent` sem pedido explícito. Em tarefas de UI, validar responsividade desktop/mobile, toque, teclado, foco, contraste e labels via código/testes.
- **07** Ao concluir: apresentar antes/depois, arquivos afetados, testes realmente executados (`npx tsc --noEmit`, specs focados) e pendências. Registrar as evidências do ID na tabela **Registro de Execução** deste arquivo.
- **08** **Um chat limpo por ID.** Nunca avançar automaticamente para o próximo ID.

---

## Índice por Fase

### 01 — Blindagem multi-tenant, RBAC & convites (P0)
- **`C1`** (TIER S / Crítica) — Proteger `getOtherGuildsRadar()` e `getAllGuildsForSelector()` com `auth()` e projeção segura
- **`C2`** (TIER S / Crítica) — Migrar `runBackfillGuildXP()` para RBAC DB-first e blindar `equipGuildCosmeticsAction()`
- **`C3`** (TIER S / Crítica) — Endurecer `invite_code` (CSPRNG + rate-limit), cookie `active_guild_id` e `avatarUrl`

### 02 — Regras de domínio, governança & concorrência (P1)
- **`A1`** (TIER A / Alta) — Centralizar validação Zod de guilda e impedir corrupção de `side_quest_nominations`
- **`A2`** (TIER A / Alta) — Corrigir governança de cargos/membros ativos e saída/transferência do fundador
- **`A3`** (TIER A / Alta) — Eliminar race conditions (`P2002`/`P2025`/TOCTOU) nas mutações de guilda
- **`A4`** (TIER A / Alta) — Corrigir sinergia co-op determinística, recálculo de nível, fallback de cosméticos e `getGuildStats()`

### 03 — Performance, queries Prisma & suíte de testes (P2)
- **`A5`** (TIER A / Alta) — Remover mutação destrutiva no banco real e alinhar specs M2 à engine e ações reais
- **`M1`** (TIER B / Média) — Eliminar overfetching Prisma e dupla query em `/invite/[code]`

### 04 — UX/UI, acessibilidade, anti-microtexto & clean code (P3)
- **`UX01`** (TIER A / Alta) — Eliminar as 16 violações da Política Anti-Microtexto (`text-[8px]`/`10px`/`11px`) em M2
- **`UX02`** (TIER B / Média) — Corrigir feedback de erro, sincronização de estado ao trocar guilda e a11y do Armário/Roster
- **`UX03`** (TIER B / Média) — Proteger `inviteCode` contra sobrescrita ao renomear guilda e corrigir a11y dos modais
- **`M2`** (TIER B / Média) — Corrigir `<video src>` vs `<source>`, `prefers-reduced-motion`, clipboard e `select-none`
- **`B1`** (TIER C / Baixa) — Consolidar resolução de cosméticos/brasão 3D em `/invite/[code]` e limpar código morto

### 05 — Homologação e encerramento
- **`H1`** (Homologação) — Regressão automatizada completa do módulo M2 em banco isolado
- **`H2`** (Homologação) — Revisão final multi-tenant, fronteiras M2 ↔ M3/M5/M6 e fechamento do Tracker

---

## Fase 01 — Blindagem multi-tenant, RBAC & convites (P0)

### C1 · TIER S / Crítica — Proteger `getOtherGuildsRadar()` e `getAllGuildsForSelector()` com `auth()` e projeção segura
- **Evidência:** Ambas as Server Actions em `"use server"` executam `prisma.guild.findMany()` sem chamar `auth()`. Qualquer requisição não autenticada enumera todas as guildas, slugs, níveis, membros ativos (nome, avatar, nível) e jogos em andamento do banco.
- **Arquivos:** `src/app/lib/guild-actions.ts:1007-1086`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 01 · C1 · Proteger getOtherGuildsRadar() e getAllGuildsForSelector()
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item C1.
Comece somente em leitura. Resuma o plano e confirme comigo a política de visibilidade do Radar da Comunidade (todas as guildas para usuários autenticados vs apenas guildas do usuário) antes de editar. Pare e aguarde meu "de acordo".

Exija sessão autenticada via auth() em getOtherGuildsRadar() e getAllGuildsForSelector(), retornando [] quando não autenticado. Aplique a política de visibilidade aprovada e evite expor IDs internos desnecessários de GuildMember no DTO do radar.

Critério de aceite:
Chamadas sem sessão retornam lista vazia sem consultar o banco; chamadores autenticados respeitam o escopo definido sem quebrar M5/M6. Rode npx tsc --noEmit e teste unitário de autorização.
Registre as evidências de C1 no plano unificado. Não avance para o próximo ID.
```

### C2 · TIER S / Crítica — Migrar `runBackfillGuildXP()` para RBAC DB-first e blindar `equipGuildCosmeticsAction()`
- **Evidência:** `runBackfillGuildXP()` ainda autoriza via `isRandomizerPlayer(session.user.email)` (lista legada de e-mails/`@test.com`) em vez de `isGuildMaster()` DB-first; `equipGuildCosmeticsAction()` não recebe `guildId` explícito (sujeito a troca de aba no cookie), retorna `error.message` bruto ao cliente, salva strings não normalizadas (`assetUrl`/`id`) e chama `revalidatePath("/(main)/guild")`.
- **Arquivos:** `src/app/lib/guild-gamification-actions.ts:15-147`, `src/components/guild/GuildRewardsCustomizationModule.tsx:125-150`, `src/app/(main)/guild/page.tsx:83-91`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 01 · C2 · RBAC DB-first em runBackfillGuildXP() e blindagem de equipGuildCosmeticsAction()
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item C2.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Substitua isRandomizerPlayer(session.user.email) por isGuildMaster(session.user) DB-first em runBackfillGuildXP(). Em equipGuildCosmeticsAction(), aceite guildId explícito (com fallback seguro apenas se necessário) verificando role === "LEADER" naquela guilda via Prisma, normalize os cosméticos salvos para reward.name canônico, remova o vazamento de error.message bruto ao cliente e limpe os revalidatePath("/(main)/guild") inválidos.

Critério de aceite:
Backfill exige role GUILD_MASTER; equipar cosmético em aba de outra guilda não altera a guilda errada; erros internos não vazam ao cliente. Rode npx tsc --noEmit e testes unitários focados.
Registre as evidências de C2 no plano unificado. Não avance para o próximo ID.
```

### C3 · TIER S / Crítica — Endurecer `invite_code` (CSPRNG + rate-limit), cookie `active_guild_id` e `avatarUrl`
- **Evidência:** `createGuild()` gera `invite_code` com `Math.random()` de 4 dígitos (9.000 combinações por prefixo); `joinGuildByInviteCode()` e `getGuildByInviteCode()` não têm rate-limiting (permitindo brute-force e entrada em guildas privadas); o cookie `active_guild_id` é gravado sem `httpOnly`/`secure` e apagado em `leaveGuild()` sem checar se corresponde à guilda saída; `avatarUrl` é salvo sem validar esquema/origem.
- **Arquivos:** `src/app/lib/guild-actions.ts:227-232,261-421,722-725,780-815`, `src/app/(main)/invite/[code]/page.tsx:18-32`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 01 · C3 · Endurecer invite_code, cookie active_guild_id e avatarUrl
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item C3.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Gere invite_code com crypto.randomBytes (alta entropia) em createGuild(). Aplique rate-limiting em joinGuildByInviteCode() e getGuildByInviteCode() e reduza a projeção pública de convite ao estritamente necessário. Centralize a gravação do cookie active_guild_id com httpOnly: true, sameSite: "lax" e secure em produção, limpando-o em leaveGuild() apenas quando coincidir com guildId. Valide avatarUrl contra esquemas inseguros (ou remova campo não aceito).

Critério de aceite:
Tentativas repetidas de convite inválido são limitadas; cookie possui flags seguras; avatarUrl rejeita javascript:/data:; novos códigos usam entropia criptográfica. Rode npx tsc --noEmit e testes focados.
Registre as evidências de C3 no plano unificado. Não avance para o próximo ID.
```

---

## Fase 02 — Regras de domínio, governança & concorrência (P1)

### A1 · TIER A / Alta — Centralizar validação Zod de guilda e impedir corrupção de `side_quest_nominations`
- **Evidência:** `CreateGuildModal` e `GuildSettingsModal` enviam `sideQuestNominations: 0` no modo `ONLY_MAIN`; `createGuild()` converte `0` falsy para `3` e `updateGuildSettings()` sobrescreve o valor salvo para `1`. Além disso, `questMode`, `description` (sem limite no servidor), `NaN`/floats em indicações e `inviteCode` inválido (ignorado silenciosamente em `updateGuildSettings`) carecem de validação Zod, e os limites divergem (`1..6` UI vs `1..10` servidor).
- **Arquivos:** `src/app/lib/guild-actions.ts:261-355,470-569`, `src/components/guild/CreateGuildModal.tsx:40-47,184-225`, `src/components/guild/GuildSettingsModal.tsx:90-98,270-305`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 02 · A1 · Validação Zod de guilda e preservação de side_quest_nominations
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item A1.
Comece somente em leitura. Resuma o plano e confirme comigo o limite máximo oficial de indicações (6 ou 10) e o comportamento de side_quest_nominations em ONLY_MAIN. Pare e aguarde meu "de acordo".

Crie schemas Zod em src/lib/guild-validation.ts validando name (3–35), description (máx. 200), inviteCode (erro explícito se inválido), questMode ("ONLY_MAIN" | "MAIN_AND_SIDE") e inteiros finitos nas cotas de indicação. Preserve side_quest_nominations ao alternar para ONLY_MAIN (ou omita o campo no payload dos modais) e alinhe os limites entre UI e servidor.

Critério de aceite:
Alternar para ONLY_MAIN e voltar para MAIN_AND_SIDE preserva side_quest_nominations; questMode/NaN/floats/inviteCode inválidos são rejeitados com erro PT-BR claro. Rode npx tsc --noEmit e testes de validação.
Registre as evidências de A1 no plano unificado. Não avance para o próximo ID.
```

### A2 · TIER A / Alta — Corrigir governança de cargos/membros ativos e saída/transferência do fundador
- **Evidência:** `leaveGuild()` bloqueia a saída do fundador citando "promova outro membro a dono" e "Exclua a guilda nas configurações", mas nenhuma das duas ações existe; co-líderes não-fundadores não têm botão "Sair da Guilda" no `GuildHeader` (`isLeader ? ... : !guild.isOwner`); `promoteMember()` não valida `newRole` nem impede auto-rebaixamento; `kickMember()` permite auto-expulsão; `toggleMemberActiveStatus()` permite desativar 100% dos membros; `GuildRoster` exibe ações sobre o fundador sem saber quem é `ownerId`.
- **Arquivos:** `src/app/lib/guild-actions.ts:426-465,575-728`, `src/components/guild/GuildHeader.tsx:318-341`, `src/components/guild/GuildRoster.tsx:222-265`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 02 · A2 · Governança de cargos, membros ativos e saída/transferência do fundador
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item A2.
Comece somente em leitura. Resuma o plano e confirme comigo as regras de hierarquia (co-líder vs co-líder, transferência de posse e exclusão de guilda com 1 membro). Pare e aguarde meu "de acordo".

Valide newRole em runtime, bloqueie auto-expulsão/auto-rebaixamento e impeça deixar 0 membros ativos na guilda. Exponha isOwner por membro no DTO para ocultar ações inválidas sobre o fundador no GuildRoster e exiba o botão "Sair da Guilda" também para co-líderes não-fundadores no GuildHeader. Implemente o fluxo aprovado de transferência de posse/exclusão segura de guilda vazia (ou alinhe as mensagens de erro com a regra definida).

Critério de aceite:
Nenhum membro ativo zero, nenhuma auto-expulsão, co-líder consegue sair da guilda e fundador tem caminho real e consistente. Rode npx tsc --noEmit e testes unitários de governança.
Registre as evidências de A2 no plano unificado. Não avance para o próximo ID.
```

### A3 · TIER A / Alta — Eliminar race conditions (`P2002`/`P2025`/TOCTOU) nas mutações de guilda
- **Evidência:** `joinGuildByInviteCode()` verifica `alreadyMember` e faz `guildMember.create()` fora de transação sem tratar `P2002` (clique duplo retorna erro); `updateGuildSettings()` não trata `P2002` concorrente em `slug`/`invite_code`; `kickMember()`, `promoteMember()` e `toggleMemberActiveStatus()` não usam lock pessimista `FOR UPDATE` na guilda nem tratam `P2025` quando o alvo já saiu.
- **Arquivos:** `src/app/lib/guild-actions.ts:363-465,470-667`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 02 · A3 · Eliminar race conditions (P2002/P2025/TOCTOU) em guild-actions
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item A3.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Torne joinGuildByInviteCode() idempotente tratando P2002 como alreadyMember. Envolva kickMember(), promoteMember() e toggleMemberActiveStatus() em prisma.$transaction com lock FOR UPDATE na linha da guilda e tratamento amigável de P2025. Em updateGuildSettings(), trate P2002 com retry seguro para slug e erro claro de conflito para invite_code.

Critério de aceite:
Aceite simultâneo de convite não falha com P2002; mutações concorrentes de cargo/expulsão/configuração preservam invariantes sem erros crus. Rode npx tsc --noEmit e testes focados.
Registre as evidências de A3 no plano unificado. Não avance para o próximo ID.
```

### A4 · TIER A / Alta — Corrigir sinergia co-op determinística, recálculo de nível, fallback de cosméticos e `getGuildStats()`
- **Evidência:** Em `computeGuildGamificationData()`, `coopBonusXP` depende da ordem de iteração dos membros quando `progress.quest_type` diverge; `getGuildLevelProgress()` gera `NaN` para `level < 1`; `toggleMemberActiveStatus()` altera `activeMemberCount` sem recalcular `guild.level`; `guild/page.tsx:48` e `GuildHeader.tsx:71` usam `Math.max(2, level)` / `Math.max(3, level)` (exibindo cosméticos bloqueados em guildas Nv 1–2) e `.includes()` frouxo; `getGuildStats()` retorna platinas no campo `totalHoursPlayed`.
- **Arquivos:** `src/lib/guild-gamification-utils.ts:144-187`, `src/lib/guild-xp-engine.ts:68-103`, `src/app/lib/guild-actions.ts:426-465,820-883`, `src/app/(main)/guild/page.tsx:39-48`, `src/components/guild/GuildHeader.tsx:66-78`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 02 · A4 · Sinergia co-op determinística, fallback de cosméticos e getGuildStats()
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item A4.
Comece somente em leitura. Resuma o plano e confirme comigo se podemos adicionar totalPlatinums em getGuildStats() mantendo alias de compatibilidade se necessário. Pare e aguarde meu "de acordo".

Em computeGuildGamificationData(), use Math.max para coopBonusXP tornando-o independente da ordem dos membros. Blinde getGuildLevelProgress() para level < 1 ou NaN. Ao alterar is_active em toggleMemberActiveStatus(), sincronize o nível da guilda. Remova Math.max(2/3, level) e .includes() frouxo nos fallbacks de mascote/banner (não exibir itens ainda bloqueados) e alinhe a semântica de totalPlatinums em getGuildStats()/GuildHeader.

Critério de aceite:
Guilda Nv 1 não exibe mascote Nv 2 nem banner Nv 3; cálculo co-op é determinístico para qualquer ordem de membros; nível permanece coerente após toggle de membro ativo. Rode npx tsc --noEmit e testes da engine.
Registre as evidências de A4 no plano unificado. Não avance para o próximo ID.
```

---

## Fase 03 — Performance, queries Prisma & suíte de testes (P2)

### A5 · TIER A / Alta — Remover mutação destrutiva no banco real e alinhar specs M2 à engine e ações reais
- **Evidência:** `tests/guild-gamification.spec.ts:14-38` falha hoje em 2 testes (curva linear antiga vs curva sub-linear atual) e o teste das linhas `107-124` chama `prisma.guild.findFirst()` e sobrescreve `equipped_title`/`equipped_emblem` de uma guilda real sem rollback! Além disso, `guild-custom-rules.spec.ts` e `guild-radar.spec.ts` testam apenas queries Prisma diretas, sem cobrir `computeGuildGamificationData()` nem as validações/regras reais de M2.
- **Arquivos:** `tests/guild-gamification.spec.ts`, `tests/guild-custom-rules.spec.ts`, `tests/guild-radar.spec.ts`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 03 · A5 · Corrigir teste destrutivo e alinhar specs M2 ao código real
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item A5.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Substitua o teste destrutivo em tests/guild-gamification.spec.ts (prisma.guild.findFirst() + update sem rollback) por uma fixture isolada criada e removida no próprio spec. Atualize as asserções de calculateGuildLevelFromXP() e getGuildScaleFactor() para a curva sub-linear atual (Base 720, expoente 1.48, potência 0.65) e adicione cobertura para computeGuildGamificationData(), validação Zod (A1), autorização multi-tenant (C1–C3) e governança (A2–A3).

Critério de aceite:
Zero mutação em registros pré-existentes do banco; 100% dos testes de guild-gamification.spec.ts, guild-custom-rules.spec.ts e guild-radar.spec.ts passam. Rode npx tsc --noEmit e os specs M2.
Registre as evidências de A5 no plano unificado. Não avance para o próximo ID.
```

### M1 · TIER B / Média — Eliminar overfetching Prisma e dupla query em `/invite/[code]`
- **Evidência:** `getGuildStats()` inclui relações completas `winner_game` e `game` sem usar nenhum campo delas; `getOtherGuildsRadar()` carrega todo o histórico de potes fechados de todas as guildas para pegar só o último Main/Side em JS; `getUserGuilds()` busca todas as linhas de membros só para contar; `getActiveGuild()` repete o mesmo `include` 3 vezes; `invite/[code]/page.tsx` consulta `getGuildByInviteCode()` duas vezes por requisição (`generateMetadata` + página).
- **Arquivos:** `src/app/lib/guild-actions.ts:52-209,780-883,1007-1071`, `src/app/(main)/invite/[code]/page.tsx:18-32`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 03 · M1 · Eliminar overfetching Prisma e dupla query em /invite/[code]
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item M1.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Otimize getGuildStats() removendo includes inutilizados (use count + select mínimo de game_id, user_id, is_platinum). Limite a busca de potes em getOtherGuildsRadar() para evitar carregar o histórico completo de todas as guildas. Deduplique o objeto include de getActiveGuild(), otimize a contagem de membros em getUserGuilds() e envolva a leitura de /invite/[code] em React.cache() para evitar dupla query por render.

Critério de aceite:
DTOs retornados mantêm o mesmo contrato com payload SQL reduzido e apenas 1 query em /invite/[code]. Rode npx tsc --noEmit e tests/guild-radar.spec.ts.
Registre as evidências de M1 no plano unificado. Não avance para o próximo ID.
```

---

## Fase 04 — UX/UI, acessibilidade, anti-microtexto & clean code (P3)

### UX01 · TIER A / Alta — Eliminar as 16 violações da Política Anti-Microtexto (`text-[8px]`/`10px`/`11px`) em M2
- **Evidência:** `GEMINI.md` proíbe fontes `< 12px` (`text-xs` mínimo). Encontradas 16 ocorrências: `GuildRoster.tsx` (6 ocorrências incluindo `text-[8px]` no modal de expulsão!), `CreateGuildModal.tsx` (7 ocorrências `text-[10px]`/`text-[11px]`), `GuildHeader.tsx:429`, `GuildSwitcher.tsx:99` e `GuildMascotCompanion.tsx:247,269`.
- **Arquivos:** `src/components/guild/GuildRoster.tsx:144,171,175,180,277,306`, `src/components/guild/CreateGuildModal.tsx:123,143,164,173,191,204,222`, `src/components/guild/GuildHeader.tsx:429`, `src/components/guild/GuildSwitcher.tsx:99`, `src/components/guild/GuildMascotCompanion.tsx:247,269`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 04 · UX01 · Eliminar violações da Política Anti-Microtexto em M2
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item UX01.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Substitua todas as ocorrências de text-[8px], text-[10px] e text-[11px] nos 5 componentes listados por no mínimo text-xs (12px), preservando legibilidade, contraste, truncamento seguro em mobile e alinhamento Dual-Paradigm sem alterar regras de negócio.

Critério de aceite:
Zero ocorrências de text-[8px], text-[9px], text-[10px] ou text-[11px] em src/components/guild/*. Rode npx tsc --noEmit e teste de regressão tipográfica.
Registre as evidências de UX01 no plano unificado. Não avance para o próximo ID.
```

### UX02 · TIER B / Média — Corrigir feedback de erro, sincronização de estado ao trocar guilda e a11y do Armário/Roster
- **Evidência:** `GuildRoster` e `GuildSwitcher` ignoram `{ success: false, error }` das actions silenciosamente; `GuildRewardsCustomizationModule` usa `alert()` nativo, não sincroniza `useState` quando `equipped*` muda ao trocar guilda, não marca `role="tablist"`/`role="tab"`, esconde o botão `HD` em mobile/teclado (`opacity-0 group-hover:opacity-100`) e renderiza modal fullscreen em `<div>` cru sem `Dialog`/`Escape`/`aria-label`; `GuildSwitcher` remove `focus:outline-none` sem `focus-visible:ring`.
- **Arquivos:** `src/components/guild/GuildRewardsCustomizationModule.tsx`, `src/components/guild/GuildRoster.tsx`, `src/components/guild/GuildSwitcher.tsx`, `src/app/(main)/guild/page.tsx:83-91`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 04 · UX02 · Feedback de erro, sincronização de estado e a11y do Armário/Roster/Switcher
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item UX02.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Exiba banners inline role="alert" para erros retornados pelas actions em GuildRoster, GuildSwitcher e GuildRewardsCustomizationModule (removendo alert() nativo). Garanta sincronização do Armário ao trocar de guilda (via key={activeGuild.id} ou derivação de props), migre o preview HD de banner para Dialog acessível com Escape/aria-label, torne o botão HD acessível em mobile/foco, adicione semântica tablist/tab nas abas e focus-visible:ring no GuildSwitcher + aria-label no menu de opções do GuildRoster.

Critério de aceite:
Zero alert() nativo, erros visíveis ao usuário, troca de guilda atualiza o Armário imediatamente e navegação por teclado/mobile funcional. Rode npx tsc --noEmit e validação de a11y.
Registre as evidências de UX02 no plano unificado. Não avance para o próximo ID.
```

### UX03 · TIER B / Média — Proteger `inviteCode` contra sobrescrita ao renomear guilda e corrigir a11y dos modais
- **Evidência:** Em `GuildSettingsModal.tsx:48-61`, `isCustomCode` inicia `false`, então editar o nome da guilda sobrescreve silenciosamente o `inviteCode` ativo e quebra links de convite já compartilhados; `maxLength={20}` diverge do servidor (`25`). Além disso, `CreateGuildModal` e `JoinGuildModal` não associam `htmlFor`/`id`, não têm `role="alert"` nos erros e não limpam estado ao fechar/reabrir.
- **Arquivos:** `src/components/guild/GuildSettingsModal.tsx:48-70,157`, `src/components/guild/CreateGuildModal.tsx`, `src/components/guild/JoinGuildModal.tsx`, `src/components/guild/AcceptInviteButton.tsx`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 04 · UX03 · Proteger inviteCode ao renomear guilda e corrigir a11y dos modais
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item UX03.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Em GuildSettingsModal, pare de sobrescrever inviteCode automaticamente ao alterar o nome da guilda (ofereça botão explícito para derivar do nome ou mantenha o código atual salvo) e alinhe maxLength com o schema de A1. Em CreateGuildModal, JoinGuildModal e AcceptInviteButton, associe htmlFor/id em todos os campos, adicione role="group"/aria-pressed no seletor de modo, role="alert" nos erros e limpe estado de erro ao reabrir os modais.

Critério de aceite:
Renomear a guilda preserva o link de convite ativo por padrão; todos os inputs dos modais M2 têm labels acessíveis e feedback role="alert". Rode npx tsc --noEmit e testes focados.
Registre as evidências de UX03 no plano unificado. Não avance para o próximo ID.
```

### M2 · TIER B / Média — Corrigir `<video src>` vs `<source>`, `prefers-reduced-motion`, clipboard e `select-none`
- **Evidência:** `GuildMascotCompanion.tsx:338-352` define `src={videoWebmSrc}` no `<video>`, fazendo o navegador ignorar os filhos `<source>` (WebM/MP4); além disso registra `window.addEventListener("mousemove")` mesmo em dispositivos touch ou com `prefers-reduced-motion: reduce`. Em `GuildHeader.tsx:117-122`, `navigator.clipboard.writeText()` não trata rejeições e o `setTimeout` não tem cleanup. `guild/page.tsx`, `invite/[code]/page.tsx` e `GuildEmptyState.tsx` aplicam `select-none` na página inteira, impedindo copiar código/nome manualmente.
- **Arquivos:** `src/components/guild/GuildMascotCompanion.tsx:171-203,331-360`, `src/components/guild/GuildHeader.tsx:117-122`, `src/app/(main)/guild/page.tsx:50`, `src/app/(main)/invite/[code]/page.tsx:35,88`, `src/components/guild/GuildEmptyState.tsx:24`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 04 · M2 · Corrigir vídeo/motion do mascote, clipboard seguro e select-none
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item M2.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Em GuildMascotCompanion, remova o conflito entre atributo src e filhos <source> no <video> garantindo fallback limpo para MP4 e PNG, e restrinja o listener global mousemove a ponteiros finos sem prefers-reduced-motion. Em GuildHeader, adicione try/catch em navigator.clipboard.writeText() e cleanup do setTimeout no unmount/reclique. Remova select-none amplo dos containers de página em guild/page.tsx, invite/[code]/page.tsx e GuildEmptyState.tsx.

Critério de aceite:
Fallback de mídia do mascote funciona sem ignorar <source>; sem listener mousemove em touch/reduced-motion; copiar convite trata falhas sem vazar timer; textos/códigos são selecionáveis. Rode npx tsc --noEmit.
Registre as evidências de M2 no plano unificado. Não avance para o próximo ID.
```

### B1 · TIER C / Baixa — Consolidar resolução de cosméticos/brasão 3D em `/invite/[code]` e limpar código morto
- **Evidência:** A resolução de cosméticos no `GUILD_REWARDS_CATALOG` e renderização de ícones é duplicada com regras divergentes em 5 arquivos (`invite/[code]/page.tsx` nem renderiza o brasão 3D `assetUrl`). Há props não usadas (`currentUserId` em `GuildHeader`, `guildLevel` em `GuildMascotCompanion`, `guildName` em `GuildRewardsCustomizationModule`) e 2 componentes potencialmente órfãos (`GuildCustomizerModal.tsx` sem suporte a mascotes e `GuildRewardsShowcase.tsx` sem `case "MASCOT"`).
- **Arquivos:** `src/lib/constants/guild-rewards.ts`, `src/app/(main)/invite/[code]/page.tsx:56-115`, `src/components/guild/GuildHeader.tsx:44-52`, `src/components/guild/GuildMascotCompanion.tsx:9-17`, `src/components/guild/GuildRewardsCustomizationModule.tsx:38-46`, `src/components/guild/GuildCustomizerModal.tsx`, `src/components/guild/GuildRewardsShowcase.tsx`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 04 · B1 · Consolidar resolução de cosméticos, brasão 3D em /invite e limpar código morto
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item B1.
Comece somente em leitura. Verifique referências reais de GuildCustomizerModal e GuildRewardsShowcase no repositório e aguarde meu "de acordo" antes de editar ou remover.

Extraia helper puro resolveGuildCosmetic() em src/lib/constants/guild-rewards.ts e reutilize-o nas páginas e componentes M2 (incluindo renderização do brasão 3D assetUrl em /invite/[code]). Remova props não utilizadas em GuildHeader, GuildMascotCompanion e GuildRewardsCustomizationModule e remova (ou atualize) GuildCustomizerModal e GuildRewardsShowcase conforme confirmado.

Critério de aceite:
Fonte única de verdade para lookup de cosméticos; /invite/[code] exibe brasão 3D quando equipado; zero código morto ou props órfãs em M2. Rode npx tsc --noEmit e npm run lint nos arquivos tocados.
Registre as evidências de B1 no plano unificado. Não avance para o próximo ID.
```

---

## Fase 05 — Homologação e encerramento

### H1 · Homologação — Regressão automatizada completa do módulo M2 em banco isolado
- **Evidência:** Após concluir `C1`–`B1`, é necessário validar a suíte completa M2 (regras, gamificação, radar, segurança multi-tenant, validação Zod e acessibilidade) garantindo 100% de aprovação sem mutar dados reais.
- **Arquivos:** `tests/guild-custom-rules.spec.ts`, `tests/guild-gamification.spec.ts`, `tests/guild-radar.spec.ts` (e novos specs adicionados em `C1`–`B1`)
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 05 · H1 · Regressão automatizada completa do M2
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item H1.
Comece somente em leitura. Confirme qual banco PostgreSQL isolado será usado para a execução e aguarde meu "de acordo" antes de rodar.

Execute npx prisma validate, npx tsc --noEmit, npm run lint e toda a suíte de testes Playwright do módulo M2 (os 3 specs originais + novos specs de regressão criados em C1–B1). Reporte exatamente quantos testes passaram, falharam ou tiveram pendências.

Critério de aceite:
Zero erros de tipo/lint e 100% dos testes do módulo M2 passando com limpeza completa de fixtures e zero impacto em dados reais.
Registre as evidências de H1 no plano unificado. Não avance para o próximo ID.
```

### H2 · Homologação — Revisão final multi-tenant, fronteiras M2 ↔ M3/M5/M6 e fechamento do Tracker
- **Evidência:** Fechamento formal do ciclo M2 confirmando que todos os IDs `C1`–`H1` possuem evidências, que o build de produção compila sem erros e que o Tracker em `MODULOS_E_AUDITORIA.md` reflete o status final.
- **Arquivos:** `docs/audits/MODULOS_E_AUDITORIA.md`, `docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 05 · H2 · Fechamento e atualização do Tracker M2
Leia docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md, o protocolo comum e o item H2.
Comece somente em leitura. Confira no Registro de Execução se todos os IDs C1–H1 possuem evidência e aguarde meu "de acordo".

Valide npm run build, confirme que os contratos consumidos por M3 (Randomizer), M5 (Dashboard/Radar), M6 (Histórico) e M9 (Builds Lottery) permanecem íntegros, atualize o inventário de arquivos M2 (caso novos helpers/specs tenham sido criados ou componentes removidos) e marque M2 como "Auditado e corrigido" em docs/audits/MODULOS_E_AUDITORIA.md.

Critério de aceite:
Build verde, fronteiras preservadas e Tracker/Registro de Execução 100% consistentes.
Registre as evidências de H2 no plano unificado. Fim do ciclo M2.
```

---

## Dependências entre as Correções

- **Segurança & Multi-Tenancy (`C1`–`C3`):** `C1` (auth no radar/seletor) deve anteceder `M1` (otimização de queries do radar); `C2` (`guildId` explícito em `equipGuildCosmeticsAction`) e `C3` (CSPRNG/rate-limit/cookies) formam a base segura antes de ajustar a UI e os testes.
- **Validação & Domínio (`A1`–`A4`):** `A1` (`src/lib/guild-validation.ts`) serve de contrato único para `A2` (governança), `A3` (concorrência), `UX03` (`maxLength`/validação nos modais) e `A5` (specs acoplados); `A2` e `A3` tocam os mesmos métodos em `guild-actions.ts` e devem ser executados em ordem (`A2` → `A3`) para evitar conflitos.
- **Engine, Fallbacks & Testes (`A4` → `A5` → `M1`):** `A4` corrige a lógica de XP/sinergia/estatísticas/fallbacks antes de `A5` consolidar a suíte M2; `M1` otimiza `getGuildStats()` e `getOtherGuildsRadar()` sobre os contratos já estabilizados por `C1` e `A4`.
- **UI, Acessibilidade & Polimento (`UX01` → `UX02` → `UX03` → `M2` → `B1`):** Seguir essa ordem reduz retrabalho nos mesmos componentes (`GuildHeader`, `GuildRoster`, `GuildRewardsCustomizationModule`, `GuildSettingsModal`) e permite que `B1` limpe código morto/duplicado com o comportamento final já fechado.
- **Fechamento (`H1` → `H2`):** Rodam somente após `C1`–`B1` concluídos.

---

## Registro de Execução

| ID | Data | Estado | Evidências e testes | Pendências |
| :---: | :---: | :---: | :--- | :--- |
| `C1` | 2026-12-23 | `Concluído` | Política Opção A (comunidade autenticada) + Opção 1 (remoção de `GuildMember.id`/`User.id` do DTO). Criado `src/lib/guild-radar-auth.ts`, protegidas `getOtherGuildsRadar()` e `getAllGuildsForSelector()` em `src/app/lib/guild-actions.ts` com `auth()` fail-closed e `select` mínimo, ajustada `key` em `src/components/dashboard/GuildRadarWidget.tsx` e criado `tests/guild-radar-auth.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (4 arquivos): ok (0 erros); `tests/guild-radar-auth.spec.ts`: 5/5 ok; `tests/guild-radar.spec.ts`: 5/5 ok; `tests/item-2-5-bola-idor-authorization.spec.ts`: 3/3 ok. | Nenhuma |
| `C2` | 2026-12-23 | `Concluído` | Decisões 1A (RBAC DB-first estrito em `runBackfillGuildXP`), 2A (`guildId?: string` explícito sem fallback em negação + validação `role === "LEADER"` via `guild_id_user_id` no Prisma) e 3A (normalização canônica para `reward.name` em banner/emblem/title/mascot). Criado `src/lib/guild-gamification-auth.ts`, atualizados `src/app/lib/guild-gamification-actions.ts` (removidos `isRandomizerPlayer`, `error.message` bruto e `revalidatePath("/(main)/guild")`), `src/app/(main)/guild/page.tsx` e `src/components/guild/GuildRewardsCustomizationModule.tsx`, e criado `tests/guild-gamification-auth.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (5 arquivos): ok (0 erros); `tests/guild-gamification-auth.spec.ts`: 11/11 ok; `tests/rbac-permissions.spec.ts`: 4/4 ok (15 passed). | Nenhuma |
| `C3` | 2026-12-23 | `Concluído` | Decisões 1A (CSPRNG `crypto.randomBytes(6)` em formato `PREFIX-12HEX`, ≤ 17 chars, mais `generateSlugSuffix` com `randomBytes(3)`), 2A (`validateGuildAvatarUrl` via `isValidScreenshotUrl`, rejeitando `javascript:`/`data:`/`vbscript:` e hosts não autorizados) e 3A (rate-limit `guildInviteRateLimiter`: `joinGuildByInviteCode` 10/15min por `userId` e `ip`; `getGuildByInviteCode` 30/5min por `ip` fail-closed + projeção pública reduzida às 9 chaves usadas em `/invite/[code]`, sem `id`/`slug`/`xpPoints`/`ownerName`/`ownerImage`). Criado `src/lib/guild-security.ts`, exportado `guildInviteRateLimiter` em `src/lib/rate-limiter.ts`, atualizado `src/app/lib/guild-actions.ts` (cookie `active_guild_id` centralizado com `httpOnly: true`, `sameSite: "lax"`, `secure` em produção e limpeza condicional em `leaveGuild()`) e criado `tests/guild-security-c3.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (4 arquivos): ok (0 erros); `tests/guild-security-c3.spec.ts`: 7/7 ok; `tests/item-1-5-lote-2-polish.spec.ts -g "Estrutural"`: 2/2 ok; `tests/item-1-5-lote-1-integrity.spec.ts -g "Estrutural"`: travas de `guild-actions.ts` (`leaveGuild`) passaram (falha pré-existente apenas na linha 58 sobre `src/app/lib/actions.ts`, que delegou `.toLowerCase()` para `@/lib/register-user`). | Nenhuma |
| `A1` | 2026-12-23 | `Concluído` | Decisões 1A (cotas `1..6` alinhadas entre servidor e UI), 2A (modais omitem `sideQuestNominations` em `ONLY_MAIN`; `updateGuildSettings` preserva `side_quest_nominations` no banco; `createGuild` usa default `3` quando omitido; valores inválidos rejeitados pelo Zod) e 3A (`inviteCode` `3..25` chars `[A-Z0-9-]` com erro explícito). Criado `src/lib/guild-validation.ts` (módulo puro Zod v4 compartilhado), atualizados `src/app/lib/guild-actions.ts` (`createGuild` e `updateGuildSettings`, preservando integralmente as travas de `C3`), `src/components/guild/CreateGuildModal.tsx` e `src/components/guild/GuildSettingsModal.tsx`, e criado `tests/guild-validation-a1.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (5 arquivos): ok (0 erros); `tests/guild-validation-a1.spec.ts`: 6/6 ok; `tests/guild-security-c3.spec.ts`: 7/7 ok; `tests/guild-custom-rules.spec.ts`: 4/4 ok (17 passed). | Nenhuma |
| `A2` | 2026-12-23 | `Concluído` | Decisões 1A (co-líder não rebaixa/expulsa outro líder nem fundador; auto-rebaixamento/auto-expulsão bloqueados; guarda `>= 1` membro ativo em `toggleMemberActiveStatus`/`kickMember` e reativação automática do fundador/próximo líder em `leaveGuild` se o único ativo sair), 2A (`transferGuildOwnership` exclusiva do fundador sob `FOR UPDATE` promovendo novo dono a `LEADER` e mantendo ex-fundador como co-líder, com modal no `GuildRoster`) e 3A (`deleteGuild` exclusiva do fundador sob `FOR UPDATE`, permitida apenas com 1 membro e fora de `getFounderGuildSlugs()`, com Zona de Perigo e confirmação por nome exato no `GuildSettingsModal`). Estendido `src/lib/guild-validation.ts` (`parseGuildRole`, `parseGuildActiveStatus`), criado `src/lib/guild-governance.ts`, atualizados `src/app/lib/guild-actions.ts` (`isOwner` por membro e `isProtectedFounderGuild` no DTO, preservando travas estruturais do Lote 1 e `item-2-5`), `src/components/guild/GuildHeader.tsx` (botão "Sair da Guilda" para co-líderes não-fundadores), `src/components/guild/GuildRoster.tsx` (badge Fundador, ações filtradas por `canManageMemberRoleOrKick`, banner `role="alert"` e modal "Transferir Posse"), `src/components/guild/GuildSettingsModal.tsx` e criado `tests/guild-governance-a2.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (7 arquivos): ok (0 erros); `tests/guild-governance-a2.spec.ts`: 9/9 ok; `tests/guild-validation-a1.spec.ts`: 6/6 ok; `tests/item-2-5-bola-idor-authorization.spec.ts`: 3/3 ok (18 passed); `tests/item-1-5-lote-1-integrity.spec.ts -g "1.5.5"`: 1/1 ok. | Nenhuma |
| `A3` | 2026-12-23 | `Concluído` | Decisões 1A (escopo restrito às 5 funções de `A3`), 2A (`"Membro não encontrado na guilda."` quando alvo já saiu em `kickMember`/`promoteMember`/`toggleMemberActiveStatus`) e 3A (`generateSlugSuffix()` CSPRNG e fallback `baseSlug \|\| "guild"` em `updateGuildSettings()`). Criado `src/lib/guild-concurrency.ts` (`isPrismaErrorCode`, `getPrismaUniqueTargets`, `isPrismaUniqueTargetMatch`, `buildGuildBaseSlug`, `formatInviteCodeConflictError`, `executeUpdateGuildSettingsWithRetry`), atualizado `src/lib/guild-security.ts` (`executeJoinGuildByInviteCode` tratando `P2002` como `alreadyMember: true` sem log de erro e `P2003` como guilda não encontrada), atualizados `toggleMemberActiveStatus`, `updateGuildSettings`, `promoteMember` e `kickMember` em `src/app/lib/guild-actions.ts` com `prisma.$transaction`, lock `FOR UPDATE` na linha da guilda e tratamento amigável de `P2025` (preservando `guild.owner_id === targetUserId` em `promoteMember` e `Math.random` removido de `updateGuildSettings`), e criado `tests/guild-concurrency-a3.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (4 arquivos): ok (0 erros); `tests/guild-concurrency-a3.spec.ts`: 7/7 ok; regressão combinada (`guild-security-c3`, `guild-validation-a1`, `guild-governance-a2`, `item-2-5-bola-idor-authorization`, `guild-concurrency-a3`): 32/32 ok; `tests/item-1-5-lote-1-integrity.spec.ts -g "1.5.5"`: 1/1 ok. | Nenhuma |
| `A4` | 2026-12-23 | `Concluído` | Decisões 1A (`totalPlatinums` adicionado em `getGuildStats()` mantendo alias `@deprecated` `totalHoursPlayed` para compatibilidade com M5), 2A (sincronização atômica de `guild.level` dentro da `prisma.$transaction` com lock `FOR UPDATE` em `toggleMemberActiveStatus()` via `computeGuildLevelAfterActiveToggle`) e 3A (`src/components/dashboard/GuildDashboardWidget.tsx` mantido fora do escopo por pertencer a M5). Endurecido `src/lib/guild-xp-engine.ts` (`getGuildScaleFactor`, `calculateGuildLevelFromXP`, `calculateGuildXPForNextLevel` e `getGuildLevelProgress` blindados contra `level < 1`, `NaN`, `±Infinity`, floats e `xpPoints` inválidos). Em `src/lib/guild-gamification-utils.ts`, `coopBonusXP` usa `Math.max` independente da ordem dos membros e adicionados `computeGuildLevelAfterActiveToggle` e `resolveUnlockedGuildCosmetic` (match exato sem `.includes()`, respeitando nível de desbloqueio). Atualizados `src/app/lib/guild-actions.ts`, `src/app/(main)/guild/page.tsx` e `src/components/guild/GuildHeader.tsx` (removidos `Math.max(2/3, level)`, fallbacks incondicionais e `.includes()`; `GuildHeader` agora exibe `stats.totalPlatinums`). Criado `tests/guild-gamification-a4.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (6 arquivos): ok (0 erros); `tests/guild-gamification-a4.spec.ts`: 5/5 ok; regressão combinada (`guild-concurrency-a3`, `guild-governance-a2`, `item-2-5-bola-idor-authorization`): 19/19 ok; `tests/game-progress-quest-type-isolation.spec.ts -g "Unitário"`: bloqueado pré-existente no import ESM de `next-auth/lib/env.js` (`Cannot find module '.../node_modules/next/server'`). O 8º teste destrutivo de `tests/guild-gamification.spec.ts` não foi executado (regra 05). | Nota M5: `src/components/dashboard/GuildDashboardWidget.tsx` ainda possui `Math.max(2/3, guild.level)` e `.includes()` nos fallbacks (fora do escopo M2). |
| `A5` | 2026-12-23 | `Concluído` | Decisões `1A + 2A + 3A` (manter os 7 specs dedicados de `C1`–`A4` intactos e enriquecer os 3 specs originais com fixtures 100% isoladas e integração com o código real; alinhar `ONLY_MAIN` em `guild-custom-rules.spec.ts` ao contrato `A1`; rodar no `DATABASE_URL` atual sem tocar em registros pré-existentes). Em `tests/guild-gamification.spec.ts`: removido `prisma.guild.findFirst()` + `update` sem rollback; asserções de `calculateGuildLevelFromXP()`/`getGuildScaleFactor()` alinhadas à curva sub-linear atual (`Base 720`, expoente `1.48`, potência `0.65`, piso `2`, teto `16`); adicionados testes de `computeGuildGamificationData()` (determinístico + escala ignorando inativos) e integração PostgreSQL isolada com `executeEquipGuildCosmetics()` (`C2`, RBAC `LEADER`, trava de nível e nomes canônicos). Em `tests/guild-custom-rules.spec.ts`: removidos e-mail fixo e `side_quest_nominations: 0`; fixtures únicas limpas por ID; integração com `parseCreateGuildInput`/`resolveCreateGuildQuestFields`/`parseUpdateGuildSettingsInput`/`buildGuildSettingsUpdateData` (`A1`), governança (`A2`) e `executeUpdateGuildSettingsWithRetry` + `FOR UPDATE` (`A3`). Em `tests/guild-radar.spec.ts`: `generateSecureInviteCode`, `poolBSide` para provar supressão de `SIDE_QUEST` em `ONLY_MAIN`, integração com `loadOtherGuildsRadar()`/`loadAllGuildsForSelector()` (`C1`), `executeGetGuildByInviteCode()`/`executeJoinGuildByInviteCode()` (rate-limit, idempotência e projeção pública) e cookie seguro `active_guild_id` (`C3`). `npx tsc --noEmit`: ok (0 erros); `npx eslint` (3 specs): ok (0 erros); suíte completa M2 (10 specs): **71/71 passaram** (`5.9s`, incluindo `guild-gamification.spec.ts` 9/9, `guild-custom-rules.spec.ts` 6/6 e `guild-radar.spec.ts` 6/6). Zero resíduos de fixtures A5 no banco (`a5Guilds: 0`, `customGuilds: 0`, `radarGuilds: 0`). | Nenhuma |
| `M1` | 2026-12-23 | `Concluído` | Decisões `1A + 2A + 3A` (Radar em 2 queries leves com `distinct: ["guild_id", "type"]`, `React.cache()` local em `/invite/[code]/page.tsx` e manutenção de `where: { winner_game_id: { not: null } }` nos potes do Radar). Adicionado `RadarPoolQueryRow` e `attachLatestPoolsToRadarGuilds()` em `src/lib/guild-radar-auth.ts`. Em `src/app/lib/guild-actions.ts`: deduplicado `ACTIVE_GUILD_INCLUDE` privado nas 3 queries de `getActiveGuild()` (com `ActiveGuildQueryPayload` derivado); `getUserGuilds()` migrado para `select` explícito + `prisma.guildMember.groupBy` por `["guild_id", "is_active"]`; `getGuildStats()` otimizado com `_count` filtrado de `pools` + `select` mínimo (`game_id`, `user_id`, `is_platinum`) sem `winner_game`/`game` e sem query quando `memberUserIds.length === 0`; `getOtherGuildsRadar()` separado em `guild.findMany` (sem `pools`) + `pool.findMany` com `distinct: ["guild_id", "type"]`. Em `src/app/(main)/invite/[code]/page.tsx`: `getCachedGuildByInviteCode` com `React.cache()` normalizando `code.trim().toUpperCase()` e `Promise.all([auth(), getCachedGuildByInviteCode(...)])`. Adicionado teste 7 em `tests/guild-radar.spec.ts` e criado `tests/guild-queries-m1.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (5 arquivos): ok (0 erros); `npx playwright test tests/guild-radar.spec.ts tests/guild-radar-auth.spec.ts tests/guild-queries-m1.spec.ts`: **16/16 passaram** (`2.1s`, incluindo `guild-queries-m1.spec.ts` 4/4, `guild-radar-auth.spec.ts` 5/5 e `guild-radar.spec.ts` 7/7). | Nenhuma |
| `UX01` | 2026-12-23 | `Concluído` | Decisões `1A + 2A + 3A` (Dual-Paradigm nas réguas `1..6` e nos cards de modo de `CreateGuildModal.tsx`; badges `Nv{level}` sobrepostos com `text-xs leading-none` em `GuildRoster.tsx`). Eliminadas todas as **17 ocorrências** de microtexto (`text-[8px]`/`text-[10px]`/`text-[11px]`) nos 5 componentes: `GuildRoster.tsx` (6 ocorrências, contraste `zinc-400`, `flex-wrap` e `truncate` nos metadados), `CreateGuildModal.tsx` (7 ocorrências, `grid-cols-1 sm:grid-cols-2`, `flex-wrap` nos cabeçalhos dos sliders e réguas `1`–`6` em mobile / `1 jogo`–`6 jogos` em `sm:`+), `GuildHeader.tsx` (1 ocorrência em `"Confirmação de Deserção"`), `GuildSwitcher.tsx` (1 ocorrência com `min-w-0 max-w-full` e `truncate` na contagem) e `GuildMascotCompanion.tsx` (2 ocorrências nos balões com `text-xs md:text-sm` e `break-words`). Criado `tests/guild-typography-ux01.spec.ts` (sem browser e sem mutação de banco). Varredura `Select-String` em `src/components/guild/*`: 0 ocorrências de `text-[Npx]`; `npx tsc --noEmit`: ok (0 erros); `npx eslint` (6 arquivos): ok (0 erros); `npx playwright test tests/guild-typography-ux01.spec.ts`: **3/3 passaram** (`1.5s`). | Nenhuma |
| `UX02` | 2026-12-23 | `Concluído` | Decisões `1A + 2A + 3A` (banner `role="alert"` flutuante ancorado sob o trigger do `GuildSwitcher`; sincronização por defesa em profundidade com `key={activeGuild.id}` em `guild/page.tsx` + overlay otimista escopado por `guildId` e valor-base do servidor sem `useEffect` em `GuildRewardsCustomizationModule`; botão `HD` visível em mobile `opacity-100` e `md:opacity-80` elevando para `100` em hover/foco). Alterados `src/app/(main)/guild/page.tsx` (`key={activeGuild.id}` em `GuildRewardsCustomizationModule` e `GuildRoster`), `src/components/guild/GuildRewardsCustomizationModule.tsx` (removido `alert()` nativo, adicionado banner inline `role="alert"` dispensável com `try/catch/finally`, semântica WAI-ARIA `tablist`/`tab`/`tabpanel` com navegação `ArrowRight`/`ArrowLeft`/`Home`/`End` e `tabIndex` roving, preview HD migrado para `Dialog`/`DialogContent`/`DialogTitle`/`DialogDescription` acessível com `Escape` e `aria-label`, botão `HD` com `px-3 py-1.5` e `aria-label`), `src/components/guild/GuildSwitcher.tsx` (tratamento de `!res.success` + `catch` com banner `role="alert"` flutuante dispensável e `focus-visible:ring-2` no trigger/`Entrar`/`Criar` + `aria-busy`), e `src/components/guild/GuildRoster.tsx` (reforço de `focus-visible:ring-2` no botão de dispensar erro, toggle ativo/espectador e trigger `aria-label={`Opções de ${m.name}`}`). Criado `tests/guild-ux-a11y-ux02.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (5 arquivos): ok (0 erros); `npx playwright test tests/guild-ux-a11y-ux02.spec.ts tests/guild-typography-ux01.spec.ts tests/guild-gamification-auth.spec.ts tests/guild-governance-a2.spec.ts`: **29/29 passaram** (`2.8s`, incluindo `guild-ux-a11y-ux02.spec.ts` 6/6); `python .agent/skills/frontend-design/scripts/accessibility_checker.py src/components/guild`: exit 1 com 13 avisos heurísticos (`CreateGuildModal.tsx` input sem label pertence a `UX03`; `onClick without keyboard handler` genérico em `<button>`/`DropdownMenuItem` de `GuildRoster`/`GuildSwitcher`; falso positivo `Missing lang attribute on <html>` pelo tipo `HTMLButtonElement` em `GuildRewardsCustomizationModule`). | Pendência `UX03`: labels em `CreateGuildModal.tsx`. |
| `UX03` | 2026-12-23 | `Concluído` | Decisões `1A + 2A + 3A` (`deriveInviteCodeFromGuildName` puro em `src/lib/guild-validation.ts`; remoção de `isCustomCode` e sobrescrita automática em `GuildSettingsModal.tsx` com botões explícitos `"Derivar do nome"` e `"Restaurar atual"` + aviso de invalidação de links anteriores; reset completo de campos/erro ao fechar/reabrir em `CreateGuildModal.tsx` e `JoinGuildModal.tsx`; alinhamento de `maxLength={GUILD_INVITE_CODE_MAX}` em `JoinGuildModal.tsx`). Alterados `src/lib/guild-validation.ts`, `src/components/guild/GuildSettingsModal.tsx` (`role="alert"` no erro principal e `px-3 py-1.5` nos botões de código), `src/components/guild/CreateGuildModal.tsx` (`htmlFor`/`id` nos 4 controles, `role="group"`/`aria-labelledby`/`aria-pressed` no seletor de modo, `focus-visible:ring-2`, `role="alert"` e `resetForm`/`handleClose`), `src/components/guild/JoinGuildModal.tsx` (`htmlFor`/`id`, `maxLength={GUILD_INVITE_CODE_MAX}`, `role="alert"` e `resetForm`/`handleClose`) e `src/components/guild/AcceptInviteButton.tsx` (`role="alert"`, `aria-busy={isLoading}` e `focus-visible:ring-2`). Criado `tests/guild-modals-a11y-ux03.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (6 arquivos): ok (0 erros); `npx playwright test tests/guild-modals-a11y-ux03.spec.ts tests/guild-validation-a1.spec.ts tests/guild-typography-ux01.spec.ts tests/guild-ux-a11y-ux02.spec.ts tests/item-4-4-accessibility-and-typography.spec.ts`: **22/22 passaram** (`2.7s`); `npx playwright test tests/item-1-5-lote-2-polish.spec.ts -g "Estrutural"`: **2/2 passaram** (`1.7s`); `python .agent/skills/frontend-design/scripts/accessibility_checker.py src/components/guild`: exit 1 com 11 avisos heurísticos genéricos (nenhum aviso de input sem label em `CreateGuildModal.tsx` ou `JoinGuildModal.tsx`, queda de 13 para 11 frente a `UX02`). | Nenhuma |
| `M2` | 2026-12-23 | `Concluído` | Decisões `1A + 2A + 3A`. Criado helper puro `src/lib/guild-client-ux.ts` (`resolveMascotMediaSources`, `shouldEnableMascotParallax`, `copyTextSafely`). Em `src/components/guild/GuildMascotCompanion.tsx`: removido atributo `src` conflitante do `<video>` mantendo `<source>` WebM → MP4 com `onError` no último `<source>` e no `<video>` para fallback limpo para PNG; `useSyncExternalStore` para `(pointer: fine)` e `(prefers-reduced-motion: reduce)` restringindo o listener `mousemove`, exibindo PNG estático e aplicando `motion-reduce:animate-none` sob `prefers-reduced-motion: reduce`; preservado `select-none` apenas no widget clicável do mascote (3A). Em `src/components/guild/GuildHeader.tsx`: `async handleCopyInvite()` usando `copyTextSafely` (sem `document.execCommand`), feedback inline `role="alert"` em caso de falha e cleanup de `copyTimeoutRef` no reclique e no unmount. Removido `select-none` dos containers de página em `src/app/(main)/guild/page.tsx`, `src/app/(main)/invite/[code]/page.tsx` e `src/components/guild/GuildEmptyState.tsx`. Criado `tests/guild-media-clipboard-m2.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (7 arquivos): ok (0 erros); `npx playwright test tests/guild-media-clipboard-m2.spec.ts tests/guild-typography-ux01.spec.ts tests/guild-ux-a11y-ux02.spec.ts`: **15/15 passaram** (`1.7s`, incluindo `guild-media-clipboard-m2.spec.ts` 6/6, `guild-typography-ux01.spec.ts` 3/3 e `guild-ux-a11y-ux02.spec.ts` 6/6). | Nenhuma |
| `B1` | 2026-12-23 | `Concluído` | Decisões `1A + 2A + 3A`. Extraído helper puro `resolveGuildCosmetic()` (+ `ResolveGuildCosmeticOptions`) em `src/lib/constants/guild-rewards.ts` (match exato case-insensitive por `name`, `id` ou `assetUrl`, trava opcional de `guildLevel` e `fallbackToUnlocked`). Delegados `resolveUnlockedGuildCosmetic()` (`src/lib/guild-gamification-utils.ts`) e `findGuildRewardByIdentifier()` (`src/lib/guild-gamification-auth.ts`). Migrados `src/app/(main)/invite/[code]/page.tsx` (agora com brasão 3D `emblemItem.assetUrl`, aura glow, `titleItem?.cssClass` e gate de nível), `src/app/(main)/guild/page.tsx`, `src/components/guild/GuildHeader.tsx`, `src/components/guild/GuildSwitcher.tsx` e `src/components/guild/GuildRewardsCustomizationModule.tsx`. Removidas props órfãs `currentUserId` (`GuildHeader`), `guildLevel` (`GuildMascotCompanion` + call sites em `guild/page.tsx`, `GuildRewardsCustomizationModule.tsx` e `src/components/dashboard/GuildDashboardWidget.tsx`) e `guildName` (`GuildRewardsCustomizationModule`). Removidos arquivos mortos `src/components/guild/GuildCustomizerModal.tsx` e `src/components/guild/GuildRewardsShowcase.tsx` (0 referências em `src/` e `tests/`). Atualizados `tests/guild-gamification-a4.spec.ts` e `tests/guild-typography-ux01.spec.ts` (`>= 10` componentes ativos) e criado `tests/guild-cosmetics-cleanup-b1.spec.ts`. `npx tsc --noEmit`: ok (0 erros); `npx eslint` (13 arquivos): ok (0 erros); Playwright M2 focado (8 specs): **50/50 passaram** (`guild-cosmetics-cleanup-b1.spec.ts` 6/6 e `guild-typography-ux01.spec.ts` 3/3 na reexecução após ajuste). Captura visual headless local impedida no sandbox (`next dev` não respondeu em > 60s); entregue tabela Antes × Depois no artifact `b1-invite-visual-comparison.md`. | Nenhuma (atualização de `MODULOS_E_AUDITORIA.md` permanece para `H2`). |
| `H1` | 2026-12-23 | `Concluído` | Regressão automatizada completa do módulo M2 executada contra o banco PostgreSQL isolado `gamers_agent_db` (`localhost:5435` via `.env.agent`, sem tocar em `localhost:5434/gamers_aposentados`) com `--config=playwright.backend.config.ts`. `npx prisma validate`: válido (exit 0). `npx tsc --noEmit`: ok (0 erros). `npm run lint`: ok (**0 erros**, 1 aviso pré-existente fora do M2 em `prisma/seed.ts:902:5` — diretiva `eslint-disable` não utilizada). Suíte Playwright M2 (**16 specs**): **102 passaram, 0 falharam, 0 pendentes/pulados** (`4.8s`) — 3 originais (`guild-custom-rules.spec.ts` 6/6, `guild-gamification.spec.ts` 9/9, `guild-radar.spec.ts` 7/7 = 22/22) + 13 de regressão `C1`–`B1` (`guild-radar-auth.spec.ts` 5/5, `guild-gamification-auth.spec.ts` 11/11, `guild-security-c3.spec.ts` 7/7, `guild-validation-a1.spec.ts` 6/6, `guild-governance-a2.spec.ts` 9/9, `guild-concurrency-a3.spec.ts` 7/7, `guild-gamification-a4.spec.ts` 5/5, `guild-queries-m1.spec.ts` 4/4, `guild-typography-ux01.spec.ts` 3/3, `guild-ux-a11y-ux02.spec.ts` 6/6, `guild-modals-a11y-ux03.spec.ts` 5/5, `guild-media-clipboard-m2.spec.ts` 6/6, `guild-cosmetics-cleanup-b1.spec.ts` 6/6 = 80/80). Snapshot Antes × Depois em `gamers_agent_db`: **delta = 0** em todas as 8 tabelas auditadas (`guilds`: 1→1, `guild_members`: 1→1, `users`: 5→5, `games`: 98→98, `pools`: 19→19, `pool_entries`: 136→136, `game_progress`: 38→38, `reviews`: 4→4). Limpeza completa de fixtures confirmada. | Nenhuma |
| `H2` | 2026-12-23 | `Concluído` | `npx prisma generate && npx next build --webpack`: **PASSOU** (exit 0; compilação completa em `17.3s`, TypeScript em `7.9s`, `26/26` páginas estáticas geradas e rotas `/`, `/guild`, `/invite/[code]`, `/randomizer`, `/board`, `/quests`, `/builds-lottery` compiladas com sucesso). *Nota de ambiente:* `npm run build` com Turbopack padrão no Windows/sandbox esbarrou no panic de junction point do Next.js 16.2.1 (`os error 80` em `.next/node_modules/@prisma/client-*`), validado integralmente via `--webpack` sem alterar código. Conferidos 100% dos 15 IDs anteriores (`C1`–`H1`) como `Concluído`. Fronteiras confirmadas íntegras com `M0` (`header.tsx`), `M3` (`randomizer`, `pool-actions`, `quest-actions`, `special-game-actions`), `M4` (`board`, `notice-board-actions`), `M5` (`page.tsx`, `GuildDashboardWidget`, `GuildOnboardingBanner`, `GuildRadarWidget`), `M6` (`quests`, `history-actions`, `review-actions`), `M7` (`gamification-actions`) e `M9` (`builds-lottery/page.tsx`). Atualizado `docs/audits/MODULOS_E_AUDITORIA.md` (status de M2 para `Auditado e corrigido`, `guild-gamification-sync.ts`, 7 helpers puros, 10 componentes ativos, 16 specs e nota de fronteira M2 ↔ M5). Bloco de prompt de `H2` restaurado neste documento. | Nenhuma (fim do ciclo M2; nota de fronteira M2 ↔ M5 em `GuildDashboardWidget.tsx` registrada em `MODULOS_E_AUDITORIA.md` para auditoria M5). |

**Documentos de referência:**
- [`docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md)
- [`docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.pdf`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.pdf)
- [`docs/audits/MODULOS_E_AUDITORIA.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/MODULOS_E_AUDITORIA.md)
- [`GEMINI.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/GEMINI.md)
