# Plano Unificado de Correções — Módulo M2 (Polimento UI/UX de `/guild`)

> **Projeto:** Gamers Aposentados  
> **Módulo:** `M2 — Guildas, Multi-Tenancy & Convites (Polimento UI/UX de /guild)`  
> **Data:** 24 de Dezembro de 2026  
> **Formato:** Padrão Unificado por Fase (`8 achados UI/UX + 1 homologação / 4 fases / 4 prompts consolidados por fase`)  
> **PDF Editorial:** [`audit-M2-guild-uiux-prompt-e-plano.pdf`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-24/audit-M2-guild-uiux-prompt-e-plano.pdf) _(12 páginas clicáveis — 1 prompt consolidado por fase)_  
> **Escopo & Fronteiras:** Estritamente **UI/UX, responsividade Dual-Paradigm, coesão multi-tema (5 mundos), acessibilidade e higiene visual** da superfície `/guild` (`src/app/(main)/guild/page.tsx`, `src/components/guild/*`, `src/app/globals.css`), mais fronteiras compartilhadas explícitas (`src/components/ui/dialog.tsx`, `src/components/layout/header.tsx`, `src/components/ui/user-avatar.tsx`) e o item opcional `UX11` (`sidebar.tsx`, `bottom-nav.tsx`, `app-logo.tsx`, pertencentes a `M0`). As correções de backend, segurança, concorrência e domínio de `M2` (`C1`–`H2` de `2026-12-23`) permanecem intactas.

---

## Evidências do Pré-Diagnóstico Frontend (`2026-12-24`)

- **Avaliação combinada (`impeccable` dual-agent + `web-design-guidelines`):**
    - **Heurísticas de Nielsen:** **`22 / 40`** (_Acceptable_ — melhorias significativas necessárias antes de considerar polido).
    - **Carga Cognitiva:** **`5 / 8` falhas** (Alta — foco único, hierarquia visual, uma coisa por vez, escolhas mínimas e memória de trabalho).
    - **`impeccable detect --json`** (11 arquivos de `/guild`): `exit 0`, **0 achados primários**, **2 advisories genuínos** (`bounce-easing` / `animate-bounce` em `GuildMascotCompanion.tsx:69,75`).
    - **`web-design-guidelines` (`command.md`):** dezenas de desvios mapeados por `file:line` (foco visível, `transition-all`, `tabular-nums`, `"..."` → `"…"`, `aria-hidden`, `aria-live`, `overscroll-contain`, `prefers-reduced-motion`, `<div role="button">`, `autoFocus` mobile).
- **Captura Playwright Headless (`1440×900` Desktop e `390×844` Mobile, temas `theme-ascendant`, `cyberpunk`, `theme-medieval` e `theme-pixel`):**
    - Overflow horizontal de documento: **`false`** (`scrollWidth === vw` em ambos os viewports; os 2 nós além da borda direita são orbs decorativos `pointer-events-none` recortados por `overflow-hidden`).
    - **2 bugs P0 reais em tela:**
        1. `APOSENTADOS` estoura a Coluna 1 e **colide sobre `PROGRESSO DA GUILDA`** em `1440×900` nos 4 temas; em `390×844`, `Sede da Guilda` trunca em **`SEDE DA GUIL...`** e o balão do mascote cobre o título.
        2. O dropdown do `GuildSwitcher` (`z-[70]`) permanece **travado aberto em cima dos modais `Criar`/`Entrar`** (`z-50`) e gera lock de `pointer-events: none` no `<html>` ao pressionar `Escape`.
    - **Hierarquia de headings invertida/quebrada:** `<h2> Sede da Guilda` (`48px`) antes de `<h1> Aposentados` (`36px`), seguida de `<h2> Armário` → `<h4>` (salto sem `<h3>`).
    - **Alvos de toque:** **20 controles em `<main>` `< 44×44px` no Mobile** (`30px`–`39px`) e **8 controles em `<main>` `< 32px` no Desktop** (`30px`).
    - **Vazamento multi-tema:** **>30 classes hardcoded** `#bd0df2` / `purple-*` / `cyan-*` vazando em `Noite de Yharnam`, `Medieval` e `Pixel`, mais conflito de seletor global de botões em `globals.css:1170`.
    - **Shell compartilhada:** `header.tsx:22-39` monta **2 instâncias duplicadas** de `<GuildSwitcher />`; `sidebar.tsx` usa `text-[11px]` + `<a><button>` aninhado inválido; `bottom-nav.tsx` usa `text-[10px]`.

---

## Matriz de Prioridade (Clicável)

