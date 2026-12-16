# 🛡️ Auditoria Modular M9 (Builds Lottery) — Prompt de Execução, Pré-Diagnóstico & Plano de Correção

> **Projeto:** Gamers Aposentados  
> **Módulo:** `M9 — Builds Lottery (Roleta Anti-Meta, Grimório, Contratos & Sync de Patch por IA)`  
> **Data:** 16 de Dezembro de 2026  
> **Auditores de Referência:** `@debugger`, `@security-auditor`, `@frontend-specialist` & `@backend-specialist`  
> **Governança:** Alinhado ao protocolo modular de [`docs/audits/MODULOS_E_AUDITORIA.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/MODULOS_E_AUDITORIA.md)  
> **Objetivo deste Documento:** Fornecer **(1)** o **Prompt Completo (Copy-Paste)** para conduzir a auditoria e refatoração do menu **Builds Lottery** em um novo chat com consumo mínimo de tokens, **(2)** o **Pré-Diagnóstico de Bugs Reais** já identificados no código e nos catálogos (incluindo o bug de classes/ascendancies do *Path of Exile 1* no lugar do *Path of Exile 2*), **(3)** a **Arquitetura Econômica do Botão "Verificar Estado Atual do Jogo" via IA** filtrada pelo jogo selecionado, e **(4)** a **Ordem Exata de Correção**.

---

## 📑 Índice Rápido

1. [Prompt Pronto para o Próximo Chat (Copy-Paste)](#1-prompt-pronto-para-o-próximo-chat-copy-paste)
2. [Fronteira Estrita de Arquivos do Módulo M9 (Economia de Contexto)](#2-fronteira-estrita-de-arquivos-do-módulo-m9-economia-de-contexto)
3. [Pré-Diagnóstico Técnico: Bugs Confirmados (Dados, Lógica & Frontend)](#3-pré-diagnóstico-técnico-bugs-confirmados-dados-lógica--frontend)
4. [Arquitetura da Nova Feature: Botão "Verificar Estado Atual do Jogo" (IA Econômica por Jogo)](#4-arquitetura-da-nova-feature-botão-verificar-estado-atual-do-jogo-ia-econômica-por-jogo)
5. [Sugestões Extras de UX, Produto e Mecânicas ARPG](#5-sugestões-extras-de-ux-produto-e-mecânicas-arpg)
6. [Ordem de Correção e Execução Passo a Passo (Roadmap P0 → P3)](#6-ordem-de-correção-e-execução-passo-a-passo-roadmap-p0--p3)

---

## 1. Prompt Pronto para o Próximo Chat (Copy-Paste)

> 💡 **Como usar:** Abra uma nova conversa limpa e cole integralmente o bloco abaixo. Ele já delimita os arquivos exatos para não estourar contexto, impõe as regras do `GEMINI.md`, lista os bugs críticos confirmados, especifica o botão de verificação de patch por IA com filtro do jogo selecionado e exige execução na ordem correta.

````markdown
# Tarefa: Auditoria Profunda & Refatoração Guiada — Módulo M9 (Builds Lottery)

Atue em conjunto como `@debugger`, `@backend-specialist`, `@frontend-specialist` e `@security-auditor`.
Precisamos auditar completamente e corrigir em etapas controladas o módulo **Builds Lottery** (`/builds-lottery`) do **Gamers Aposentados**, seguindo o guia base em `@docs/audits/2026-12-16/audit-M9-builds-lottery-prompt-e-plano.md` e o protocolo de `@docs/audits/MODULOS_E_AUDITORIA.md`.

---

## 1. Regras Estritas de Contexto e Governança (Economia de Tokens)
1. **Escopo Fechado (M9):** Leia APENAS `@docs/audits/2026-12-16/audit-M9-builds-lottery-prompt-e-plano.md`, `@GEMINI.md`, os modelos `SavedBuild` / `BuildChallenge` / `User` em `@prisma/schema.prisma`, `@src/lib/gemini.ts`, `@src/services/notice-board-service.ts` (como referência de Search Grounding e circuit-breaker de IA) e os arquivos do módulo `builds-lottery` (`src/types/builds-lottery.ts`, `src/data/builds-lottery/**`, `src/lib/builds-lottery/**`, `src/app/lib/builds-lottery-actions.ts`, `src/app/(main)/builds-lottery/page.tsx`, `src/components/builds-lottery/**`, `src/scripts/verify-builds-lottery.ts`). NÃO faça varredura global do repositório.
2. **Itens Intocáveis / `[BY DESIGN]`:**
   - **NÃO** altere `xp-engine.ts` nem `guild-xp-engine.ts` (Builds Lottery não concede nem altera XP).
   - Respeite a exceção oficial de marca Cyberpunk Neon (`#bd0df2`) e os tokens multi-tema (`--theme-primary`, `--theme-secondary`, `--theme-glow`, `.glass-card`) de `globals.css`.
   - Respeite a Diretriz Responsiva Dual-Paradigm e a Política Anti-Microtexto de `GEMINI.md` (proibido `< text-xs` / `12px`; títulos `>= text-sm sm:text-base font-bold`; alvos táteis `min-h-[44px]`).
   - NÃO invoque `browser` subagent sem pedido explícito; valide via `npx tsx`, `npx tsc --noEmit`, `npm run lint` e build.

---

## 2. Problemas Críticos Obrigatórios a Auditar e Resolver

### A. Fidelidade Real dos Catálogos dos 5 ARPGs (Zero Contaminação de Jogos Anteriores)
- **Bug Confirmado #1 (Path of Exile 2 contaminado com PoE 1):** `src/data/builds-lottery/catalogs/poe-2.v1_0.ts` misturou classes ainda não disponíveis e Ascendancies do **Path of Exile 1** (`Juggernaut`, `Berserker`, `Chieftain`, `Inquisitor`, `Hierophant`, `Guardian`, `Gladiator`, `Slayer`, `Champion`, `Trickster`, `Saboteur`, `Warden`) e nomes fictícios (`Embermage`, `Disciple of Thunder`, `Skinchanger`, `Grovekeeper`, `Beastmaster`), além de gems inventadas. Isso foi agravado pelo hardcode rígido em `validators.ts` (`classes.length !== 12`, `ascendancies.length !== 36`, `weaponCategories.length !== 14`).
- **Auditoria Completa nos 5 Jogos:** Verifique via pesquisa factual atualizada (Dezembro de 2026) todos os 5 catálogos:
  1. **Path of Exile 2:** Apenas classes, Ascendancies, categorias de armas/magias e Active Skill Gems **realmente existentes e jogáveis no PoE 2** (ex: 10 classes / 26 ascendancies vigentes como *Stormweaver, Chronomancer, Disciple of Varashta, Amazon, Ritualist, Spirit Walker, Shaman, Oracle, Assassin, Infiltrator, Knight, Master-at-Arms*, etc.).
  2. **Titan Quest 2:** Remover maestrias e skills herdadas por engano do *Titan Quest 1 (2006)* (`Nature`, `Defense`, `Ternion Attack`, `Summon Liche King`, `Briar Ward`, etc.) e usar estritamente as maestrias reais do **Titan Quest 2** (`Earth`, `Rogue`, `Storm`, `Warfare`, `Forge`, `Spirit`), exibindo opcionalmente o nome oficial da classe híbrida formada pelas duas maestrias.
  3. **Diablo IV:** Revisar as 8 classes (*Barbarian, Druid, Necromancer, Rogue, Sorcerer, Spiritborn, Paladin, Warlock* — expansão *Lord of Hatred*) substituindo qualquer skill placeholder por skills ativas reais equipáveis na barra.
  4. **Last Epoch:** Revisar as 5 classes, 15 masteries e skills base vs. exclusivas de Mastery (excluindo sub-skills/procs).
  5. **No Rest for the Wicked:** Verificar o estado exato da transição do Open Beta de 17/12/2026 (24 classes dinâmicas baseadas em arma + Cerim Cores, que substituiu o sistema antigo de atributos) e garantir suporte limpo à troca de `systemModel` sem quebrar snapshots antigos.
- **Refatorar `validators.ts`:** Substituir contagens fixas engessadas (`!== 12`, `!== 36`) por invariantes estruturais flexíveis (limites mínimos coerentes, integridade referencial 100%, zero órfãos, cada classe/maestria com `>= 1` ascendente/skill ofensiva válida).

### B. Nova Feature: Botão "Verificar Estado Atual do Jogo" com Filtro por Jogo e Economia de IA
Implemente um fluxo sob demanda para manter os catálogos vivos conforme novos patches saem, **gastando o mínimo possível de tokens/chamadas de IA**:
1. **Escopo Estrito no Jogo Selecionado:** O botão na UI deve verificar e atualizar **APENAS o `activeGameId` atualmente selecionado** no cabeçalho (nunca os 5 jogos de uma vez).
2. **Arquitetura Econômica & Cache Compartilhado no Banco:**
   - Criar persistência no Prisma (ex: `LotteryGameCatalogCache` / `LotteryCatalogSync`) indexada por `game_id`, salvando `patch_version`, `season_label`, `catalog_payload` (JSON validado pelo Zod), `changelog_summary`, `last_verified_at` e `verified_by_id`.
   - **Cooldown Global por Jogo (ex: 24h ou 7 dias):** Se qualquer membro já verificou aquele jogo dentro da janela de frescor, exibir *"Verificado recentemente em [data] • Patch [X]"* e reutilizar o catálogo do banco com **zero chamadas à API Gemini** (permitindo force-refresh apenas para `GUILD_MASTER` / líder após cooldown curto).
   - **Segurança & Anti-Race Condition:** Exigir usuário autenticado (`auth()`), aplicar lock/cooldown atômico para impedir cliques duplos paralelos pagarem duas vezes à IA, usar `getGeminiClient()` (`gemini-2.5-flash` com `tools: [{ googleSearch: {} }]` + schema JSON estruturado) e validar o retorno com `GameLotteryCatalogSchema.safeParse()` antes de gravar — se a IA alucinar ou deixar referência órfã, abortar gravação e manter o catálogo anterior intacto.
   - **Imutabilidade Preservada:** Builds já salvas em `SavedBuild` e `BuildChallenge` continuam lendo exclusivamente seu `roll_snapshot` histórico.

### C. Correção dos Bugs de Lógica da Engine, Smart Locks e Frontend
Audite e corrija todos os problemas mapeados em `@docs/audits/2026-12-16/audit-M9-builds-lottery-prompt-e-plano.md` ( mais quaisquer outros encontrados na sua leitura):
1. **Engine (`engine.ts`):**
   - Eliminar o viés de truncamento de `maxCap = 5000` em `enumerateValidCombinations` (amostragem uniforme em grafo/DAG ou embaralhamento imparcial por nível sem cortar as últimas classes).
   - Corrigir `rerollSingleSlot` para **preservar todos os demais slots intactos**, re-sorteando um slot descendente **apenas** quando ele se tornar mecanicamente incompatível com o novo valor sorteado, e **não** sobrescrever o `characterName` atual a cada re-roll individual.
2. **Smart Locks & Filtros (`smart-locks.ts`, `LotteryFiltersPanel.tsx`):**
   - Só auto-travar o slot pai (`reason: "auto-parent"`) quando o vínculo ascendente for **determinístico/único** (`parentIds.length === 1`). Em vínculos N:M (ex: arma compatível com múltiplos arquétipos ou skills compartilhadas), manter o pai destravado mas restrito aos pais compatíveis.
   - Impedir ou alertar claramente quando o usuário tentar excluir nos filtros um nó atualmente travado com cadeado na mesa (sincronizando lock <-> exclusão).
   - Validar/sinalizar quando os slots visíveis na mesa deixarem de atender a um filtro recém-ativado.
3. **Frontend & UX (`src/components/builds-lottery/*`):**
   - Filtrar o pool da micro-animação de giro (`spinTimerRef`) para ciclar apenas opções elegíveis/compatíveis com os slots travados e filtros ativos + adicionar cleanup do intervalo no unmount.
   - Permitir gerar/copiar link compartilhável da build atual direto da mesa (via query/seed compacta na URL ou geração sob demanda) sem esconder a opção quando `shareCode` for `null`, e corrigir estado stale de `selectedMemberId` / formulários nos modais.
   - Em `handleRestoreFromHistory` e `?share=CODE`, limpar filtros conflitantes e renderizar `snapshot.slots` com segurança mesmo se o `systemModel` histórico diferir do catálogo ativo atual.
   - Ao aceitar um contrato em `MemberChallengesTab`, sincronizar imediatamente a lista/contador da aba `Grimório`; adicionar confirmação antes de excluir build do Grimório; tornar o Histórico da Sessão recolhível no mobile; eliminar microtextos `< 12px` (`text-[11px]`).

---

## 3. Fluxo de Trabalho Esperado Nesta Conversa
1. **Etapa 1 (Confirmação de Auditoria):** Leia os arquivos do escopo M9, confirme todos os achados (adicionando qualquer bug extra que encontrar) e apresente o checklist curto da **Fase P0 → P3**.
2. **Etapa 2 (Execução Ordenada com Verificação por Lote):** Siga exatamente a ordem de correção do documento de auditoria (`P0: Schema/Validators + Engine/SmartLocks` → `P1: Catálogos Reais dos 5 Jogos` → `P2: Feature de Verificação de Estado do Jogo por IA com Cache` → `P3: Correções de Frontend/UX + Testes Automatizados`).
3. Ao final de cada fase, rode `npx tsx src/scripts/verify-builds-lottery.ts` e `npx tsc --noEmit` antes de avançar.
````

---

## 2. Fronteira Estrita de Arquivos do Módulo M9 (Economia de Contexto)

Seguindo o padrão de [`MODULOS_E_AUDITORIA.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/MODULOS_E_AUDITORIA.md), o novo chat precisa ler **somente** os arquivos abaixo:

* **Tipos & Validação:**
  * [`src/types/builds-lottery.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/types/builds-lottery.ts)
  * [`src/lib/builds-lottery/validators.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/builds-lottery/validators.ts)
* **Catálogos & Dados Estáticos:**
  * [`src/data/builds-lottery/registry.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/data/builds-lottery/registry.ts)
  * [`src/data/builds-lottery/shared-chaos-modifiers.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/data/builds-lottery/shared-chaos-modifiers.ts)
  * [`src/data/builds-lottery/catalogs/poe-2.v1_0.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/data/builds-lottery/catalogs/poe-2.v1_0.ts)
  * [`src/data/builds-lottery/catalogs/titan-quest-2.v1_0.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/data/builds-lottery/catalogs/titan-quest-2.v1_0.ts)
  * [`src/data/builds-lottery/catalogs/diablo-4.s16.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/data/builds-lottery/catalogs/diablo-4.s16.ts)
  * [`src/data/builds-lottery/catalogs/last-epoch.s5.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/data/builds-lottery/catalogs/last-epoch.s5.ts)
  * [`src/data/builds-lottery/catalogs/nrftw.dez2026-attributes.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/data/builds-lottery/catalogs/nrftw.dez2026-attributes.ts)
* **Engine Pura & Utilitários:**
  * [`src/lib/builds-lottery/engine.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/builds-lottery/engine.ts)
  * [`src/lib/builds-lottery/smart-locks.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/builds-lottery/smart-locks.ts)
  * [`src/lib/builds-lottery/name-generator.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/builds-lottery/name-generator.ts)
  * [`src/lib/builds-lottery/session-history.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/builds-lottery/session-history.ts)
  * [`src/lib/builds-lottery/share-card.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/builds-lottery/share-card.ts)
* **Backend, Banco & IA (Integrações):**
  * [`prisma/schema.prisma`](file:///c:/Users/mathe/Desktop/gamers-aposentados/prisma/schema.prisma) *(apenas `User`, `Guild`, `SavedBuild`, `BuildChallenge` e o novo model de cache de catálogo)*
  * [`src/app/lib/builds-lottery-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/builds-lottery-actions.ts)
  * [`src/lib/gemini.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/gemini.ts) e [`src/services/notice-board-service.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/notice-board-service.ts) *(referência de padrão Gemini Search Grounding)*
* **Rota, Navegação & Componentes UI:**
  * [`src/app/(main)/builds-lottery/page.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/(main)/builds-lottery/page.tsx)
  * `src/components/builds-lottery/*` (12 componentes)
  * [`src/components/layout/sidebar.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/layout/sidebar.tsx) *(ajuste pontual de microtexto)*
* **Verificação Automatizada:**
  * [`src/scripts/verify-builds-lottery.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/scripts/verify-builds-lottery.ts)

---

## 3. Pré-Diagnóstico Técnico: Bugs Confirmados (Dados, Lógica & Frontend)

### Sumário de Severidade Encontrada

| Eixo Auditado | 🔴 Crítico | 🟠 Alto | 🟡 Médio | 🟢 Baixo |
| :--- | :---: | :---: | :---: | :---: |
| **1. Fidelidade Factual dos Catálogos (5 ARPGs)** | 2 | 2 | 1 | 0 |
| **2. Engine de Sorteio, Smart Locks & Validação Zod** | 2 | 3 | 1 | 0 |
| **3. Frontend, Estado React, UX Mobile & Modais** | 1 | 4 | 2 | 1 |

---

### 3.1 Bugs de Catálogo & Validador Rígido (Jogos Errados / Dados Alucinados)

#### 🔴 `BUG-CAT-01` — Path of Exile 2 contaminado com Classes, Ascendancies e Gems do Path of Exile 1 + Nomes Fictícios
* **Arquivos:** [`poe-2.v1_0.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/data/builds-lottery/catalogs/poe-2.v1_0.ts#L51-L189), [`validators.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/builds-lottery/validators.ts#L236-L266)
* **Evidência no Código:**
  1. **Ascendancies de PoE 1 injetadas como PoE 2:**
     * `Marauder` → `Juggernaut`, `Berserker`, `Chieftain` *(PoE 1)*
     * `Templar` → `Inquisitor`, `Hierophant`, `Guardian` *(PoE 1)*
     * `Duelist` → `Gladiator`, `Slayer`, `Champion` *(PoE 1 — no PoE 2 as subclasses reais introduzidas para Duelist são distintas, como Knight / Master-at-Arms)*
     * `Shadow` → `Trickster`, `Saboteur` *(PoE 1 — no PoE 2 usa Assassin / Infiltrator)*
     * `Ranger` → `Warden` *(PoE 1 Settlers of Kalguur)*
  2. **Ascendancies inventadas (alucinação):** `Embermage` na Sorceress *(no PoE 2 é `Disciple of Varashta`)*, `Disciple of Thunder` no Monk, `Beastmaster` na Huntress *(no PoE 2 é `Spirit Walker`)*, `Skinchanger` e `Grovekeeper` no Druid *(no PoE 2 são `Shaman` e `Oracle`)*.
  3. **Skill Gems inventadas ou de PoE 1:** `Brutal Cleave`, `Rending Cyclone`, `Phantom Slash`, `Sanctified Sweep`, `Absolution Strike`, `Ethereal Blades`, `Rending Talons`, `Werebear Maul`, `Arcane Shock Trap`.
  4. **Causa-Raiz Arquitetural (`validators.ts:240-256`):** O validador Zod forçou artificialmente `classes.length !== 12`, `ascendancies.length !== 36` e `weaponCategories.length !== 14`. Como o *Path of Exile 2* real em 2026 possui **10 classes jogáveis e ~26 Ascendancies lançadas** (nem todas as classes possuem 3 ascendancies liberadas simultaneamente), essa trava obrigou o preenchimento com dados falsos/PoE 1 e **bloquearia qualquer atualização real via IA**.

#### 🔴 `BUG-CAT-02` — Titan Quest 2 contaminado com Maestrias e Skills do Titan Quest 1 (2006)
* **Arquivo:** [`titan-quest-2.v1_0.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/data/builds-lottery/catalogs/titan-quest-2.v1_0.ts#L4-L93)
* **Evidência no Código:**
  * *Titan Quest 2* possui **6 Maestrias reais** em 2026: `Earth`, `Rogue`, `Storm`, `Warfare`, `Forge` e `Spirit`.
  * O catálogo atual incluiu **`Nature`** e **`Defense`** (maestrias do *Titan Quest 1* original!) e skills icônicas de 2006 (`Ternion Attack`, `Summon Liche King`, `Call of the Wild`, `Briar Ward`, `Plague`, `Batter`, `Stone Form`, `Volcanic Orb`).

#### 🟠 `BUG-CAT-03` — No Rest for the Wicked em Transição Real para 24 Classes Baseadas em Arma (17/12/2026)
* **Arquivo:** [`nrftw.dez2026-attributes.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/data/builds-lottery/catalogs/nrftw.dez2026-attributes.ts)
* **Evidência:** A Moon Studios removeu o sistema antigo de pontos de atributo na atualização do Open Beta (17/12/2026 – 04/01/2027), introduzindo **24 Classes dinâmicas determinadas pela arma equipada** (ex: *Dragoon*, *Assassin*), **Class Traits**, **Cerim Cores** e **6 Facções** (*Severed Hand*, *Sacrament Guard*, *Unspoken*, etc.). O botão de sincronização por IA será essencial justamente para virar essa chave sem esforço manual.

#### 🟠 `BUG-CAT-04` — Skills Placeholder em Diablo IV (*Lord of Hatred*)
* **Arquivo:** [`diablo-4.s16.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/data/builds-lottery/catalogs/diablo-4.s16.ts#L168-L182)
* **Evidência:** As 8 classes estão corretas (*Barbarian, Druid, Necromancer, Rogue, Sorcerer, Spiritborn, Paladin, Warlock*), mas parte das skills de `Paladin` e `Warlock` (`Heavenly Nova`, `Aegis Sanctuary`, `Hellfire Barrage`, `Entropy Nova`, `Demonic Ward`) foram preenchidas com nomes genéricos que precisam ser conferidos e alinhados às skills oficiais da barra de ação de *Lord of Hatred*.

---

### 3.2 Bugs de Lógica na Engine, Smart Locks & Filtros

#### 🔴 `BUG-ENG-01` — Re-roll Individual (`rerollSingleSlot`) Altera Slots Independentes/Descendentes Sem Necessidade e Apaga Nome do Personagem
* **Arquivo:** [`engine.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/builds-lottery/engine.ts#L240-L308)
* **Evidência no Código:**
  1. Nas linhas `260–272`, `tempLocks` só preserva os slots que vêm **antes** do `targetSlotKey` (`if (!targetSeen || locks[slotDef.slotKey]?.locked)`).
  2. **Impacto real no PoE 2:** Se o jogador gostou de `Quarterstaves + Ice Strike` (destravados) e clica no botão de re-roll individual apenas do card **`Classe`** (slot 0), a engine **descarta e re-sorteia também a Arma e a Skill Gem**, frustrando completamente a expectativa do botão de re-roll individual! O mesmo ocorre no *No Rest for the Wicked* (`runeElement` e `armorWeight` mudam ao re-sortear `archetype`).
  3. **Impacto no Nome (`engine.ts:295`):** Todo re-roll de slot individual chama `generateThematicCharacterName`, sobrescrevendo o nome atual do personagem (mesmo se o usuário já havia clicado em *"Outro Nome"* até achar um favorito).
* **Correção Esperada:** Manter **todos** os demais slots fixos nos valores atuais por padrão; soltar um slot descendente destravado **somente** se o valor atual dele for incompatível com o novo nó sorteado no slot alvo. Preservar `characterName` em re-rolls parciais.

#### 🔴 `BUG-ENG-02` — Truncamento Viciado em `enumerateValidCombinations` (`maxCap = 5000`)
* **Arquivo:** [`engine.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/builds-lottery/engine.ts#L96-L129)
* **Evidência no Código:** O backtracking percorre `nodesBySlot` sempre na ordem estática `[0..N]` e aborta ao atingir `results.length >= 5000`. Quando os catálogos reais (ou enriquecidos por IA) ultrapassarem 5.000 combinações possíveis (ex: PoE 2 com dezenas de gems reais: `10 × 2.6 × 14 × 20 = 7.280`), as últimas classes do catálogo **jamais serão alcançadas pela busca**, ficando com probabilidade `0%` de sorteio!
* **Correção Esperada:** Resolver a viabilidade por poda de arco Bottom-Up (DAG DP — `O(V + E)` sem explosão combinatória) e amostrar uniformemente nível a nível ponderado ou embaralhando candidatos por slot com `rng`.

#### 🟠 `BUG-LCK-01` — Smart Lock Ascendente Trava Pai Indevidamente em Relações N:M
* **Arquivo:** [`smart-locks.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/builds-lottery/smart-locks.ts#L79-L89)
* **Evidência no Código:** `if (slotDef.dependsOnSlots.length === 1)` trava o slot pai atual sempre que o slot filho depende de 1 coluna pai, ignorando `currentNode.parentIds.length`.
* **Impacto:** Em *No Rest for the Wicked*, `1H Swords & Shields` é compatível com **4 arquétipos** (`Pure STR`, `Pure DEX`, `STR+DEX`, `STR+FAI`). Se o jogador travar `1H Swords & Shields` para descobrir qual arquétipo jogar com ela, o sistema trava `Pure STR` automaticamente e impede o sorteio dos outros 3 arquétipos válidos!
* **Correção Esperada:** Só aplicar `auto-parent` lock quando `currentNode.parentIds?.length === 1` (vínculo 1:1 estrito, como `Ascendancy → Classe`). Quando `parentIds.length > 1`, manter o pai destravado — o solver da engine já restringirá o pai automaticamente aos `parentIds` compatíveis com o filho travado!

#### 🟠 `BUG-LCK-02` — Conflito Entre Slot Travado na Mesa e Exclusão no Painel de Filtros
* **Arquivos:** [`engine.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/builds-lottery/engine.ts#L33-L47), [`LotteryFiltersPanel.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/builds-lottery/LotteryFiltersPanel.tsx#L156-L176)
* **Evidência:** O usuário pode travar `Barbarian` com cadeado na mesa e, em seguida, clicar no chip `Barbarian` em *"Filtros & Exclusões"*. A engine rejeita todas as combinações e `diagnoseUnviablePool` exibe uma mensagem genérica sem informar que **um item travado na mesa foi marcado como excluído nos filtros**.
* **Correção Esperada:** No `LotteryFiltersPanel`, desabilitar (ou destravar automaticamente com aviso claro) a exclusão de um nó que esteja atualmente travado com cadeado, e enriquecer `diagnoseUnviablePool` para apontar o conflito exato (`lock` vs `exclusion`).

---

### 3.3 Bugs de Frontend, Estado, Animação & UX

#### 🔴 `BUG-UI-01` — Animação de Giro da Roleta Ignora Travas de Pai e Filtros Ativos
* **Arquivo:** [`BuildsLotteryClient.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/builds-lottery/BuildsLotteryClient.tsx#L222-L234)
* **Evidência no Código:** Durante os ~550ms de giro, `const pool = activeCatalog.nodesBySlot[slotDef.slotKey]` sorteia nomes brutos de todo o catálogo. Se `Witch` estiver travada no PoE 2, o card de `Ascendancy` pisca `Titan`, `Deadeye` e `Warbringer` (de outras classes!), além de itens que o usuário excluiu nos filtros, antes de pousar no resultado final. Além disso, `spinTimerRef` não possui cleanup no unmount do componente.

#### 🟠 `BUG-UI-02` — Impossível Gerar Link Compartilhável Direto da Mesa Principal
* **Arquivos:** [`BuildsLotteryClient.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/builds-lottery/BuildsLotteryClient.tsx#L416-L423), [`ShareBuildCardModal.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/builds-lottery/ShareBuildCardModal.tsx#L211-L229)
* **Evidência:** O botão *"Desafiar / Card"* na barra principal abre `ShareBuildCardModal` passando `shareCode: null`. Como o botão *"Copiar Link Direto"* só renderiza quando `shareCode` existe, o usuário na mesa principal não consegue copiar um link da build que acabou de sortear!
* **Correção Esperada:** Codificar a semente atual em parâmetros compactos de URL (`?game=poe-2&seed=...` lidos na hidratação sem custo de banco!) **e** manter `?share=CODE` para registros persistidos no Grimório/Contratos.

#### 🟠 `BUG-UI-03` — Quebra de Renderização de Snapshots Antigos Quando `systemModel` Mudar + Restauração Com Filtros Sujos
* **Arquivos:** [`LotteryConduitBoard.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/builds-lottery/LotteryConduitBoard.tsx#L53-L72), [`BuildsLotteryClient.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/builds-lottery/BuildsLotteryClient.tsx#L287-L293)
* **Evidência:**
  1. `LotteryConduitBoard` faz `catalog.slots.map(...)` buscando `slotsByKey[slotDef.slotKey]`. Quando *No Rest for the Wicked* mudar de `attribute-based` (`archetype`, `weaponCategory`, `runeElement`, `armorWeight`) para `class-based` (novos `slotKey`s) e alguém abrir um `?share=CODE` antigo na mesa, `slotsByKey[slotDef.slotKey]` retornará `undefined` e **os cards sumirão da tela**!
  2. `handleRestoreFromHistory` não reseta `filters`, podendo colocar a mesa imediatamente em erro `"Combinação impossível"` ao restaurar uma build cujo nó estava excluído no filtro anterior.

#### 🟠 `BUG-UI-04` — Dessincronização de Estado Entre Abas "Contratos" e "Grimório" + Modais Stale
* **Arquivos:** [`MemberChallengesTab.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/builds-lottery/MemberChallengesTab.tsx#L91-L100), [`SaveToGrimoireModal.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/builds-lottery/SaveToGrimoireModal.tsx#L41-L48), [`ShareBuildCardModal.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/builds-lottery/ShareBuildCardModal.tsx#L56-L65)
* **Evidência:**
  1. Ao aceitar um contrato em `respondToBuildChallenge`, o servidor cria automaticamente um `SavedBuild` no Grimório do usuário (`builds-lottery-actions.ts:482`), mas não devolve o `derivedBuild` criado para atualizar `savedBuilds` no `BuildsLotteryClient` — a aba `Grimório (N)` fica desatualizada até recarregar a página.
  2. `ShareBuildCardModal` inicializa `selectedMemberId` apenas no mount (`members[0]?.userId ?? ""`) e não limpa mensagens de erro/sucesso ao trocar de build.
  3. Excluir uma build no `PersonalGrimoireTab` executa deleção imediata no banco sem confirmação contra clique acidental.

#### 🟡 `BUG-UI-05` — UX Mobile (`SessionHistoryDrawer` Sempre Expandido & Microtexto Residual na Sidebar)
* **Arquivos:** [`SessionHistoryDrawer.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/builds-lottery/SessionHistoryDrawer.tsx), [`sidebar.tsx`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/components/layout/sidebar.tsx#L144)
* **Evidência:** No mobile, o histórico da sessão fica sempre aberto ocupando altura vertical considerável (deveria ser acordeão/gaveta recolhível no `< xl`), e o botão novo em `sidebar.tsx` copiou `text-[11px]` dos links legados (abaixo do piso `text-xs` / `12px` de `GEMINI.md`).

---

## 4. Arquitetura da Nova Feature: Botão "Verificar Estado Atual do Jogo" (IA Econômica por Jogo)

### 4.1 Premissa de Economia Máxima de IA
Para **nunca desperdiçar créditos/tokens de IA**:
1. **Filtro Estrito pelo Jogo Selecionado (`activeGameId`):** O botão fica dentro do card de cabeçalho do jogo ativo (`GameSelectorHeader.tsx`), ex.: **`🔄 Verificar Patch Atual (PoE 2)`**. Ele consulta **apenas 1 jogo por acionamento**, nunca os 5.
2. **Cache Persistente Compartilhado no PostgreSQL (1 Membro Atualiza → Toda a Plataforma Usa Grátis):**
   * Nova tabela Prisma `LotteryCatalogOverride`:
     ```prisma
     model LotteryCatalogOverride {
       game_id            String   @id // ex: "poe-2"
       patch_version      String
       season_label       String
       updated_at_label   String
       system_model       String
       catalog_json       Json     // GameLotteryCatalog completo já validado pelo Zod
       change_summary     String?  @db.Text // Resumo curto do que mudou (ex: "+2 Ascendancies adicionadas")
       grounding_sources  String[] @default([])
       verified_by_id     String?
       verified_by        User?    @relation(fields: [verified_by_id], references: [id], onDelete: SetNull)
       verified_at        DateTime @default(now())
       cooldown_until     DateTime // ex: verified_at + 24h (ou 7 dias)

       @@map("lottery_catalog_overrides")
     }
     ```
3. **Fluxo de Execução em 2 Camadas (Short-Circuit Econômico):**

```mermaid
flowchart LR
    A["Usuário clica 'Verificar Estado Atual'<br/>(Apenas activeGameId)"] --> B{"Autenticado?"}
    B -- Não --> C["Abre LoginModal<br/>(0 tokens gastos)"]
    B -- Sim --> D{"Override no DB ainda<br/>dentro do Cooldown (24h)?"}
    D -- "Sim (e não é Force-Admin)" --> E["Retorna Catálogo em Cache<br/>Toast: 'Já verificado hoje!'<br/>(0 tokens gastos)"]
    D -- Não --> F["Lock Atômico + Gemini 2.5 Flash<br/>com Google Search Grounding<br/>RESTRITO ao jogo selecionado"]
    F --> G{"Passou no Zod<br/>(Zero Órfãos)?"}
    G -- Não --> H["Aborta gravação e mantém<br/>catálogo anterior seguro"]
    G -- Sim --> I["Salva em LotteryCatalogOverride<br/>+ Atualiza Mesa Instantaneamente"]
```

### 4.2 Estratégia de Prompt Enxuto no Gemini (`src/services/builds-lottery-sync-service.ts`)
* Reutilizar `getGeminiClient()` de [`src/lib/gemini.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/lib/gemini.ts) com `model: "gemini-2.5-flash"` e `tools: [{ googleSearch: {} }]` (`temperature: 0.1`), seguindo o mesmo padrão de circuit-breaker diário já utilizado em [`notice-board-service.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/services/notice-board-service.ts#L38-L53).
* **Regra Anti-Alucinação no System Prompt da Sincronização:**
  * *"Liste EXCLUSIVAMENTE classes, subclasses/ascendancies/masteries e categorias de armas/skills que estejam EFETIVAMENTE LANÇADAS E JOGÁVEIS na versão pública atual de `{gameTitle}` na data de hoje. PROIBIDO incluir classes/ascendancies do jogo anterior da franquia (ex: NUNCA incluir ascendancies exclusivas de Path of Exile 1 em Path of Exile 2; NUNCA incluir maestrias de Titan Quest 1 em Titan Quest 2) ou classes apenas anunciadas para patches futuros."*
* **Merge Inteligente (Economia de Output Tokens):**
  * Em vez de pedir para a IA reescrever `nameGeneratorPool`, `chaosModifiers` e `plannerLinks` (que gastariam milhares de tokens de saída à toa), a IA retorna **apenas** `{ patchMeta, systemModel, slotsNodesDeltaOrFull }` (Classes, Subclasses/Ascendancies/Masteries e Skills principais equipáveis), e o backend mescla com os `chaosModifiers`, `plannerLinks` e `nameGeneratorPool` estáticos do jogo antes de rodar `GameLotteryCatalogSchema.safeParse()`. Isso reduz o consumo de tokens de saída em **~45%**!

---

## 5. Sugestões Extras de UX, Produto e Mecânicas ARPG

1. **Título Oficial da Classe Combinada no Titan Quest 2:**
   * No TQ2, combinar duas maestrias gera um nome oficial de classe (ex: `Earth + Warfare = Battlemage`, `Earth + Storm = Elementalist`, `Warfare + Rogue = Reaver`, `Storm + Rogue = Stormblade`, `Warfare + Storm = Tempest`). Exibir um badge destacado com o **Nome da Classe Combinada** logo acima dos slots torna o resultado muito mais autêntico para fãs de TQ2.
2. **Modo de Visualização de Snapshot Histórico ("Time-Capsule Mode"):**
   * Quando um jogador abrir uma build salva no Grimório ou via `?share=CODE` cujo `patchVersion` ou `systemModel` difira do catálogo ativo atual, renderizar os cards diretamente a partir de `snapshot.slots` com um badge *"Snapshot Histórico • Patch X"*, oferecendo um botão *"Sortear Nova Semente no Patch Atual"*.
3. **Seed URL Instantânea (`?game=...&s=...`) Sem Custo de Banco:**
   * Codificar os IDs dos slots sorteados + modificador Caos na URL (ou em botão *"Copiar Link desta Semente"*). Assim qualquer jogador (mesmo visitante deslogado) pode mandar o link exato da roleta no Discord/WhatsApp sem precisar gravar no PostgreSQL primeiro.
4. **Modal/Diff Rápido Após Sincronização por IA:**
   * Quando o botão *"Verificar Estado Atual do Jogo"* atualizar um catálogo (ex: detectar o novo modelo de 24 classes de *No Rest for the Wicked* ou uma nova Ascendancy lançada no *PoE 2*), exibir um resumo curto: *"Atualizado para Patch X: 10 classes e 26 ascendancies verificadas (removidas entradas legadas)"*.

---

## 6. Ordem de Correção e Execução Passo a Passo (Roadmap P0 → P3)

Para evitar retrabalho e conflitos de tipagem no próximo chat, siga **estritamente** esta sequência:

### 🧱 Fase P0 — Fundação: Flexibilização do Zod, Engine Imparcial e Smart Locks
1. **`validators.ts`:** Remover contagens fixas artificiais (`!== 12`, `!== 36`, `!== 14`) que travam atualizações reais. Substituir por validação estrutural dinâmica: zero referências órfãs, `>= 1` subclasse válida por classe (quando o jogo tiver slot de subclasse), `>= 2` skills ofensivas válidas por caminho jogável e proibição de tags inválidas.
2. **`engine.ts`:**
   * Substituir `enumerateValidCombinations(..., maxCap = 5000)` por poda de consistência de arco (DAG) + amostragem imparcial (zero corte das últimas classes).
   * Corrigir `rerollSingleSlot` para manter **todos** os outros slots intactos (só re-sorteando dependentes que ficarem órfãos/incompatíveis) e preservar o `characterName`.
3. **`smart-locks.ts`:** Auto-travar o pai (`auto-parent`) somente quando o filho possuir pai único (`parentIds.length === 1`), mantendo relações N:M flexíveis, e bloquear/alertar conflito direto entre slot travado e chip de exclusão.
* **Gate de Verificação P0:** Testes unitários da engine cobrindo `rerollSingleSlot` preservando slots independentes, Smart Lock 1:1 vs N:M e uniformidade sem viés de ordem.

### 📚 Fase P1 — Expurgo e Correção Factual dos 5 Catálogos Base
1. **`poe-2.v1_0.ts`:** Reescrever 100% com as classes, Ascendancies, categorias de armas/magias e Active Skill Gems **reais e vigentes do Path of Exile 2** (zero elementos exclusivos de PoE 1 ou nomes inventados).
2. **`titan-quest-2.v1_0.ts`:** Substituir pelas **6 Maestrias reais do Titan Quest 2** (`Earth`, `Rogue`, `Storm`, `Warfare`, `Forge`, `Spirit`), skills reais do TQ2 e mapa dos 15 títulos de classes híbridas.
3. **`diablo-4.s16.ts`, `last-epoch.s5.ts` e `nrftw.dez2026-attributes.ts`:** Revisar todas as skills ativas reais (especialmente *Paladin* e *Warlock* em D4 *Lord of Hatred* e o modelo atualizado de *No Rest for the Wicked*).
* **Gate de Verificação P1:** `npx tsx src/scripts/verify-builds-lottery.ts` validando 100% dos 5 catálogos limpos.

### 🤖 Fase P2 — Botão "Verificar Estado Atual do Jogo" (Sync por IA Filtrado por Jogo + Cache Prisma)
1. **`prisma/schema.prisma`:** Adicionar `LotteryCatalogOverride` (cache por `game_id` com `cooldown_until`, `catalog_json`, `change_summary`, `grounding_sources`) e rodar `npx prisma db push` local.
2. **`src/services/builds-lottery-sync-service.ts` + `builds-lottery-actions.ts`:** Implementar `verifyAndSyncGameCatalogAction(gameId, forceRefresh?)` usando `gemini-2.5-flash` + Google Search Grounding **restrito ao `gameId` solicitado**, merge econômico de payload, validação `GameLotteryCatalogSchema.safeParse()`, cooldown de 24h compartilhado no banco e circuit-breaker contra cliques concorrentes.
3. **`page.tsx` + `GameSelectorHeader.tsx`:** Hidratar catálogos mesclando baseline estático + overrides válidos do banco (`LotteryCatalogOverride`) e adicionar o botão **"Verificar Estado Atual do Jogo"** no header do jogo selecionado com estado de loading, timestamp da última verificação e resumo das novidades encontradas.
* **Gate de Verificação P2:** Testar chamada de sync para 1 jogo específico confirmando cache hit com `0` chamadas extras à IA na segunda tentativa.

### 🎨 Fase P3 — Correções de Frontend, UX Mobile, Compartilhamento & Testes Finais
1. **`BuildsLotteryClient.tsx` & `LotteryConduitBoard.tsx`:**
   * Filtrar os nomes ciclados na animação de roleta para respeitar travas e filtros ativos + adicionar cleanup do timer no unmount.
   * Suportar renderização segura de `RollSnapshot` histórico mesmo quando `systemModel` mudar (`snapshot.slots` fallback) e limpar filtros conflitantes ao restaurar do histórico/URL.
   * Adicionar seed compacta na URL para compartilhamento imediato direto da mesa sem exigir gravação prévia no Grimório.
2. **Modais, Abas & Mobile (`ShareBuildCardModal`, `PersonalGrimoireTab`, `MemberChallengesTab`, `SessionHistoryDrawer`, `sidebar.tsx`):**
   * Retornar a build derivada ao aceitar um contrato para atualizar o contador/lista da aba `Grimório` em tempo real.
   * Adicionar confirmação de exclusão no Grimório, corrigir estado stale em `ShareBuildCardModal`, tornar `SessionHistoryDrawer` recolhível no mobile e ajustar `text-[11px]` → `text-xs` na Sidebar.
3. **Verificação Final Completa:**
   * Expandir `src/scripts/verify-builds-lottery.ts` + rodar `npx tsc --noEmit`, `npm run lint` e build de produção.