| Tier            | Severidade   | Qtd | IDs                                        |
| :-------------- | :----------- | :-: | :----------------------------------------- |
| **TIER S**      | Crítica (P0) |  2  | [`UX04`](#item-UX04), [`UX05`](#item-UX05) |
| **TIER A**      | Alta (P1)    |  2  | [`UX06`](#item-UX06), [`UX07`](#item-UX07) |
| **TIER B**      | Média (P2)   |  2  | [`UX08`](#item-UX08), [`UX09`](#item-UX09) |
| **TIER C**      | Baixa (P3)   |  2  | [`UX10`](#item-UX10), [`UX11`](#item-UX11) |
| **Homologação** | Fechamento   |  1  | [`H3`](#item-H3)                           |

> **Comece por...** **`Fase 01`** (`UX04`, `UX05`) — elimina primeiro a colisão visual do Hero em `1440×900`, o corte de título no Mobile, a hierarquia invertida de headings, o dropdown do `GuildSwitcher` travando sobre os modais `Criar`/`Entrar` e a instância duplicada no `Header`.

---

## Índice por Fase

### [Fase 01 — Correções Bloqueantes de Layout, Camadas & Hierarquia (P0)](#fase-01) `UI/UX`

- **`UX04`** (TIER S / P0) — Corrigir colisão do nome no Hero (Desktop), truncamento/balão do mascote (Mobile) e hierarquia `h1 → h2 → h3`
- **`UX05`** (TIER S / P0) — Fechar dropdown do `GuildSwitcher` antes dos modais `Criar`/`Entrar`, ajustar `z-index` e remover instância duplicada em `header.tsx`

### [Fase 02 — Coesão Multi-Tema (5 Mundos) & Polimento Visual (P1)](#fase-02) `UI/UX`

- **`UX06`** (TIER A / P1) — Eliminar >30 vazamentos `#bd0df2`/`purple-*`/`cyan-*`, migrar XP bar para `.themed-progress-fill` e isolar `.no-theme` nos cards de modo
- **`UX07`** (TIER A / P1) — Alinhar abas do Armário em `4x1`, unificar CTA/raridades PT-BR, fallback de avatares, remover double-dots/`🏆` e clarear cálculo de XP

### [Fase 03 — Ergonomia Mobile (`44px`), Modais, A11y, Motion & Higiene (P2/P3)](#fase-03) `UI/UX`

- **`UX08`** (TIER B / P2) — Elevar 20 alvos mobile para `>= 44×44px`, melhorar modais (`dialog.tsx`, `GuildSettingsModal`, `JoinGuildModal`) com `overscroll-contain` e footer sticky
- **`UX09`** (TIER B / P2) — Converter mascote para `<button>`, respeitar `prefers-reduced-motion`, sob-demanda nos 6 vídeos WebM, `aria-live`/`aria-hidden` e confirmação em `Promover`/`Rebaixar`
- **`UX10`** (TIER C / P3) — Higiene `web-design-guidelines`: `transition-all`, `tabular-nums`, `"…"`, `name`/`autoComplete`/`spellCheck`, locale/timeZone, `safe-area`, chevron e sombra do Switcher, toasts
- **`UX11`** (TIER C / P3 · Fronteira `M0`) — Corrigir microtexto `11px`/`10px` e `<a><button>` em `sidebar.tsx`/`bottom-nav.tsx`, logo `36px` em `app-logo.tsx` e fallback `onError` em `user-avatar.tsx`

### [Fase 04 — Homologação Visual, Regressão & Encerramento](#fase-04) `Homologação`

- **`H3`** (Homologação) — Regressão completa M2 + `impeccable detect --json` limpo + captura final multi-tema + fechamento do Tracker

> 🔗 Ver [Dependências entre Fases e Correções](#dependencias) e [Registro de Execução](#registro).

---

## Protocolo Comum (`01` a `08` — Válido para Todas as 4 Fases)

- **`01` Escopo restrito:** Ler apenas este protocolo, a seção da **Fase atual** e os arquivos listados nela. Não fazer varredura global do repositório.
- **`02` Aprovação em lote (leitura primeiro):** Primeira resposta **somente em leitura**, trazendo diagnóstico curto dos IDs da Fase, ordem interna de execução, plano de testes e **todas as dúvidas/decisões da Fase de uma só vez** (rotuladas por ID, ex.: `UX04-1A`, `UX05-1A`). Parar e aguardar um único **`"de acordo"`** antes de editar código.
- **`03` Execução sequencial da Fase:** Após aprovação, executar **todos os IDs da Fase atual em sequência** respeitando dependências internas, sem alterações paralelas em lógica de backend/segurança de `M2` (`C1`–`H2`) nem em outros módulos fora das fronteiras explicitamente declaradas.
- **`04` Padrões do projeto:** Preservar PT-BR nas mensagens ao usuário, exceção de marca `#bd0df2` no tema `cyberpunk`, os 5 mundos temáticos oficiais (`project-calibration.md`), Diretriz Responsiva Dual-Paradigm (`4x1` desktop vs `2x2`/tátil mobile), Política Anti-Microtexto (`>= text-xs` / `12px`) e contratos consumidos por `M3`, `M5`, `M6` e `M9`.
- **`05` Segurança operacional:** Sem comandos destrutivos, reset de banco, migrations irreversíveis ou mutação de registros reais.
- **`06` Validação Visual & Técnica UI/UX (obrigatória nas Fases `01`–`03`):**
    - Capturar **Antes/Depois via Playwright headless** (sem `browser_subagent` interativo) em **Desktop (`1440×900`)** e **Mobile (`390×844`)** via script em `scratch/` (ou `scripts/visual-capture.mjs` se aplicável). Quando `.next/BUILD_ID` já existir, preferir `next start` em porta efêmera; encerrar processos no `finally` (`taskkill /PID <pid> /T /F` no Windows).
    - **No "Depois":** re-executar `impeccable detect --json "src/app/(main)/guild/page.tsx" "src/components/guild"` + checklist `web-design-guidelines` + telemetria DOM (`metrics.json`: `0` overflow, `0` alvos mobile `< 44×44px` nos controles alterados, hierarquia de headings íntegra, `0` erros de console) e **inspecionar visualmente 2 a 4 PNGs-chave do "Depois"** em `MediaResolution: "medium"`.
    - Copiar os PNGs comparativos para o diretório de artifacts da conversa e entregar Artifact Markdown Antes × Depois.
- **`07` Entrega & Registro:** Ao concluir a Fase, apresentar resumo antes/depois por ID, link para o artifact visual, arquivos afetados, testes realmente executados e pendências; registrar as evidências **de cada ID da Fase** na tabela [Registro de Execução](#registro) deste arquivo.
- **`08` 1 chat limpo por Fase, 1 prompt consolidado por Fase (nunca por ID):** Nunca avançar automaticamente para a próxima Fase.

---

<a id="fase-01"></a>

## Fase 01 — Correções Bloqueantes de Layout, Camadas & Hierarquia (P0)

**IDs:** `UX04`, `UX05` · **Badge:** `UI/UX · Antes/Depois Playwright`  
**Arquivos:** `src/app/(main)/guild/page.tsx`, `src/components/guild/GuildHeader.tsx`, `src/components/guild/GuildMascotCompanion.tsx`, `src/components/guild/GuildRewardsCustomizationModule.tsx`, `src/components/guild/GuildSwitcher.tsx`, `src/components/layout/header.tsx`, `src/components/ui/dialog.tsx`

### Prompt Consolidado da Fase 01 para Copiar

```text
Gamers Aposentados · Fase 01 · UX04, UX05 · Layout, Camadas & Hierarquia (P0)
Leia docs/audits/2026-12-24/audit-M2-guild-uiux-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 01.
Comece somente em leitura: resuma o plano interno (UX04 → UX05), os arquivos afetados e confirme comigo em lote as decisões:
- UX04-1: Hero Desktop em (A) 3 colunas ajustadas com brasão 96px + clamp() + overflow-hidden ou (B) 2 faixas (identidade/ações em cima + barra XP full-width abaixo)?
- UX04-2: Balão do mascote no Mobile (< sm) ancorado (A) abaixo/centralizado do mascote ou (B) como faixa compacta acima do Hero?
- UX05-1: Botão duplicado "Nova Guilda" dentro do card de convite no Hero: (A) manter ou (B) remover (já existe "+ Criar" no GuildSwitcher)?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. UX04: eliminar a colisão de APOSENTADOS sobre PROGRESSO DA GUILDA no Hero Desktop; remover truncate de "Sede da Guilda" no Mobile; corrigir hierarquia de headings (h1 → h2 → h3, trocando <h2> do topo por <h1> e <h4> do Armário por <h3>); ajustar posição do balão do mascote em < sm.
2. UX05: tornar o <DropdownMenu> de GuildSwitcher controlado (fechando antes de abrir CreateGuildModal/JoinGuildModal), ajustar z-index abaixo do Dialog (z-50) para eliminar o travamento de pointer-events no Escape e consolidar uma única instância responsiva de <GuildSwitcher /> em src/components/layout/header.tsx.

Validação UI/UX (Regra 06): rodar Playwright headless Antes/Depois (1440×900 + 390×844), re-executar impeccable detect --json + checklist web-design-guidelines + telemetria DOM no "Depois" e inspecionar visualmente 2–4 PNGs-chave do "Depois" em MediaResolution "medium".

Critérios de aceite da Fase 01:
- Nome da guilda não invade a coluna de XP em 1440×900 nem "Sede da Guilda" é truncado em 390×844.
- Balão do mascote no mobile não cobre o título da página.
- Hierarquia de headings segue ordem semântica sem saltos (h1 → h2 → h3).
- Abrir Criar/Entrar pelo GuildSwitcher fecha o dropdown automaticamente; Escape fecha o modal sem travar pointer-events no <html>.
- Apenas 1 instância de <GuildSwitcher /> existe no DOM de header.tsx.
- npx tsc --noEmit, eslint dos arquivos alterados e specs M2 relacionados passam.

Registre as evidências de UX04 e UX05 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 01

<a id="item-UX04"></a>

#### `UX04` · TIER S / P0 — Colisão do nome no Hero (Desktop), título cortado/coberto no Mobile e hierarquia de headings

- **Evidência:** Em `1440×900`, `APOSENTADOS` (`text-4xl` + tracking Cinzel) estoura a borda direita da Coluna 1 (`lg:col-span-5`) e invade `PROGRESSO DA GUILDA` em todos os 4 temas (`desktop-02`, `desktop-13`, `desktop-14`, `desktop-15`). Em `390×844`, `Sede da Guilda` usa `truncate` e corta para `SEDE DA GUIL...` (`mobile-02`), e o balão `bubblePosition="left"` cobre o título (`mobile-03`). Hierarquia invertida/quebrada: `<h2> Sede da Guilda` (`48px`) → `<h1> Aposentados` (`36px`) → `<h2> Armário` → `<h4>` itens.
- **Arquivos:** `src/components/guild/GuildHeader.tsx:178-221`, `src/app/(main)/guild/page.tsx:48-69`, `src/components/guild/GuildMascotCompanion.tsx:335-374`, `src/components/guild/GuildRewardsCustomizationModule.tsx:230,341,537`
- **Critério de aceite:** Zero colisão física no Hero em `1440×900`; título completo e visível em `390×844` mesmo com balão do mascote aberto; `h1 → h2 → h3` contínuo e validado na telemetria DOM.

<a id="item-UX05"></a>

#### `UX05` · TIER S / P0 — Dropdown `GuildSwitcher` preso sobre modais `Criar`/`Entrar` + instância duplicada no `Header`

- **Evidência:** Em `GuildSwitcher.tsx:192-215`, `Entrar` e `Criar` são `<button>` crus dentro de `<DropdownMenuContent z-[70]>` que disparam `<Dialog z-50>` sem fechar o dropdown (`desktop-11`, `desktop-12`), gerando lock de `pointer-events: none` no `<html>` após `Escape`. Em `src/components/layout/header.tsx:22-39`, duas instâncias completas de `<GuildSwitcher />` ficam montadas simultaneamente (`hidden md:flex` e `md:hidden`).
- **Arquivos:** `src/components/guild/GuildSwitcher.tsx:73,131,192-215`, `src/components/layout/header.tsx:22-39`, `src/components/ui/dialog.tsx:41`
- **Critério de aceite:** Menu fecha imediatamente ao abrir `CreateGuildModal`/`JoinGuildModal`, `z-index` do menu `<` `Dialog`, zero lock de `pointer-events` em testes sequenciais e contagem `=== 1` de `[title="Alternar Guilda Ativa"]` no DOM.

---

<a id="fase-02"></a>

## Fase 02 — Coesão Multi-Tema (5 Mundos) & Polimento Visual (P1)

**IDs:** `UX06`, `UX07` · **Badge:** `UI/UX · Antes/Depois Playwright`  
**Arquivos:** `src/components/guild/GuildRewardsCustomizationModule.tsx`, `src/components/guild/GuildHeader.tsx`, `src/components/guild/GuildSettingsModal.tsx`, `src/components/guild/CreateGuildModal.tsx`, `src/components/guild/GuildRoster.tsx`, `src/components/guild/GuildEmptyState.tsx`, `src/components/guild/GuildMascotCompanion.tsx`, `src/app/globals.css`

### Prompt Consolidado da Fase 02 para Copiar

```text
Gamers Aposentados · Fase 02 · UX06, UX07 · Coesão Multi-Tema & Polimento Visual (P1)
Leia docs/audits/2026-12-24/audit-M2-guild-uiux-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 02.
Comece somente em leitura: resuma o plano interno (UX06 → UX07), os arquivos afetados e confirme comigo em lote as decisões:
- UX06-1: Migrar a barra de XP do Hero para .themed-progress-track / .themed-progress-fill (refletindo os 5 temas: Cyberpunk, Medieval, Space, Pixel, Yharnam)?
- UX07-1: Exibição da barra de XP: (A) progresso relativo do nível atual + total secundário (ex.: "Nível 3 • 143 / 3.004 XP neste nível (5%)") ou (B) manter cumulativo com texto explicativo?
- UX07-2: Ordem das seções em /guild: (A) manter Hero → Armário → Roster ou (B) subir Roster acima do Armário (ou resumir equipados)?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. UX06: substituir as >30 classes hardcoded #bd0df2 / purple-* / cyan-* pelos tokens semânticos var(--theme-primary) / var(--theme-secondary) / var(--theme-glow) nos 7 componentes de /guild; migrar a barra de XP do Hero para .themed-progress-track/.themed-progress-fill; adicionar .no-theme nos cards segmentados de Modo de Jogo em GuildSettingsModal e CreateGuildModal para eliminar o conflito com globals.css:1170.
2. UX07: corrigir abas do Armário para linha única 4x1 no Desktop (xl:flex-row + whitespace-nowrap); unificar o CTA da aba Títulos e traduzir raridades para PT-BR (Comum, Incomum, Raro, Épico, Lendário, Mítico); adicionar fallback de iniciais via onError nos avatares de GuildRoster; remover bolinhas duplas (🟢/⚪) no toggle do Roster e emoji 🏆 duplicado no Hero; clarear matemática da barra de XP com tabular-nums.

Validação UI/UX (Regra 06): rodar Playwright headless Antes/Depois (1440×900 + 390×844) cobrindo Cyberpunk + Yharnam/Medieval/Pixel, re-executar impeccable detect --json + telemetria DOM e inspecionar visualmente 2–4 PNGs-chave do "Depois" em MediaResolution "medium".

Critérios de aceite da Fase 02:
- Zero vazamento de roxo/ciano hardcoded em theme-ascendant, theme-medieval, theme-space e theme-pixel (preservando #bd0df2 via token no tema cyberpunk).
- Cards ativo/inativo de Modo de Jogo compartilham a mesma tipografia e caixa em ambos os modais.
- Abas do Armário permanecem em 1 linha (4x1) em 1440×900; raridades exibidas em PT-BR; avatares quebrados exibem iniciais limpas sem ícone nativo; zero emojis redundantes.
- npx tsc --noEmit, eslint e specs M2 relacionados passam.

Registre as evidências de UX06 e UX07 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 02

<a id="item-UX06"></a>

#### `UX06` · TIER A / P1 — Vazamento de `#bd0df2`/`purple-*`/`cyan-*` em temas não-Cyberpunk e conflito CSS nos toggles

- **Evidência:** Mais de 30 classes fixas (`#bd0df2`, `purple-*`, `cyan-*`) em `GuildRewardsCustomizationModule.tsx` (>20 linhas), `GuildHeader.tsx:174,252`, `GuildSettingsModal.tsx:359,370`, `CreateGuildModal.tsx:178,198,261,272`, `GuildRoster.tsx:246,273,314`, `GuildEmptyState.tsx:25-55` e `GuildMascotCompanion.tsx:114-121` invadem `Noite de Yharnam`, `Medieval` e `Pixel` (`mobile-05`, `desktop-10`). Em `globals.css:1170`, `button:not(.no-theme, ..., [class*="hover:text-"])` estiliza apenas o card selecionado em caixa alta serifada enquanto o irmão fica em sans-serif.
- **Critério de aceite:** Todas as superfícies de `/guild` respondem integralmente às variáveis do tema ativo; barra de XP usa `.themed-progress-track`/`.themed-progress-fill`; ambos os cards de Modo de Jogo mantêm tipografia consistente.

<a id="item-UX07"></a>

#### `UX07` · TIER A / P1 — Abas do Armário em 2 linhas, raridades em inglês, avatares quebrados, double-dots e XP confuso

- **Evidência:** Em `1440×900`, `sm:flex-row` no cabeçalho do Armário força as 4 abas a quebrarem em 2 linhas (`MASCOTES\n(6)`); aba Títulos usa CTA branco divergente (`:650`); raridades usam `COMMON`/`UNCOMMON`/`MYTHIC`; `GuildRoster.tsx:207-218` não trata `onError` nos avatares (ícone quebrado sobrepõe `Nv1`); pills de status mostram `• 🟢`/`• ⚪` (`:287-296`); Stat 4 duplica `<Trophy />` + `🏆` (`GuildHeader.tsx:397`); XP mostra `3,778 / 6,639 XP (5%)` sem contexto de piso do nível (`:246`).
- **Critério de aceite:** Abas em 1 linha `4x1` no desktop; raridades em PT-BR e CTA unificado; avatares com fallback `onError` para iniciais; status sem emojis duplicados; XP claro e com `tabular-nums`.

---

<a id="fase-03"></a>

## Fase 03 — Ergonomia Mobile (`44px`), Modais, A11y, Motion & Higiene (P2/P3)

**IDs:** `UX08`, `UX09`, `UX10`, `UX11` · **Badge:** `UI/UX · Antes/Depois Playwright`  
**Arquivos:** `src/components/ui/dialog.tsx`, `src/components/guild/GuildHeader.tsx`, `src/components/guild/GuildSwitcher.tsx`, `src/components/guild/GuildMascotCompanion.tsx`, `src/components/guild/GuildRewardsCustomizationModule.tsx`, `src/components/guild/GuildRoster.tsx`, `src/components/guild/GuildSettingsModal.tsx`, `src/components/guild/CreateGuildModal.tsx`, `src/components/guild/JoinGuildModal.tsx`, `src/components/guild/GuildEmptyState.tsx`, `src/app/globals.css`, `src/app/(main)/guild/page.tsx` _(+ fronteira `M0` em `UX11`: `src/components/layout/sidebar.tsx`, `src/components/layout/bottom-nav.tsx`, `src/components/ui/app-logo.tsx`, `src/components/ui/user-avatar.tsx`)_

### Prompt Consolidado da Fase 03 para Copiar

```text
Gamers Aposentados · Fase 03 · UX08, UX09, UX10, UX11 · Mobile 44px, Modais, A11y, Motion & Higiene
Leia docs/audits/2026-12-24/audit-M2-guild-uiux-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 03.
Comece somente em leitura: resuma o plano interno (UX08 → UX09 → UX10 → UX11), os arquivos afetados e confirme comigo em lote as decisões:
- UX08-1: Zona de Perigo em GuildSettingsModal: (A) recolhida em <details> / acordeão ou (B) mantida expandida ao final do scroll?
- UX09-1: Ações "Promover a Líder" / "Rebaixar para Membro" no GuildRoster: (A) exigir confirmação rápida em modal ou (B) manter direto com toast de confirmação?
- UX11-1: Itens da shell compartilhada (sidebar.tsx, bottom-nav.tsx, app-logo.tsx, user-avatar.tsx): (A) corrigir já nesta Fase ou (B) adiar para a auditoria de M0?
Pare e aguarde meu único "de acordo" antes de editar código.

Ordem interna após aprovação:
1. UX08: elevar todos os alvos interativos mobile de /guild para >= 44×44px (Copiar, Nova Guilda, Editar, abas uniformes do Armário, toggle Ativo/Espectador, kebab do Roster h-11 w-11 sm:h-9 sm:w-9, fechar alerta, trigger do Switcher); ajustar DialogContent (margem lateral mobile w-[calc(100vw-1.5rem)], overscroll-contain, botão fechar >= 44px com focus-visible:ring-2 e sr-only "Fechar"); GuildSettingsModal (grid-cols-1 sm:grid-cols-2, réguas 1..6 nos sliders, footer sticky mobile); remover autoFocus em JoinGuildModal em telas touch.
2. UX09: trocar <div role="button"> do mascote por <button type="button">; respeitar prefers-reduced-motion em globals.css (.animate-mascot-idle/.animate-mascot-shadow), <video autoPlay> e animate-pulse/animate-bounce; parar autoplay simultâneo dos 6 vídeos do Armário (reproduzir só no equipado/hover/foco com preload="metadata" + controle de pausa); adicionar aria-live="polite"/role="status" em Copiado!/equipar/balão do mascote; aria-hidden="true" em ícones/emojis decorativos; role="alert" em leaveError; focar primeiro campo inválido em GuildSettingsModal; aplicar decisão UX09-1.
3. UX10: trocar transition-all por propriedades explícitas; tabular-nums em métricas/contadores/níveis; "..." → "…"; name/autoComplete="off"/spellCheck={false} nos inputs dos modais; toLocaleString("pt-BR") e toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }); env(safe-area-inset-bottom) em guild/page.tsx; classe group no trigger do GuildSwitcher + combinar shadow-[...] duplicada; toasts/feedback discreto nas mutações.
4. UX11 (se aprovado em UX11-1A): elevar text-[11px] em sidebar.tsx e text-[10px] em bottom-nav.tsx para text-xs (12px), corrigir <a><button> aninhado em sidebar.tsx, ajustar logo compacto em app-logo.tsx (44px touch area sem recorte de texto) e adicionar fallback onError em user-avatar.tsx.

Validação UI/UX (Regra 06): rodar Playwright headless Antes/Depois (1440×900 + 390×844), re-executar impeccable detect --json + telemetria DOM (confirmando 0 alvos < 44px em <main> no mobile e 0 advisories bounce-easing) e inspecionar visualmente 2–4 PNGs-chave do "Depois" em MediaResolution "medium".

Critérios de aceite da Fase 03:
- Telemetria DOM confirma 0 controles em <main> abaixo de 44px no Mobile (390×844) e 0 abaixo de 32px no Desktop (1440×900).
- Modais no mobile têm margem lateral, overscroll-contain, cards em 1 coluna (grid-cols-1 sm:grid-cols-2) e botão fechar acessível em PT-BR.
- impeccable detect --json reporta 0 achados primários e 0 advisories nos componentes /guild; vídeos do Armário não disparam 6 autoplay simultâneos.
- npx tsc --noEmit, eslint e specs M2 relacionados passam.

Registre as evidências de UX08, UX09, UX10 e UX11 no Registro de Execução do plano unificado. Não avance para a próxima fase.
```

### Fichas Detalhadas da Fase 03

<a id="item-UX08"></a>

#### `UX08` · TIER B / P2 — Alvos de toque `< 44px` no Mobile e ergonomia dos modais

- **Evidência:** Telemetria `metrics.json` mediu **20 controles em `<main>` `< 44px` em `390×844`** (`Copiar` `30px`, `Ativo/Espectador` `30px`, kebab Roster `32×32px`, `Nova Guilda` `34px`, `Editar Informações` `35px`, abas Armário `36–39px`), além de `GuildSwitcher` (`38px`) e botão fechar modal (`28×28px`). `GuildSettingsModal` espreme `grid-cols-2` no mobile (`mobile-08`), sem margem lateral, sem `overscroll-contain` e sem footer sticky; `JoinGuildModal.tsx:107` usa `autoFocus`.
- **Critério de aceite:** Todos os botões, abas e ícones acionáveis de `/guild` atingem `>= 44×44px` no mobile (`>= 32px` no desktop); modais usam margem lateral, `overscroll-contain`, `grid-cols-1 sm:grid-cols-2` e foco visível `ring-2`.

<a id="item-UX09"></a>

#### `UX09` · TIER B / P2 — Semântica do mascote, `prefers-reduced-motion`, 6 vídeos WebM e `aria-live`

- **Evidência:** `GuildMascotCompanion.tsx:388-412` usa `<div role="button">` em vez de `<button>`; linhas `:69,75` geram advisory `bounce-easing`; `.animate-mascot-idle`/`.animate-mascot-shadow` (`globals.css:1544-1567`) usam `!important` sem media query `prefers-reduced-motion`; aba Mascotes monta **6 `<video autoPlay loop preload="auto">` simultâneos** (`GuildRewardsCustomizationModule.tsx:334`); faltam `aria-live="polite"`, `aria-hidden="true"`, `role="alert"` em `leaveError` (`GuildHeader.tsx:464`) e confirmação em `Promover`/`Rebaixar`.
- **Critério de aceite:** Mascote é `<button type="button">`; `prefers-reduced-motion` pausa CSS e vídeo; grid de mascotes não carrega 6 vídeos com `preload="auto"` em paralelo; `impeccable detect --json` limpo; atualizações dinâmicas anunciadas com `aria-live`.

<a id="item-UX10"></a>

#### `UX10` · TIER C / P3 — Higiene `web-design-guidelines`, locale/timeZone e micro-polimentos

- **Evidência:** Múltiplas ocorrências de `transition-all`, `"..."` em vez de `"…"`, inputs sem `name`/`autoComplete="off"`/`spellCheck={false}`, `toLocaleString()` sem locale `"pt-BR"`, `toLocaleDateString()` sem `timeZone`, falta de `env(safe-area-inset-bottom)` em `guild/page.tsx:46`, chevron morto sem `group` (`GuildSwitcher.tsx:125`) e classe `shadow-[...]` duplicada (`:131`).
- **Critério de aceite:** Zero `transition-all` e zero `"..."` residuais em `/guild`; formatação numérica/data segura para hidratação; `tabular-nums` aplicado; chevron rotacionando e sombra combinada corretamente.

<a id="item-UX11"></a>

#### `UX11` · TIER C / P3 (Fronteira `M0`) — Microtexto `11px`/`10px` e `<a><button>` na shell compartilhada

- **Evidência:** Telemetria capturou `8` elementos a `11px` em `src/components/layout/sidebar.tsx:56-196` (mais `<Link><Button>` aninhado inválido), `5` elementos a `10px` em `src/components/layout/bottom-nav.tsx:203,233`, logo `36×36px` com recorte de `"GAMERS"` em `src/components/ui/app-logo.tsx:73` e falta de `onError` em `src/components/ui/user-avatar.tsx:62`.
- **Critério de aceite:** Zero microtexto `< 12px` em toda a viewport (incluindo shell) e HTML semântico válido sem `<a><button>`.

---

<a id="fase-04"></a>

## Fase 04 — Homologação Visual, Regressão & Encerramento

**ID:** `H3` · **Badge:** `Homologação`  
**Arquivos:** Suite Playwright M2 (`tests/guild-*.spec.ts`), `docs/audits/MODULOS_E_AUDITORIA.md`, `docs/audits/2026-12-24/audit-M2-guild-uiux-prompt-e-plano.md`

### Prompt Consolidado da Fase 04 para Copiar

```text
Gamers Aposentados · Fase 04 · H3 · Homologação Visual, Regressão & Encerramento
Leia docs/audits/2026-12-24/audit-M2-guild-uiux-prompt-e-plano.md, o Protocolo Comum (01–08) e a seção da Fase 04.
Comece somente em leitura: confira que UX04–UX11 estão registrados no Registro de Execução (ou UX11 formalmente adiado para M0) e apresente o checklist final de homologação. Aguarde meu "de acordo" antes de rodar o fechamento.

Após aprovação:
1. Execute npx tsc --noEmit, npm run lint e npx next build --webpack.
2. Execute a suíte completa M2 (16+ specs) contra o banco isolado gamers_agent_db (.env.agent, --config=playwright.backend.config.ts), verificando delta = 0 nas tabelas.
3. Execute impeccable detect --json "src/app/(main)/guild/page.tsx" "src/components/guild" e rode a captura Playwright final em Desktop (1440×900) e Mobile (390×844) nos 4 temas de referência (cyberpunk, theme-ascendant, theme-medieval, theme-pixel), inspecionando 2–4 PNGs em MediaResolution "medium".
4. Atualize o Registro de Execução (H3) e a linha de M2 no Tracker de docs/audits/MODULOS_E_AUDITORIA.md.

Critérios de aceite da Fase 04:
- Build, TypeScript, Lint e todos os specs M2 verdes (delta = 0 no banco isolado).
- impeccable detect --json com 0 achados primários e 0 advisories em /guild.
- Telemetria final confirma 0 overflow, hierarquia h1 → h2 → h3 íntegra, 0 alvos < 44px em <main> no Mobile e 0 vazamentos visuais nos temas alternativos.
- Tracker de M2 atualizado em MODULOS_E_AUDITORIA.md.

Registre as evidências de H3 no Registro de Execução do plano unificado. Fim do ciclo UI/UX de M2.
```

<a id="item-H3"></a>

#### `H3` · Homologação — Fechamento Técnico e Visual do Ciclo UI/UX de `M2`

- **Escopo:** Consolidação de `npx tsc --noEmit`, `npm run lint`, `npx next build --webpack`, suíte M2 em `gamers_agent_db`, `impeccable detect --json`, captura multi-tema final via Playwright headless e atualização do Tracker de `MODULOS_E_AUDITORIA.md`.
- **Critério de aceite:** 100% dos checks verdes e evidências registradas no plano e no Tracker.

---

<a id="dependencias"></a>

## Dependências entre Fases e Correções

- **Fase 01 (`UX04`, `UX05`) antes de tudo:** `UX04` estabiliza a estrutura do Hero, do título móvel e dos headings antes de `UX06`/`UX07` trocarem tokens, abas e barra de XP; `UX05` corrige o ciclo de vida do `GuildSwitcher` e remove a instância duplicada em `header.tsx` antes de ajustar alvos e micro-polimentos na Fase 03.
- **Fase 02 (`UX06` → `UX07`):** `UX06` remove as cores hardcoded e aplica `.themed-progress-fill` / `.no-theme` primeiro, para que `UX07` unifique o CTA da aba Títulos, as abas `4x1` e o display de XP já sobre os tokens corretos.
- **Fase 03 (`UX08` → `UX09` → `UX10` → `UX11`):** `UX08` redefine dimensões e layouts de modais/controles (`44px`), `UX09` fecha semântica/motion/vídeos sobre esses componentes, `UX10` faz a varredura fina de higiene sem alterar estrutura e `UX11` (opcional/fronteira `M0`) fecha microtexto da shell compartilhada.
- **Fase 04 (`H3`):** Executa exclusivamente após `UX04`–`UX10` concluídos (e `UX11` concluído ou formalmente deferido para `M0`).

---

<a id="registro"></a>

## Registro de Execução

|   ID   | Fase |     Data     |   Estado    | Evidências e testes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Pendências |
| :----: | :--: | :----------: | :---------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------- |
| `UX04` | `01` | `2026-12-24` | `Concluído` | Hero Desktop em 2 faixas (`lg:col-span-8` + `lg:col-span-4` / XP full-width), `clamp()` + `[overflow-wrap:anywhere]`; `page.tsx` `H2→H1` sem `truncate`; balão do mascote em `< sm` ancorado abaixo/à direita (`top-[calc(100%+0.75rem)] right-0`); `H4→H3` em Mascotes/Brasões. Telemetria: `heroNameCollision: true→false`, `hasHeadingSkip: true→false` (`H1→H2→H2→H3→H2`), `mascotBubbleOverlapsTitle: true→false`, `0` overflow. `tsc`, `eslint`, `next build --webpack`, 14/14 specs UX01–UX03 e `impeccable detect --json` (0 primários, 2 advisories pré-existentes de `UX09`) verdes. Artifact: `fase01-antes-depois.md`. | —          |
| `UX05` | `01` | `2026-12-24` | `Concluído` | `GuildSwitcher` controlado (`isMenuOpen`) fechando o menu + `requestAnimationFrame` antes de abrir `CreateGuildModal`/`JoinGuildModal`; `z-index` reordenado (`header z-40 < switcher z-[45] < Dialog z-50`); botão duplicado `"Nova Guilda"` removido de `GuildHeader.tsx`; `header.tsx` consolidado em 1 única instância responsiva. Telemetria: `switcherTriggerCount: 2→1`, `dropdownVisibleDuringCreateModal/JoinModal: true→false`, `body pointer-events` após `Escape`: `none→auto`, reabertura `true`. `tsc`, `eslint`, `next build --webpack` e 14/14 specs UX01–UX03 verdes.                                             | —          |
| `UX06` | `02` | `2026-12-24` | `Concluído` | Tokens hardcoded `#bd0df2`/`purple-*`/`cyan-*` migrados para `primary`/`primary-foreground`/`secondary`/`--theme-glow`/`--theme-primary` em `GuildHeader`, `GuildRewardsCustomizationModule`, `GuildSettingsModal`, `CreateGuildModal`, `GuildRoster`, `GuildEmptyState` e `GuildMascotCompanion`; barra de XP migrada para `.themed-progress-track`/`.themed-progress-fill`; `.no-theme` aplicado nos cards de Modo de Jogo, abas e CTAs primários. Telemetria: `hardcodedPurpleCount`: `28→2` (`theme-ascendant`), `37→2` (`theme-medieval`), `37→2` (`theme-pixel`) — os 2 restantes são efeitos próprios de cosméticos Cyberpunk (`BannerFxOverlay` e mascote `808`); `xpBarUsesThemedClass: false→true`; `settingsQuestCardsParity: false→true`. `tsc`, `eslint`, `next build --webpack`, 34/34 specs M2 (`UX01`–`UX03`, `gamification`, `a4`, `custom-rules`) e `impeccable detect --json` (0 primários, 2 advisories pré-existentes `UX09`) verdes. Artifact: `fase02-antes-depois.md`. | —          |
| `UX07` | `02` | `2026-12-24` | `Concluído` | Cabeçalho do Armário ajustado para `xl:flex-row` + abas `whitespace-nowrap shrink-0` em linha única `4x1` no Desktop; raridades traduzidas para PT-BR (`RARITY_LABELS_PT`); CTA da aba Títulos unificado com `bg-primary text-primary-foreground`; fallback `onError` com iniciais adicionado nos 3 `<Image>` de `GuildRoster`; double-dots `🟢`/`⚪` e emoji `🏆` duplicado removidos; `getGuildLevelProgress` estendido (aditivo) e Hero exibindo progresso relativo do nível + total acumulado com `tabular-nums`. Telemetria: `wardrobeTabsSingleRowDesktop: false→true`, `englishRaritiesCount: 6→0`, `duplicateEmojis: true→false`, `brokenAvatarFallback: false→true`, `0` overflow. `tsc`, `eslint`, `next build --webpack` e 34/34 specs M2 verdes. Artifact: `fase02-antes-depois.md`. | —          |
| `UX08` | `03` | `2026-12-25` | `Concluído` | Alvos mobile elevados para `>= 44×44px` (`min-h-11` / `h-11 w-11`) e desktop `>= 32px` em `GuildHeader`, `GuildRewardsCustomizationModule`, `GuildRoster`, `GuildSwitcher`, `GuildSettingsModal`, `CreateGuildModal`, `JoinGuildModal`, `GuildEmptyState` e `dialog.tsx`; `DialogContent` com `w-[calc(100vw-1.5rem)] overscroll-contain`, fechar `44×44px` com `sr-only` `"Fechar"`; `GuildSettingsModal` em `grid-cols-1 sm:grid-cols-2`, réguas `1..6`, footer sticky mobile e Zona de Perigo em `<details>` fechado (`UX08-1A`); `JoinGuildModal` foca input apenas em `(pointer: fine)`. Telemetria Playwright "Depois" (`gamers_agent_db`, `delta = 0`): `mobileBelow44InMain: 20→0`, `desktopBelow32InMain: 8→0`, `settingsModal` margens `12px`/`12px`, `overscroll-behavior: contain`, fechar `44×44`, `dangerZoneDetailsOpen: false`, `modeCardsSingleColumn: true`, `hasStickyFooter: true`. `tsc`, `eslint`, `next build --webpack`, `21/21` specs e `impeccable detect --json` (`[]`) verdes. Artifact: `fase03-antes-depois.md`. | — |
| `UX09` | `03` | `2026-12-25` | `Concluído` | `GuildMascotCompanion` convertido para `<button type="button">` nativo quando `interactive`, `animate-bounce` removido de `Leaf`/`Crown` (0 advisories `impeccable`) e `role="status" aria-live="polite"` persistente; `@media (prefers-reduced-motion: reduce)` em `globals.css`; `role="alert"` em `leaveError` e `aria-live="polite"` em `Copiado!`; modal de confirmação para `Promover`/`Rebaixar` em `GuildRoster` (`UX09-1A`); foco no primeiro campo inválido em `GuildSettingsModal`. **[BY DESIGN · `2026-12-26`]** A pedido explícito do usuário, no Armário (`GuildRewardsCustomizationModule`) os 6 mascotes ficam estáticos (`animated={false}`, preview em PNG com `0` vídeos simultâneos no grid); quando equipados (topo de `/guild` e Dashboard), o `GuildMascotCompanion` mantém animação contínua (`animated={true}`, `preload="auto"`, vídeo `.webm` + `.animate-mascot-idle`/`.animate-mascot-shadow` e aura pulsante ativos), preservando `<button type="button">`, `aria-live`, `0` advisories `impeccable`, confirmação em Promover/Rebaixar e `prefers-reduced-motion` no parallax 3D e nas demais animações CSS. | — |
| `UX10` | `03` | `2026-12-25` | `Concluído` | `GuildStatusBanner` (`UX10-1A`, `role="status" aria-live="polite"`) criado e integrado ao Armário, Roster, Settings (`onSaved`) e Switcher; `transition-all` substituído por propriedades explícitas; `tabular-nums`, `"…"`, `name`/`autoComplete="off"`/`spellCheck={false}`, `toLocaleString("pt-BR")` e `toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })`; `env(safe-area-inset-bottom)` em `guild/page.tsx`; `group` + sombra combinada + `focus-visible:ring-primary` em `GuildSwitcher`; 4 `#bd0df2` residuais limpos em `GuildEmptyState`; residual `AcceptInviteButton.tsx` limpo (`transition-[...]`, `min-h-11`, `"…"`, `aria-hidden="true"`, `motion-reduce:animate-none`). `tsc`, `eslint`, `next build --webpack`, `21/21` specs e `impeccable detect --json` (`[]`) verdes. Artifact: `fase03-antes-depois.md`. | — |
| `UX11` | `03` | `2026-12-25` | `Concluído` | (`UX11-1A` executado): `sidebar.tsx` elevado de `text-[11px]` → `text-xs` (`12px`) e convertido de `<Link><Button>` para `<Button asChild><Link aria-current=...>` (eliminando os 9 `<a><button>` inválidos); `bottom-nav.tsx` elevado de `text-[10px]`/`text-[11px]` → `text-xs`, botão fechar `44×44px` com `aria-label`, `aria-expanded` e `aria-controls`; `layout/app-logo.tsx` com área de toque `>= 44×44px` na variante `compact` e `motion-reduce:animate-none`; `user-avatar.tsx` com fallback `onError` para `initials`. Telemetria Playwright "Depois": `mobileMicrotextBelow12pxCount: 13→0`, `nestedLinkButtonCount: 9→0`, `mobileLogoRect: 44×44px`. `tsc`, `eslint` e `next build --webpack` verdes. Artifact: `fase03-antes-depois.md`. | — |
|  `H3`  | `04` | `2026-12-26` | `Concluído` | `npx tsc --noEmit`: ok (0 erros). `npm run lint`: ok (0 erros, 1 warning pré-existente fora de M2 em `prisma/seed.ts:902:5`). `npx next build --webpack`: ok (exit 0, `26/26` páginas estáticas geradas). Suíte M2 oficial (`H3-1A`, 16 specs via `playwright.backend.config.ts` em `gamers_agent_db`): **`103 passed` (`5.4s`)**, 0 falhas, 0 pulados; snapshot das 8 tabelas Antes × Depois: **`delta = 0`** (`guilds: 3`, `guild_members: 5`, `users: 9`, `games: 98`, `pools: 19`, `pool_entries: 136`, `game_progress: 38`, `reviews: 4`). `impeccable detect --json` em `guild/page.tsx` e `src/components/guild`: `[]` (`exit 0`, 0 achados primários, 0 advisories). Captura Playwright final (`next start`, 4 temas × 2 viewports = 8 PNGs): `overflowHorizontal: false`, `heroNameCollision: false`, `hasHeadingSkip: false` (`H1→H2→H2→H3×6→H2`), `mobileBelow44Count: 0`, `desktopBelow32Count: 0`, `switcherTriggerCount: 1`, `wardrobeTabsSingleRowDesktop: true`, `wardrobeVideosCount: 0`, `nestedLinkButtonCount: 0`, `hardcodedPurpleClassesInMain: 0`; microtexto `0` em `cyberpunk`/`theme-ascendant`/`theme-medieval` (`2` a `11.52px` em `theme-pixel` pelo scale global da fonte pixel). Artifact: `fase04-homologacao-h3.md`. Tracker `MODULOS_E_AUDITORIA.md` atualizado (`H3-2A`). | Notas `M0`: scale `theme-pixel` (`11.52px`) e alinhamento global `--primary` ↔ `--theme-primary`. |

---

## Referências

- [`docs/audits/2026-12-24/audit-M2-guild-uiux-prompt-e-plano.pdf`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-24/audit-M2-guild-uiux-prompt-e-plano.pdf) _(versão editorial clicável — 12 páginas)_
- [`docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-23/audit-M2-guilds-multitenancy-prompt-e-plano.md) _(auditoria M2 backend/segurança/domínio concluída em `C1`–`H2`)_
- [`docs/audits/MODULOS_E_AUDITORIA.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/MODULOS_E_AUDITORIA.md)
- [`.agent/skills/impeccable/reference/project-calibration.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/.agent/skills/impeccable/reference/project-calibration.md)
- [`GEMINI.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/GEMINI.md)
