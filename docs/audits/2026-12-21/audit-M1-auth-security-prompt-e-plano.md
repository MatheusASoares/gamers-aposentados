# Plano Unificado de Correções — Módulo M1 (Auth, Usuários & Segurança de Acesso)

> **Projeto:** Gamers Aposentados  
> **Módulo:** `M1 — Autenticação, Usuários & Segurança de Acesso`  
> **Data:** 21 de Dezembro de 2026  
> **Formato:** Padrão Unificado (`18 achados acionáveis / 5 fases / 20 prompts individuais`)  
> **PDF Editorial:** [`audit-M1-auth-security-prompt-e-plano.pdf`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.pdf) *(25 páginas clicáveis — 1 prompt por página)*  
> **Fronteira M1 ↔ M7:** `setFavoriteGamesBase`, `setFavoriteGames` e `setFavoriteGamesOfYear` em [`src/app/lib/user-actions.ts`](file:///c:/Users/mathe/Desktop/gamers-aposentados/src/app/lib/user-actions.ts#L132-L248) **não fazem parte deste plano** e ficam sinalizadas para o módulo M7.

---

## Evidências da Validação Dinâmica (`2026-12-21`)

- **`npx tsc --noEmit`:** **PASSOU** (0 erros).
- **Suíte Playwright M1 (6 arquivos / 25 testes):** **14 passaram**, **8 falharam**, **3 não executaram (cascata `beforeAll`)**.
  - 100% dos testes unitários/puros passaram (`auth-rate-limiting.spec.ts` 6/6, schema de `change-password.spec.ts` 1/3, regras puras de `rbac-permissions.spec.ts` 3/4 e validações puras de `upload-sanitization.spec.ts` 4/6).
  - As falhas decorreram exclusivamente de infraestrutura local desligada durante a auditoria: PostgreSQL indisponível em `localhost:5434` (`PrismaClientInitializationError`) e servidor Next.js ausente/divergente na `baseURL` (`auth.spec.ts` e `POST /api/upload` retornando `404` em vez de `401`).

---

## Prioridade dos Achados

| Tier | Severidade | Qtd | IDs |
| :--- | :--- | :---: | :--- |
| **TIER S** | Crítica | 3 | `C1`, `C2`, `C3` |
| **TIER A** | Alta | 6 | `A1`, `A2`, `A3`, `A4`, `A5`, `UX01` |
| **TIER B** | Média | 6 | `M1`, `M2`, `M3`, `UX02`, `UX03`, `UX04` |
| **TIER C** | Baixa | 3 | `UX05`, `B1`, `B2` |
| **Homologação** | Fechamento | 2 | `H1`, `H2` |

> **Comece pela blindagem de autenticação:** `C1` elimina risco de *Pre-Account Takeover* no Google OAuth; na sequência, `C2` fecha o bypass de rate limit em `Credentials.authorize()` e `C3` elimina risco de *MIME spoofing* / SVG XSS em `/api/upload`.

---

## 0. Protocolo Comum (Válido para Todos os 20 Prompts)

- **01** Trabalhar exclusivamente em `c:\Users\mathe\Desktop\gamers-aposentados`. Ler apenas esta seção `0`, o item `[ID]` atual e os arquivos listados nele. Não fazer varredura global do repositório.
- **02** Primeira resposta **somente em leitura**: diagnóstico curto, escopo, dependências, testes e dúvidas que mudam a solução. Parar e aguardar **`"de acordo"`** antes de editar código.
- **03** Após aprovação, limitar a intervenção estritamente ao ID atual. Reproduzir o caso quando aplicável, corrigir a causa-raiz e manter teste de regressão. Evitar alterações paralelas em outros módulos.
- **04** Preservar `GEMINI.md`: PT-BR nas mensagens ao usuário, exceção de marca `#bd0df2`, Diretriz Responsiva Dual-Paradigm e Política Anti-Microtexto (`>= text-xs` / `12px`). Não alterar `setFavoriteGames*` (`user-actions.ts:132-248`, fronteira M1 ↔ M7).
- **05** Não executar comandos destrutivos, reset de banco ou migrations irreversíveis sem confirmação explícita. Se o schema mudar (`token_version`), validar com `npx prisma validate`.
- **06** Não invocar `browser_subagent` sem pedido explícito. Em tarefas de UI, validar responsividade desktop/mobile, toque, teclado, foco, contraste e labels via código/testes.
- **07** Ao concluir: apresentar antes/depois, arquivos afetados, testes realmente executados (`npx tsc --noEmit`, specs focados) e pendências. Registrar as evidências do ID na tabela **Registro de Execução** deste arquivo.
- **08** **Um chat limpo por ID.** Nunca avançar automaticamente para o próximo ID.

---

## Índice por Fase

### 01 — Proteção crítica (P0)
- **`C1`** (TIER S / Crítica) — Bloquear Pre-Account Takeover no Google OAuth
- **`C2`** (TIER S / Crítica) — Aplicar Rate Limiting dentro de `Credentials.authorize()`
- **`C3`** (TIER S / Crítica) — Endurecer `/api/upload` contra MIME Spoofing e `Content-Length`
- **`A1`** (TIER A / Alta) — Remover vazamento `DB error` em `updateProfileImage()` e limpar avatar antigo

### 02 — Sessão, validação & controle de acesso (P1)
- **`A2`** (TIER A / Alta) — Revogar sessões JWT via `token_version` e fail-closed em `hydrateTokenFromDatabase()`
- **`A3`** (TIER A / Alta) — Centralizar schemas Zod, unicidade case-insensitive de `username` e `P2002`
- **`A4`** (TIER A / Alta) — Tornar `isGuildMaster()` DB-first e restringir wildcard `@test.com`
- **`A5`** (TIER A / Alta) — Corrigir matcher de `proxy.ts`, fronteira em `auth.config.ts` e `callbackUrl`
- **`M1`** (TIER B / Média) — Equalizar timing em `Credentials.authorize()` e reduzir enumeração

### 03 — Interface, OAuth & acessibilidade (P2)
- **`UX01`** (TIER A / Alta) — Permitir que contas Google OAuth definam senha inicial no `SettingsModal`
- **`UX02`** (TIER B / Média) — Corrigir ciclo de vida, `try/catch` de upload, duplo `update()` e estado stale
- **`UX03`** (TIER B / Média) — Corrigir fluxo de `RegisterModal`, link morto e SVG quebrado no `LoginModal`
- **`UX04`** (TIER B / Média) — Corrigir acessibilidade (`htmlFor`/`id`, `aria-label`, `autoComplete`, `<Link>`) e `text-[11px]`
- **`UX05`** (TIER C / Baixa) — Padronizar mensagens e telas de autenticação 100% em PT-BR
- **`B2`** (TIER C / Baixa) — Substituir `#bd0df2` hardcoded por `theme-primary` no `SettingsModal`

### 04 — Arquitetura, observabilidade & testes (P3)
- **`M2`** (TIER B / Média) — Consolidar `handleSignOut`, alinhar `next-auth.d.ts` e limpar `UserMenu`
- **`B1`** (TIER C / Baixa) — Limpar `console.log` verbosos em produção e avaliar custo `bcrypt`
- **`M3`** (TIER B / Média) — Acoplar specs M1 às actions/schemas reais e cobrir lacunas

### 05 — Homologação e encerramento
- **`H1`** (Homologação) — Regressão automatizada completa do módulo M1
- **`H2`** (Homologação) — Revisão final de segurança, fronteira M1 ↔ M7 e fechamento do Tracker

---

## Fase 01 — Proteção crítica (P0)

### C1 · TIER S / Crítica — Bloquear Pre-Account Takeover no Google OAuth
- **Evidência:** O provedor `Google` habilita `allowDangerousEmailAccountLinking: true` enquanto `register()` cria contas locais sem verificar propriedade do e-mail (`emailVerified` permanece `null`). Um atacante pode pré-registrar o e-mail da vítima com senha própria e manter acesso após o login OAuth.
- **Arquivos:** `src/auth.ts:49-53`, `src/app/lib/actions.ts:18-65`, `prisma/schema.prisma:48`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 01 · C1 · Bloquear Pre-Account Takeover no Google OAuth
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item C1.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Remova allowDangerousEmailAccountLinking: true em src/auth.ts ou bloqueie vínculo automático com contas locais sem emailVerified. Garanta que nenhum usuário OAuth herde silenciosamente credenciais pré-criadas sem verificação.

Critério de aceite:
Tentar logar via Google com e-mail já registrado localmente sem verificação não vincula a senha local nem permite acesso dual. Rode npx tsc --noEmit e valide o fluxo.
Registre as evidências de C1 no plano unificado. Não avance para o próximo ID.
```

### C2 · TIER S / Crítica — Aplicar Rate Limiting dentro de `Credentials.authorize()`
- **Evidência:** O limite de tentativas por IP (`10/15min`) e e-mail (`5/15min`) existe apenas na Server Action `authenticate()`. Chamadas diretas a `POST /api/auth/callback/credentials` contornam 100% da proteção contra brute-force.
- **Arquivos:** `src/auth.ts:54-71`, `src/app/lib/actions.ts:68-87`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 01 · C2 · Aplicar Rate Limiting dentro de Credentials.authorize()
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item C2.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Aplique authRateLimiter (por IP e e-mail normalizado) dentro de Credentials.authorize() em src/auth.ts, evitando contagem duplicada quando acionado via authenticate(). Garanta comportamento seguro mesmo sem headers de proxy.

Critério de aceite:
Mais de 5 tentativas inválidas para o mesmo e-mail via callback direto de credentials são bloqueadas. Rode npx tsc --noEmit e tests/auth-rate-limiting.spec.ts.
Registre as evidências de C2 no plano unificado. Não avance para o próximo ID.
```

### C3 · TIER S / Crítica — Endurecer `/api/upload` contra MIME Spoofing e `Content-Length`
- **Evidência:** `file.type.startsWith("image/")` aceita `image/svg+xml`, `put()` recebe o `File` cru (herdando `Content-Type` do cliente) e `request.formData()` é lido antes de checar `Content-Length`.
- **Arquivos:** `src/app/api/upload/route.ts:24-58`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 01 · C3 · Endurecer /api/upload contra MIME Spoofing e Content-Length
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item C3.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Cheque Content-Length antes de request.formData(). Substitua startsWith("image/") por allowlist estrita (image/png, image/jpeg, image/webp, image/gif), derive extensão e contentType dos magic bytes no servidor e passe contentType explícito ao put() do Vercel Blob.

Critério de aceite:
SVG, MIME falsificado e payload acima do limite são rejeitados com 400/413 sem gravar blob. Rode npx tsc --noEmit e tests/upload-sanitization.spec.ts.
Registre as evidências de C3 no plano unificado. Não avance para o próximo ID.
```

### A1 · TIER A / Alta — Remover vazamento `DB error` em `updateProfileImage()` e limpar avatar antigo
- **Evidência:** `updateProfileImage()` retorna `DB error: ${msg}` diretamente ao cliente em caso de falha Prisma e nunca remove o blob de avatar anterior do Vercel Blob.
- **Arquivos:** `src/app/lib/user-actions.ts:27-38`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 01 · A1 · Remover vazamento DB error em updateProfileImage()
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item A1.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Substitua o retorno bruto `DB error: ${msg}` por mensagem genérica segura mantendo o log apenas no servidor. Após confirmar o update da imagem no Prisma, remova com segurança o blob antigo do Vercel Blob quando pertencer ao domínio do app.

Critério de aceite:
Erros internos de banco não expõem detalhes ao cliente e a troca de avatar não acumula blobs órfãos. Não altere setFavoriteGames* (fronteira M7). Rode npx tsc --noEmit.
Registre as evidências de A1 no plano unificado. Não avance para o próximo ID.
```

---

## Fase 02 — Sessão, validação & controle de acesso (P1)

### A2 · TIER A / Alta — Revogar sessões JWT via `token_version` e fail-closed em `hydrateTokenFromDatabase()`
- **Evidência:** Sessões JWT de 30 dias nunca são revogadas em `changePassword()`, só re-hidratam em `trigger === "update"` e `hydrateTokenFromDatabase()` retorna o token antigo quando o usuário não existe no banco (`fail-open`).
- **Arquivos:** `prisma/schema.prisma:45-93`, `src/auth.ts:29-46`, `src/lib/jwt-session-sync.ts:43-45`, `src/app/lib/user-actions.ts:120-125`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 02 · A2 · Revogar sessões JWT via token_version e fail-closed
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item A2.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Adicione token_version Int @default(0) em User, incremente em changePassword(), inclua token_version e lastSyncedAt no JWT com revalidação periódica e torne hydrateTokenFromDatabase() fail-closed quando dbUser inexistir ou token_version divergir.

Critério de aceite:
Após trocar senha ou deletar usuário no banco, JWTs antigos deixam de ser aceitos. Valide com npx prisma validate e npx tsc --noEmit.
Registre as evidências de A2 no plano unificado. Não avance para o próximo ID.
```

### A3 · TIER A / Alta — Centralizar schemas Zod, unicidade case-insensitive de `username` e `P2002`
- **Evidência:** Faltam `.max()`, regex de `username`, `.trim()` em `UpdateProfileSchema`, `.max(72)` para senhas bcrypt, checagem case-insensitive de `username` e tratamento de colisão `P2002`.
- **Arquivos:** `src/lib/auth-validation.ts` (novo), `src/app/lib/actions.ts:11-62`, `src/app/lib/user-actions.ts:12-77`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 02 · A3 · Centralizar schemas Zod e unicidade case-insensitive
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item A3.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Crie src/lib/auth-validation.ts com RegisterSchema, UpdateProfileSchema e ChangePasswordSchema (.trim(), limites máximos, regex ^[a-zA-Z0-9_.-]{3,30}$ e max(72) em senhas). Reutilize em actions.ts e user-actions.ts, cheque username com mode: "insensitive" e trate P2002.

Critério de aceite:
Usernames duplicados por caixa (Matheus/matheus), espaços e senhas >72 chars são rejeitados de forma consistente sem erro 500. Rode npx tsc --noEmit.
Registre as evidências de A3 no plano unificado. Não avance para o próximo ID.
```

### A4 · TIER A / Alta — Tornar `isGuildMaster()` DB-first e restringir wildcard `@test.com`
- **Evidência:** A lista `RANDOMIZER_PLAYER_EMAILS` sobrescreve um rebaixamento de `role` no banco, e `process.env.NODE_ENV !== "production"` libera `@test.com` em qualquer ambiente de staging/preview.
- **Arquivos:** `src/lib/permissions.ts:14-24`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 02 · A4 · Tornar isGuildMaster() DB-first
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item A4.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Faça isGuildMaster() respeitar role do banco como fonte autoritativa única (sem fallback por RANDOMIZER_PLAYER_EMAILS sobrepondo MEMBER) e restrinja qualquer exceção @test.com a NODE_ENV === "test". Alinhe apenas o teste afetado se necessário.

Critério de aceite:
Usuário com role MEMBER não vira GUILD_MASTER por e-mail hardcoded e @test.com falha em staging/dev/prod. Rode npx tsc --noEmit e tests/rbac-permissions.spec.ts.
Registre as evidências de A4 no plano unificado. Não avance para o próximo ID.
```

### A5 · TIER A / Alta — Corrigir matcher de `proxy.ts`, fronteira em `auth.config.ts` e `callbackUrl`
- **Evidência:** O matcher de `src/proxy.ts` isenta qualquer caminho terminado em extensão de mídia (ex.: `/api/.../*.png`), `auth.config.ts` usa `startsWith` sem fronteira de segmento e não sanitiza `callbackUrl`.
- **Arquivos:** `src/proxy.ts:9`, `src/auth.config.ts:10-28`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 02 · A5 · Corrigir matcher de proxy.ts e fronteira em auth.config.ts
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item A5.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Ajuste o matcher de src/proxy.ts para nunca isentar rotas /api/*. Em src/auth.config.ts, crie helper de fronteira de segmento para rotas públicas (/login, /register, /builds-lottery) e adicione sanitização de callbackUrl relativa (rejeitando // e URLs externas).

Critério de aceite:
/api/qualquer-coisa/x.png exige auth, /login-admin não é pública e callbackUrl externo é descartado. Rode npx tsc --noEmit.
Registre as evidências de A5 no plano unificado. Não avance para o próximo ID.
```

### M1 · TIER B / Média — Equalizar timing em `Credentials.authorize()` e reduzir enumeração
- **Evidência:** `authorize()` pula `bcrypt.compare` quando `!user || !user.password` (timing side-channel) e `register()` confirma diretamente se e-mail ou username já existem.
- **Arquivos:** `src/auth.ts:61-67`, `src/app/lib/actions.ts:46-48`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 02 · M1 · Equalizar timing em authorize() e reduzir enumeração
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item M1.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Execute bcrypt.compare contra um hash dummy válido quando usuário ou senha não existirem em Credentials.authorize(). Torne a mensagem de conflito em register() genérica e consistente.

Critério de aceite:
Login com e-mail inexistente, conta OAuth ou senha errada percorre custo bcrypt equivalente e retorna erro genérico. Rode npx tsc --noEmit.
Registre as evidências de M1 no plano unificado. Não avance para o próximo ID.
```

---

## Fase 03 — Interface, OAuth & acessibilidade (P2)

### UX01 · TIER A / Alta — Permitir que contas Google OAuth definam senha inicial no `SettingsModal`
- **Evidência:** O backend `changePassword()` aceita contas OAuth (`user.password === null`) definirem senha inicial sem `currentPassword`, mas o `SettingsModal` exige `currentPassword` obrigatoriamente.
- **Arquivos:** `src/components/auth/settings-modal.tsx:180-183, 444-456`, `src/app/lib/user-actions.ts:108-118`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 03 · UX01 · Suporte a senha inicial para contas Google OAuth
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item UX01.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Exponha flag booleana hasPassword (sem jamais retornar o hash) para o SettingsModal. Quando hasPassword === false, oculte/desobrigue o campo Senha Atual e exiba cópia clara de "Definir senha inicial".

Critério de aceite:
Conta Google sem senha consegue definir senha inicial pela UI; conta com senha continua obrigada a informar a senha atual. Rode npx tsc --noEmit e npm run lint.
Registre as evidências de UX01 no plano unificado. Não avance para o próximo ID.
```

### UX02 · TIER B / Média — Corrigir ciclo de vida, `try/catch` de upload, duplo `update()` e estado stale no `SettingsModal`
- **Evidência:** `revokeBlobUrl()` é chamado durante o render, `name`/`username` vêm da prop `user` stale, `fileInputRef.current.value` não reseta, `fetch("/api/upload")` não tem `try/catch` e há dois `await update()`.
- **Arquivos:** `src/components/auth/settings-modal.tsx:82-172`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 03 · UX02 · Corrigir ciclo de vida e rede no SettingsModal
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item UX02.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Mova revokeBlobUrl para useEffect/handlers (fora do render), inicialize campos a partir de session.user com fallback para prop user, resete e.target.value no input file, proteja fetch("/api/upload") com try/catch e cheque de JSON, e consolide em um único await update().

Critério de aceite:
Trocar avatar e perfil dispara apenas 1 update(), reselecionar o mesmo arquivo funciona e falha de rede exibe erro amigável. Rode npx tsc --noEmit e npm run lint.
Registre as evidências de UX02 no plano unificado. Não avance para o próximo ID.
```

### UX03 · TIER B / Média — Corrigir fluxo de `RegisterModal`, link morto e SVG quebrado no `LoginModal`
- **Evidência:** `register()` executa `redirect("/login")` abrupto dentro do modal, `login-modal.tsx:35` tem data URI quebrado `base64,...`, há link morto `<a href="#">Forgot Password?</a>` e erro com `h-4` sofre overflow.
- **Arquivos:** `src/components/auth/login-modal.tsx:35, 66-108`, `src/components/auth/register-modal.tsx:100`, `src/app/lib/actions.ts:64`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 03 · UX03 · Corrigir fluxo de modais de login e cadastro
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item UX03.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Ajuste o fluxo do RegisterModal para retornar sucesso sem redirect("/login") abrupto (trocando para LoginModal ou feedback). Remova o data URI SVG quebrado e o link morto "Forgot Password?" (ou sinalize como indisponível). Troque h-4 por min-h-[1.25rem] e limpe erros ao reabrir.

Critério de aceite:
Erros multi-linha não cortam, não há 404/data URI quebrado nem link morto, e cadastro via modal mantém contexto da página. Rode npx tsc --noEmit e npm run lint.
Registre as evidências de UX03 no plano unificado. Não avance para o próximo ID.
```

### UX04 · TIER B / Média — Corrigir acessibilidade e microtexto `text-[11px]`
- **Evidência:** `settings-modal.tsx` usa `text-[11px]` em 3 locais (viola `GEMINI.md`); modais omitem `htmlFor`/`id`, `aria-label` no toggle de senha e `type="button"`; forms usam `<a>` sem `next/link`, sem `autoComplete` e sem texto de loading.
- **Arquivos:** `src/components/auth/settings-modal.tsx:364, 438, 505`, `login-modal.tsx`, `register-modal.tsx`, `login-form.tsx`, `register-form.tsx`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 03 · UX04 · Corrigir acessibilidade e microtexto em Auth
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item UX04.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Troque todo text-[11px] por text-xs em settings-modal.tsx. Adicione htmlFor/id nos modais, aria-label no botão de mostrar/ocultar senha, type="button" em botões auxiliares, next/link, autoComplete apropriado e texto de loading durante isPending em LoginForm/RegisterForm.

Critério de aceite:
Zero classes text-[11px] em src/components/auth/*, todos os inputs têm label associado e navegação por teclado funciona. Rode npx tsc --noEmit e npm run lint.
Registre as evidências de UX04 no plano unificado. Não avance para o próximo ID.
```

### UX05 · TIER C / Baixa — Padronizar mensagens e telas de autenticação 100% em PT-BR
- **Evidência:** Strings de UI e erros alternam entre inglês (`"Invalid credentials."`, `"Username is already taken"`) e português (`"Configurações"`, `"Limite de uploads excedido."`).
- **Arquivos:** `src/components/auth/*`, `src/app/lib/actions.ts`, `src/app/lib/user-actions.ts`, `src/app/api/upload/route.ts`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 03 · UX05 · Padronizar Auth em PT-BR
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item UX05.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Padronize labels, títulos, botões e mensagens de erro/sucesso do módulo M1 em PT-BR natural, preservando eventuais asserções de texto nos testes do módulo (atualize o spec apenas se a string testada mudar).

Critério de aceite:
Todas as telas, modais e erros retornados ao usuário em M1 estão em PT-BR consistente. Rode npx tsc --noEmit e npm run lint.
Registre as evidências de UX05 no plano unificado. Não avance para o próximo ID.
```

### B2 · TIER C / Baixa — Substituir `#bd0df2` hardcoded por `theme-primary` no `SettingsModal`
- **Evidência:** Embora `#bd0df2` tenha exceção oficial de marca em `GEMINI.md`, o card de avatar usa `#bd0df2` hardcoded enquanto o restante do `SettingsModal` usa o token multi-tema `theme-primary`.
- **Arquivos:** `src/components/auth/settings-modal.tsx:356, 364`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 03 · B2 · Usar token theme-primary no SettingsModal
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item B2.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Substitua as cores #bd0df2/#d856ff hardcoded no card de avatar do SettingsModal pelas classes semânticas theme-primary (mantendo o visual padrão cyberpunk e adaptando-se aos demais temas).

Critério de aceite:
O modal respeita o tema ativo em todos os blocos sem regressão visual no tema Cyberpunk. Rode npx tsc --noEmit e npm run lint.
Registre as evidências de B2 no plano unificado. Não avance para o próximo ID.
```

---

## Fase 04 — Arquitetura, observabilidade & testes (P3)

### M2 · TIER B / Média — Consolidar `handleSignOut`, alinhar `next-auth.d.ts` e limpar `UserMenu`
- **Evidência:** `user-menu.tsx` cria server action inline e exibe `session.user.email` cru; `handleSignOut` fica isolado em `src/lib/actions.ts`; `next-auth.d.ts` declara `xp_points`/`level` que não são hidratados; `auth.config.ts:40` faz cast inseguro de `username`.
- **Arquivos:** `src/lib/actions.ts`, `src/app/lib/actions.ts`, `src/next-auth.d.ts`, `src/auth.config.ts:40`, `src/lib/jwt-session-sync.ts`, `src/components/auth/user-menu.tsx`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 04 · M2 · Consolidar handleSignOut e alinhar tipos JWT
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item M2.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Reutilize handleSignOut no UserMenu e exiba username/name em vez de email cru. Alinhe xp_points/level entre next-auth.d.ts, auth.config.ts e jwt-session-sync.ts (selecionar no DB ou remover claims não usados) e corrija o cast de token.username.

Critério de aceite:
Tipos de sessão refletem exatamente os claims populados, sem exposição desnecessária de e-mail na UI. Rode npx tsc --noEmit e npm run lint.
Registre as evidências de M2 no plano unificado. Não avance para o próximo ID.
```

### B1 · TIER C / Baixa — Limpar `console.log` verbosos em produção e avaliar custo `bcrypt`
- **Evidência:** `src/auth.ts:68` e `src/app/api/upload/route.ts:60` usam `console.log` não estruturado (incluindo URL de blob). O custo `bcrypt` está em `10`.
- **Arquivos:** `src/auth.ts:68`, `src/app/api/upload/route.ts:60`, `src/app/lib/actions.ts:50`, `src/app/lib/user-actions.ts:120`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 04 · B1 · Limpar logs em produção e ajustar custo bcrypt
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item B1.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Remova ou restrinja a NODE_ENV !== "production" os console.log verbosos de auth/upload (sem logar PII ou URLs sensíveis). Avalie e confirme comigo se elevamos BCRYPT_COST de 10 para 12 via constante compartilhada.

Critério de aceite:
Zero console.log ruidoso em produção nos caminhos de login e upload; custo bcrypt centralizado. Rode npx tsc --noEmit.
Registre as evidências de B1 no plano unificado. Não avance para o próximo ID.
```

### M3 · TIER B / Média — Acoplar specs M1 às actions/schemas reais e cobrir lacunas
- **Evidência:** `change-password.spec.ts` duplica schema local obsoleto; `auth-registration-guild-isolation.spec.ts` chama `prisma.user.create()` direto em vez de `register()`; faltam testes de bypass `authorize()`, MIME SVG, `hydrateTokenFromDatabase` fail-closed e `authorized`.
- **Arquivos:** `tests/change-password.spec.ts`, `tests/auth-registration-guild-isolation.spec.ts`, `tests/upload-sanitization.spec.ts`, `tests/auth-rate-limiting.spec.ts`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 04 · M3 · Acoplar specs M1 ao código real
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item M3.
Comece somente em leitura. Resuma o plano e as decisões necessárias. Pare e aguarde meu "de acordo" antes de executar.

Importe os schemas de src/lib/auth-validation.ts em change-password.spec.ts e adicione cobertura unitária/integração para: rate limit em authorize(), rejeição de SVG/MIME spoofado em /api/upload, hydrateTokenFromDatabase() fail-closed e fronteira de segmento em authorized.

Critério de aceite:
Specs não duplicam regras obsoletas e cobrem as regressões de segurança de C1–A5. Rode npx tsc --noEmit e os testes puros aplicáveis.
Registre as evidências de M3 no plano unificado. Não avance para o próximo ID.
```

---

## Fase 05 — Homologação e encerramento

### H1 · Homologação — Regressão automatizada completa do módulo M1
- **Evidência:** Na auditoria inicial, Postgres (`localhost:5434`) e o servidor Next.js estavam desligados, impedindo validar 11 dos 25 testes Playwright do M1.
- **Arquivos:** `tests/auth.spec.ts`, `tests/auth-rate-limiting.spec.ts`, `tests/auth-registration-guild-isolation.spec.ts`, `tests/change-password.spec.ts`, `tests/rbac-permissions.spec.ts`, `tests/upload-sanitization.spec.ts`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 05 · H1 · Regressão automatizada completa do M1
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item H1.
Comece somente em leitura. Confirme se PostgreSQL (localhost:5434) e servidor local estão ativos e aguarde meu "de acordo" antes de executar.

Rode npx prisma validate, npx tsc --noEmit, npm run lint e toda a suíte dos 6 specs Playwright do módulo M1 em ambiente de teste isolado. Reporte exatamente quantos passaram, falharam ou dependeram de infraestrutura.

Critério de aceite:
Zero erros de tipo/lint e 100% dos 6 specs do M1 passando (ou bloqueios de infra claramente documentados).
Registre as evidências de H1 no plano unificado. Não avance para o próximo ID.
```

### H2 · Homologação — Revisão final de segurança, fronteira M1 ↔ M7 e fechamento do Tracker
- **Evidência:** Fechamento formal do ciclo do módulo M1 garantindo que a fronteira M1 ↔ M7 (`setFavoriteGames*`) permaneceu intocada e que o manifesto reflete o estado real.
- **Arquivos:** `docs/audits/MODULOS_E_AUDITORIA.md`, `docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md`
- **Prompt para copiar:**
```text
Gamers Aposentados · Fase 05 · H2 · Fechamento e atualização do Tracker M1
Leia docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md, o protocolo comum e o item H2.
Comece somente em leitura. Confira no Registro de Execução se todos os IDs anteriores têm evidência e aguarde meu "de acordo".

Confirme que setFavoriteGamesBase, setFavoriteGames e setFavoriteGamesOfYear (user-actions.ts:132-248) não foram modificadas e mantenha-as registradas para o módulo M7. Atualize o status de M1 em docs/audits/MODULOS_E_AUDITORIA.md para "Auditado e corrigido" (ou liste pendências reais).

Critério de aceite:
Tracker e Registro de Execução estão consistentes com os commits e testes executados.
Registre as evidências de H2 no plano unificado. Fim do ciclo M1.
```

---

## Dependências entre as Correções

- **Autenticação & OAuth:** `C1` (account linking) e `C2` (rate limit no `authorize()`) devem ser concluídos antes de `M1` (timing dummy) e da homologação `H1`.
- **Upload & Avatar:** `C3` blinda `/api/upload` contra MIME spoofing/SVG; `A1` protege `updateProfileImage()` contra vazamento de erro e blobs órfãos.
- **Sessão & Validação:** `A2` (`token_version` + fail-closed) e `A3` (schemas Zod em `src/lib/auth-validation.ts`) servem de base para `UX01` (OAuth sem senha) e `M3` (specs acoplados).
- **Controle de Acesso & Proxy:** `A4` (`isGuildMaster()` DB-first) e `A5` (`proxy.ts` + `auth.config.ts`) podem ser feitos em paralelo aos itens de validação.
- **Modais, Settings & Consolidação:** `UX01` → `UX02` → `UX03` → `UX04` → `UX05` → `B2` evitam conflitos de edição em `settings-modal.tsx`. `M2` e `B1` fecham a limpeza antes de `H1` e `H2`.

---

## Registro de Execução

| ID | Data | Estado | Evidências e testes | Pendências |
| :---: | :---: | :---: | :--- | :--- |
| `C1` | 2026-12-21 | `Concluído` | Removido `allowDangerousEmailAccountLinking: true` e adicionado `callbacks.signIn` fail-closed em `src/auth.ts` com política pura em `src/lib/oauth-account-linking.ts`. `npx tsc --noEmit` (0 erros), `npx eslint src/auth.ts src/lib/oauth-account-linking.ts tests/oauth-account-linking.spec.ts` (0 erros), `npx playwright test tests/oauth-account-linking.spec.ts --reporter=list` (7/7 passaram). | Validação E2E/DB real de Google OAuth pendente para `H1`. Feedback visual de `?error=OAuthAccountNotLinked` mantido fora de `C1` (`UX03`/`UX05`). |
| `C2` | 2026-12-21 | `Concluído` | Criado `src/lib/credentials-rate-limit.ts` (`CredentialsRateLimitError` via `@auth/core/errors`, `enforceCredentialsRateLimit`, `authorizeCredentials`, `formatCredentialsRateLimitMessage`), adicionado `getClientIpFromHeaders()` com validação IPv4/IPv6 e fallback `"unknown"` em `src/lib/rate-limiter.ts`, integrado em `Credentials.authorize()` em `src/auth.ts` e removida contagem duplicada de `authenticate()` em `src/app/lib/actions.ts`. `npx tsc --noEmit` (0 erros), `npx eslint src/auth.ts src/app/lib/actions.ts src/lib/rate-limiter.ts src/lib/credentials-rate-limit.ts tests/auth-rate-limiting.spec.ts` (0 erros), `npx playwright test tests/auth-rate-limiting.spec.ts --reporter=list` (10/10 passaram). | Validação E2E/HTTP real de `POST /api/auth/callback/credentials` pendente para `H1`. Mensagens de rate limit em `authenticate()` mantidas em inglês até `UX05`. |
| `C3` | 2026-12-21 | `Concluído` | Endurecido `src/lib/file-validation.ts` (`MAX_UPLOAD_FILE_BYTES`, `MAX_UPLOAD_CONTENT_LENGTH_BYTES`, `ALLOWED_IMAGE_MIME_TYPES`, `isAllowedImageMimeType`, `detectImageFormatFromBytes`, `validateContentLengthHeader`, `validateUploadFile` com rejeição estrita de divergência MIME/magic bytes) e `src/app/api/upload/route.ts` (validação de `Content-Length` antes de `request.formData()` com `400`/`413`, allowlist estrita bloqueando SVG, extensão e `contentType` derivados exclusivamente dos magic bytes e `put()` recebendo `Buffer` + `contentType` explícito). Adicionados 3 testes de regressão em `tests/upload-sanitization.spec.ts`. `npx tsc --noEmit` (0 erros), `npx eslint src/lib/file-validation.ts src/app/api/upload/route.ts tests/upload-sanitization.spec.ts` (0 erros), `npx playwright test tests/upload-sanitization.spec.ts --reporter=list` (7/7 testes puros passaram; 2 testes HTTP/E2E falharam por servidor Next.js desligado em `localhost:3000`: `ECONNREFUSED`). | Validação HTTP/E2E real de `POST /api/upload` (401/400/413) pendente para `H1` com Next.js + PostgreSQL ativos. Limpeza de `console.log` em `/api/upload` mantida para `B1`. |
| `A1` | 2026-12-21 | `Concluído` | Criado helper puro `src/lib/profile-image.ts` (`isVercelBlobHost`, `isDeletableUserAvatarBlobUrl`, `shouldDeletePreviousAvatarBlob`, `updateUserProfileImage`) e atualizado `updateProfileImage()` em `src/app/lib/user-actions.ts` para remover o vazamento `DB error: ${msg}` (retornando mensagem genérica segura em PT-BR e logando detalhes apenas no servidor) e remover o blob antigo do Vercel Blob via `del()` (best-effort) somente após o `prisma.user.update()`, restrito a URLs HTTPS de `blob.vercel-storage.com` / `*.public.blob.vercel-storage.com` com pathname `/avatars/${userId}-*`. Adicionados 6 testes em `tests/profile-image-update.spec.ts`. `npx tsc --noEmit` (0 erros), `npx eslint src/lib/profile-image.ts src/app/lib/user-actions.ts tests/profile-image-update.spec.ts` (0 erros), `npx playwright test tests/profile-image-update.spec.ts --reporter=list` (6/6 passaram). Fronteira `setFavoriteGames*` (M7) confirmada intacta via `git diff`. | Validação integrada real com Vercel Blob (`BLOB_READ_WRITE_TOKEN`) e PostgreSQL pendente para `H1`. |
| `A2` | 2026-12-22 | `Concluído` | Aplicadas opções recomendadas **1A, 2A, 3A e 4A**: adicionado `token_version Int @default(0)` em `model User` (`prisma/schema.prisma`) e criada migration aditiva `prisma/migrations/20261222104500_add_user_token_version/migration.sql` (`ALTER TABLE "users" ADD COLUMN "token_version" INTEGER NOT NULL DEFAULT 0;`, sem aplicar no banco). Adicionados `token_version?: number` em `User`/`JWT` e `lastSyncedAt?: number` em `JWT` (`src/next-auth.d.ts`, sem expor em `Session["user"]`). Atualizado `src/auth.config.ts` (guard `token?.sub` em `session` e carimbo de `token_version`/`lastSyncedAt` no login em `jwt`). Refatorado `src/lib/jwt-session-sync.ts` (`JWT_SYNC_INTERVAL_MS = 5 * 60 * 1000`, `shouldSyncJwtWithDatabase()`, `hydrateTokenFromDatabase()` com DI opcional e retorno *fail-closed* `Promise<T | null>` quando `!sub`, `token_version` ausente/inválido/divergente, `!dbUser` ou erro de DB). Atualizado `src/auth.ts` para revalidar em `trigger === "update"` ou vencimento do intervalo e retornar `null` sem `!baseToken?.sub`. Atualizado `changePassword()` em `src/app/lib/user-actions.ts` com `token_version: { increment: 1 }` (fronteira `setFavoriteGames*` confirmada intacta via `git diff`). Atualizado `tests/item-2-1-jwt-privilege-escalation.spec.ts` para `T | null` e criado `tests/jwt-session-revocation.spec.ts` (9 testes). `npx prisma validate` (válido), `npx prisma generate` (Client v6.19.2 gerado), `npx tsc --noEmit` (0 erros), `npx eslint` nos 7 arquivos (0 erros/warnings), `npx playwright test tests/jwt-session-revocation.spec.ts tests/auth-session-claims-m2.spec.ts --reporter=list` (12/12 passaram), `npx playwright test tests/item-2-1-jwt-privilege-escalation.spec.ts -g "verificação estrutural" --reporter=list` (1/1 passou) e `tests/jwt-session-revocation.spec.ts` re-executado após ajuste de tipo (9/9 passaram). | Aplicação da migration aditiva nos bancos PostgreSQL (local/agent/prod) e validação E2E/DB real de revogação pós-troca de senha/exclusão de usuário pendentes para `H1`. Conforme Opção `4A`, `settings-modal.tsx` permaneceu inalterado. |
| `A3` | 2026-12-21 | `Concluído` | Criado `src/lib/auth-validation.ts` com `UsernameSchema` (regex `^[a-zA-Z0-9_.-]{3,30}$`, `.trim()`), `NameSchema`, `EmailSchema` (`.max(254)`), `PasswordSchema` (`.max(72)` + validação de 72 bytes UTF-8 para bcrypt), `RegisterSchema`, `UpdateProfileSchema`, `ChangePasswordSchema` (`currentPassword` opcional com `.max(256)` para contas OAuth/legadas) e helpers duck-typed para `P2002` (`isPrismaUniqueConstraintError`, `getPrismaUniqueConstraintFields`, `getUniqueConstraintConflictMessage`). Atualizados `src/app/lib/actions.ts` e `src/app/lib/user-actions.ts` para reutilizar os schemas, checar `username` com `mode: "insensitive"` e tratar `P2002`. Criado `tests/auth-validation.spec.ts` (7 testes). `npx tsc --noEmit` (0 erros), `npx eslint src/lib/auth-validation.ts src/app/lib/actions.ts src/app/lib/user-actions.ts tests/auth-validation.spec.ts` (0 erros), `npx playwright test tests/auth-validation.spec.ts --reporter=list` (7/7 passaram). Fronteira `setFavoriteGames*` (M7) confirmada intacta via `git diff`. | Validação integrada com PostgreSQL para colisão case-insensitive/`P2002` pendente para `H1`; mensagens de conflito em inglês mantidas até `UX05`. |
| `A4` | 2026-12-21 | `Concluído` | Removido fallback por `RANDOMIZER_PLAYER_EMAILS` e wildcard `@test.com` de `isGuildMaster()` em `src/lib/permissions.ts`, tornando-a 100% DB-first (`user?.role === "GUILD_MASTER"`). Atualizado e expandido `tests/rbac-permissions.spec.ts` para validar que `role: "MEMBER"` ou ausência de `role` nunca concedem `GUILD_MASTER` mesmo para e-mails hardcoded, e que `@test.com` é rejeitado em `production`, `staging`, `development`, `test` e `undefined`. `npx tsc --noEmit` (0 erros), `npx eslint src/lib/permissions.ts tests/rbac-permissions.spec.ts` (0 erros), `npx playwright test tests/rbac-permissions.spec.ts --reporter=list` (4/4 passaram, incluindo o teste de banco). | Usos legados de `RANDOMIZER_PLAYER_EMAILS`/`@test.com` em módulos fora de M1 (`src/lib/randomizer-players.ts`, `src/app/lib/pool-actions.ts`, `src/components/game/RandomizerClient.tsx`) permanecem fora do escopo de `A4`. |
| `A5` | 2026-12-22 | `Concluído` | Aplicadas opções **1A, 2A e 3A**: atualizado `config.matcher` em `src/proxy.ts` com array estático `["/api/:path*", "/((?!_next/static(?:/\|$)\|_next/image(?:/\|$)\|favicon\\.ico$\|site\\.webmanifest$\|.*\\.(?:svg\|png\|jpg\|jpeg\|gif\|webp\|ico\|webmanifest\|webm\|mp4)$).*)"]` para nunca isentar rotas `/api/*` (inclusive com extensão de mídia). Em `src/auth.config.ts` (100% Edge-compatible, sem tocar em `session`/`jwt`), adicionados helpers puros exportados `matchesRoutePrefix`, `sanitizeCallbackUrl` (rejeita `//`, `\`, URLs externas e caracteres de controle) e `resolveSafeRedirectUrl`; `callbacks.authorized` passou a usar fronteira de segmento (`/login`, `/register`, `/builds-lottery`, `/api`, `/api/auth`), redirecionar páginas protegidas para `/login?callbackUrl=<relativo-seguro>`, limpar `callbackUrl` externo/inválido em `/login` e `/register` e redirecionar usuários logados com segurança; adicionado `callbacks.redirect`. Criado `tests/auth-proxy-boundaries.spec.ts` (5 testes, extraindo `config.matcher` via AST TS para evitar erro ESM de `next-auth`). `npx tsc --noEmit` (0 erros), `npx eslint src/proxy.ts src/auth.config.ts tests/auth-proxy-boundaries.spec.ts` (0 erros/warnings), `npx playwright test tests/auth-proxy-boundaries.spec.ts tests/auth-session-claims-m2.spec.ts --reporter=list` (8/8 passaram). `src/app/lib/user-actions.ts` não foi alterado em `A5` (fronteira M1 ↔ M7 intacta). | Validação E2E/HTTP real com servidor Next.js ativo (`/api/qualquer-coisa/x.png`, `/login-admin` e `callbackUrl` externo) pendente para `H1`. |
| `M1` | 2026-12-21 | `Concluído` | Exportado `DUMMY_BCRYPT_HASH` (custo 10, 60 chars) em `src/lib/credentials-rate-limit.ts` e equalizado `authorizeCredentials()` para sempre executar `verifyPassword(password, user?.password ?? DUMMY_BCRYPT_HASH)` quando o schema Zod é válido (retornando `user` apenas se `user && user.password && passwordsMatch`). Exportado `REGISTER_CONFLICT_ERROR_MESSAGE` (`"Unable to complete registration with the provided details."`) em `src/lib/auth-validation.ts`, usado em `getUniqueConstraintConflictMessage(..., "register")` e em `register()` (`src/app/lib/actions.ts`), que agora também executa `await bcrypt.compare(password, DUMMY_BCRYPT_HASH)` no branch `if (existingUser)`. Atualizados `tests/auth-rate-limiting.spec.ts` e `tests/auth-validation.spec.ts` e criado `tests/auth-timing-enumeration.spec.ts` (5 testes). `npx tsc --noEmit` (0 erros), `npx eslint` nos 6 arquivos (0 erros), `npx playwright test tests/auth-rate-limiting.spec.ts tests/auth-validation.spec.ts tests/auth-timing-enumeration.spec.ts --reporter=list` (22/22 passaram). `src/app/lib/user-actions.ts` não foi modificado (fronteira M1 ↔ M7 intacta). | Validação integrada/E2E de login/cadastro com PostgreSQL e Next.js pendente para `H1`; tradução PT-BR da mensagem genérica de conflito em `register()` pendente para `UX05`. |
| `UX01` | 2026-12-22 | `Concluído` | Aplicadas recomendações **1A e 2A**: exposta flag booleana `hasPassword?: boolean` (sem jamais retornar/copiar o hash) em `src/next-auth.d.ts`, `src/types/api.ts`, `src/auth.config.ts` (helper `resolveUserHasPassword`, narrowing booleano em `jwt`/`session`), `src/auth.ts` (`Credentials.authorize()` remove `password` e retorna `hasPassword: Boolean(password)`) e `src/lib/jwt-session-sync.ts` (`defaultFindUserById` mapeia `hasPassword: Boolean(password)` descartando `password`). Criado helper puro `src/lib/settings-password-submit.ts` (`resolveHasPassword` fail-safe `true`, `submitPasswordChange` com validação de mínimo 6 chars/72 bytes UTF-8 e omissão de `currentPassword` quando `hasPassword === false`). Atualizado `src/components/auth/settings-modal.tsx` para ocultar/desobrigar `#current-password`, exibir cópia PT-BR `"Definir senha inicial"` / `"Senha Inicial"` / `"Definir Senha Inicial"` quando `hasPassword === false`, e atualizar `hasPasswordOverride` localmente após sucesso sem chamar `update()` (preservando `token_version` de `A2`). Criado `tests/settings-modal-password.spec.ts` (6 testes). `npx tsc --noEmit` (0 erros), `npx eslint` nos 8 arquivos tocados (0 erros/warnings), `npm run lint` (0 erros, 1 warning pré-existente em `prisma/seed.ts:902`), `npx playwright test tests/settings-modal-password.spec.ts tests/settings-modal-profile.spec.ts tests/auth-session-claims-m2.spec.ts tests/jwt-session-revocation.spec.ts tests/auth-accessibility.spec.ts tests/auth-ptbr-localization.spec.ts --reporter=list` (34/34 passaram). `src/app/lib/user-actions.ts` não foi alterado em `UX01` (fronteira M1 ↔ M7 intacta). | Validação E2E/browser real do fluxo de conta Google OAuth definindo senha inicial com PostgreSQL e Next.js ativos pendente para `H1`. |
| `UX02` | 2026-12-21 | `Concluído` | Criado helper puro `src/lib/settings-profile-submit.ts` (`resolveProfileFormValues` priorizando `session.user` com fallback para prop `user`, e `submitProfileChanges` com `try/catch` de rede/JSON em `/api/upload`, validação de `data.url`, sincronização de sessão única em sucesso `{ name, username, image? }` e em falha parcial `{ image }`). Atualizado `src/components/auth/settings-modal.tsx` (`revokeBlobUrl` movido para escopo de módulo e cleanup em `useEffect([previewUrl])`, removido `previewUrlRef`, reset de `e.target.value` no input file e limpeza no fechamento do modal). Criado `tests/settings-modal-profile.spec.ts` (7 testes). `npx tsc --noEmit` (0 erros), `npx eslint` nos 3 arquivos (0 erros), `npm run lint` (0 erros, 1 warning pré-existente em `prisma/seed.ts:902`), `npx playwright test tests/settings-modal-profile.spec.ts --reporter=list` (7/7 passaram). `src/app/lib/user-actions.ts` não foi alterado em `UX02`. | Validação E2E/browser real do modal (troca de avatar, reseleção de arquivo e falha de rede) pendente para `H1`. Aba Segurança (`UX01`), `text-[11px]` (`UX04`) e `#bd0df2` (`B2`) permanecem nos respectivos IDs. |
| `UX03` | 2026-12-22 | `Concluído` | Aplicadas opções **1A, 2A e 3A**: exportados `REGISTER_SUCCESS_MESSAGE`, `RegisterActionState` e `INITIAL_REGISTER_STATE` em `src/lib/auth-validation.ts`. Refatorado `register()` em `src/app/lib/actions.ts` para retornar `{ status: "success" \| "error", message }` sem `redirect("/login")` abrupto (removido import de `redirect`). Em `src/components/auth/login-modal.tsx`: removidos data URI SVG quebrado `data:image/svg+xml;base64,...` e link morto `<a href="#">Esqueceu a senha?</a>`, trocado `h-4` por `min-h-[1.25rem]` com `role="alert"`, adicionado banner `notice` (`role="status"`), e extraído `LoginModalForm` renderizado somente quando `open === true` (limpando erros, senha visível e inputs ao reabrir). Em `src/components/auth/register-modal.tsx`: extraído `RegisterModalForm` (reset ao reabrir), trocado `h-4` por `min-h-[1.25rem]` com `role="alert"`/`role="status"`, e acionado `onRegistrationSuccess(state.message)` (ou `onSwitchToLogin()`) via `handledSuccessRef` ao concluir cadastro mantendo o contexto da página. Conectados `loginNotice` e `onRegistrationSuccess` (com limpeza ao fechar/alternar) em `src/components/layout/auth-buttons.tsx` e `src/components/builds-lottery/BuildsLotteryClient.tsx`. Em `src/components/auth/register-form.tsx` e `src/components/auth/login-form.tsx`: trocado `h-8` por `min-h-[1.25rem]` com `role="alert"`/`role="status"`, mantendo `router.push("/login")` na rota dedicada `/register`. Criado `tests/auth-modals-ux03.spec.ts` (5 testes). `npx tsc --noEmit` (0 erros), `npx eslint` nos 9 arquivos tocados (0 erros/warnings), `npm run lint` (0 erros, 1 warning pré-existente em `prisma/seed.ts:902`), `npx playwright test tests/auth-modals-ux03.spec.ts tests/auth-accessibility.spec.ts tests/auth-ptbr-localization.spec.ts tests/auth-timing-enumeration.spec.ts tests/auth-validation.spec.ts --reporter=list` (28/28 passaram). `src/app/lib/user-actions.ts` não foi alterado em `UX03` (fronteira M1 ↔ M7 intacta). | Validação E2E/navegador real dos modais de login/cadastro (cadastro mantendo contexto da página, banner de sucesso, reset ao reabrir e erros multi-linha) pendente para `H1`. |
| `UX04` | 2026-12-21 | `Concluído` | Removidas as 3 ocorrências de `text-[11px]` em `src/components/auth/settings-modal.tsx` (substituídas por `text-xs`, preservando `#bd0df2` para `B2`). Adicionados `autoComplete` nos 4 inputs, `e.preventDefault()` + ring de foco no trigger de avatar, `aria-pressed` + `aria-hidden="true"` nos toggles de senha, `role`/`aria-live` nos banners de feedback e `aria-hidden`/`tabIndex={-1}` no `<input type="file">`. Em `login-modal.tsx` e `register-modal.tsx`: IDs/labels prefixados (`login-modal-*`, `register-modal-*`), `autoComplete`, `type="submit"` e `type="button"` explícitos, `aria-label`/`aria-pressed` no toggle de senha do `LoginModal`, foco visível e `aria-hidden="true"` nos SVGs. Em `login-form.tsx` e `register-form.tsx`: `next/link`, `autoComplete`, `aria-hidden="true"` nos SVGs e texto de loading durante `isPending` (mantido em inglês até `UX05`). Criado `tests/auth-accessibility.spec.ts` (5 testes). `npx tsc --noEmit` (0 erros), `npx eslint` nos 6 arquivos (0 erros/warnings), `npm run lint` (0 erros, 1 warning pré-existente em `prisma/seed.ts:902`), `npx playwright test tests/auth-accessibility.spec.ts --reporter=list` (5/5 passaram). `src/app/lib/user-actions.ts` não foi alterado em `UX04` (fronteira M1 ↔ M7 intacta). | Validação visual/teclado em navegador real pendente para `H1`. `UX01`, `UX03`, `UX05` e `B2` permanecem nos respectivos IDs. |
| `UX05` | 2026-12-22 | `Concluído` | Padronizadas telas, modais, Server Actions, rota `/api/upload` e helpers do M1 para PT-BR (opções `1A` e `2A`): `src/lib/auth-validation.ts` (`REGISTER_CONFLICT_ERROR_MESSAGE` genérica em PT-BR e `USERNAME_TAKEN_ERROR_MESSAGE`), `src/lib/credentials-rate-limit.ts` (`formatCredentialsRateLimitMessage`), `src/app/lib/actions.ts`, `src/app/lib/user-actions.ts` (somente linhas M1; fronteira `setFavoriteGames*` confirmada intacta via `git diff`), `src/app/api/upload/route.ts` (`"Não autorizado."`), `login-form.tsx`, `register-form.tsx`, `login-modal.tsx` (`"Entrar na Aventura"`, mantendo compatibilidade com `tests/auth.spec.ts`), `register-modal.tsx`, `settings-modal.tsx` (`"Nome de Usuário (@handle)"` e placeholder `"seu_usuario"`) e `user-menu.tsx`. Atualizados apenas os specs M1 (`auth-rate-limiting.spec.ts`, `auth-validation.spec.ts`, `auth-timing-enumeration.spec.ts`, `change-password.spec.ts`, `upload-sanitization.spec.ts`) e criado `tests/auth-ptbr-localization.spec.ts` (3 testes). `npx tsc --noEmit` (0 erros), `npx eslint` nos arquivos tocados (0 erros), `npm run lint` (0 erros, 1 warning pré-existente em `prisma/seed.ts:902`), `npx playwright test` nos 5 specs puros M1 (30/30 passaram: 27/27 + 3/3 após ajustar `tests/auth-ptbr-localization.spec.ts` para checar retorno `error:` sem casar `console.error`). | Execução E2E real de `tests/auth.spec.ts`, `tests/change-password.spec.ts` e `tests/upload-sanitization.spec.ts` com Next.js + PostgreSQL ativos pendente para `H1`. Conforme Opção `1A`, 18 specs E2E fora de M1 (`accessibility-labels.spec.ts`, `ai-hltb-batch.spec.ts`, `api-pools-draw.spec.ts`, `blob-cleanup-memory.spec.ts`, `dashboard-profile-query.spec.ts`, `edit-review-sync.spec.ts`, `game-autocomplete-guard.spec.ts`, `join-quest-suggested.spec.ts`, `notice-board-mural-fixes.spec.ts`, `pools-api-security.spec.ts`, `profile.spec.ts`, `quest-eligibility.spec.ts`, `randomizer-igdb-id.spec.ts`, `randomizer.spec.ts`, `resume-dropped-quest.spec.ts`, `review-upload-parallel.spec.ts`, `reviews.spec.ts`, `security-backfill.spec.ts`) mantêm seletores em inglês de `/login` e `/register` (`Email`, `Password`, `Username`, `Log in`, `Register`) para atualização quando seus módulos/suítes forem executados. `UX01`, `UX03`, `B2` e `M2` permanecem nos respectivos IDs. |
| `B2` | 2026-12-22 | `Concluído` | Aplicada **Opção A** em `src/components/auth/settings-modal.tsx`: badge de nível (L309) migrado para `border-[rgba(var(--theme-primary-rgb),0.4)] bg-[rgba(var(--theme-primary-rgb),0.15)] text-theme-primary` e botão `"Alterar Foto de Perfil"` (L320) migrado para `text-theme-primary hover:brightness-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] rounded-sm transition-[color,filter]`, removendo `#bd0df2`/`#d856ff` hardcoded sem tocar em `src/app/globals.css`. Adicionado teste de regressão `SettingsModal Theme Tokens (B2)` em `tests/auth-accessibility.spec.ts`. `npx tsc --noEmit` (0 erros), `npx eslint src/components/auth/settings-modal.tsx tests/auth-accessibility.spec.ts` (0 erros/warnings), `npm run lint` (0 erros, 1 warning pré-existente em `prisma/seed.ts:902`), `npx playwright test tests/auth-accessibility.spec.ts tests/auth-ptbr-localization.spec.ts --reporter=list` (9/9 passaram). `src/app/lib/user-actions.ts` e `src/app/globals.css` não foram modificados. | Validação visual nos 5 temas em navegador real pendente para `H1`. Conforme Opção A aprovada, `src/app/globals.css` permaneceu intacto (modificadores `theme-primary/*` pré-existentes fora do card de avatar ficam fora do escopo de `B2`). |
| `M2` | 2026-12-22 | `Concluído` | Aplicadas opções **1A, 2A e 3**: consolidado `handleSignOut` em `src/app/lib/actions.ts`, atualizado import em `src/components/layout/sidebar.tsx` e removido `src/lib/actions.ts`. Atualizado `src/components/auth/user-menu.tsx` para reutilizar `handleSignOut`, adicionar `type="submit"` e exibir `@username` → `name` → `"Usuário"` sem expor `session.user.email`. Alinhados `xp_points` e `level` entre `src/next-auth.d.ts`, `src/auth.config.ts` (`jwt` e `session` com narrowing seguro em runtime, removendo casts inseguros como `token.username as string`) e `src/lib/jwt-session-sync.ts` (`SyncableJwtToken.role` estreitado para `"GUILD_MASTER" | "MEMBER"`, `select` e hidratação de `xp_points`/`level`). Criado `tests/auth-session-claims-m2.spec.ts` (3 testes). `npx tsc --noEmit` (0 erros), `npx eslint` nos 7 arquivos M2 (0 erros/warnings), `npm run lint` (0 erros, 1 warning pré-existente em `prisma/seed.ts:902`), `npx playwright test tests/auth-session-claims-m2.spec.ts --reporter=list` (3/3 passaram), `npx playwright test tests/item-2-1-jwt-privilege-escalation.spec.ts -g "verificação estrutural" --reporter=list` (1/1 passou). `src/app/lib/user-actions.ts` não foi alterado em `M2` (fronteira M1 ↔ M7 intacta). | Validação integrada de `hydrateTokenFromDatabase()` com PostgreSQL e exibição real do nível no `SettingsModal` pendente para `H1`. `B1` e `M3` permanecem nos respectivos IDs. |
| `B1` | 2026-12-22 | `Concluído` | Aplicadas opções **1A e 2A**: exportada constante `BCRYPT_COST = 12` em `src/lib/auth-validation.ts` e aplicada em `register()` (`src/app/lib/actions.ts`) e `changePassword()` (`src/app/lib/user-actions.ts`, fronteira `setFavoriteGames*` confirmada intacta via `git diff`). Atualizado `DUMMY_BCRYPT_HASH` em `src/lib/credentials-rate-limit.ts` para hash bcrypt real de custo 12 (`$2b$12$...`, preservando equalização de timing de `M1`). Removidos os 2 `console.log` verbosos em `src/lib/credentials-rate-limit.ts` (`"Invalid credentials"`) e `src/app/api/upload/route.ts` (`"[/api/upload] Success, blob URL:"`), mantendo apenas `console.error` para falhas reais. Atualizado teste 4 e adicionados testes 6 e 7 em `tests/auth-timing-enumeration.spec.ts` (regressão de ausência de `console.log`, alinhamento de `BCRYPT_COST`/`DUMMY_BCRYPT_HASH` e proteção contra custo hardcoded `10`). `npx tsc --noEmit` (0 erros), `npx eslint` nos 6 arquivos (0 erros/warnings), `npx playwright test tests/auth-timing-enumeration.spec.ts tests/auth-rate-limiting.spec.ts tests/auth-validation.spec.ts --reporter=list` (24/24 passaram; compare custo 12 em 296ms). | Validação integrada/E2E de login, cadastro e upload com PostgreSQL e Next.js pendente para `H1`. `M3`, `H1` e `H2` permanecem nos respectivos IDs. |
| `M3` | 2026-12-22 | `Concluído` | Aplicadas opções **1A, 2A e 3A**: extraídos helpers puros com DI `src/lib/register-user.ts` (`registerUserAccount`, `REGISTER_RATE_LIMIT`, `REGISTER_RATE_LIMIT_WINDOW_SECONDS`) e `src/lib/upload-handler.ts` (`handleUploadRequest`, `UPLOAD_RATE_LIMIT`, `UPLOAD_RATE_LIMIT_WINDOW_SECONDS`); `src/app/lib/actions.ts` (`register()`) e `src/app/api/upload/route.ts` (`POST`) tornaram-se wrappers finos preservando integralmente segurança, `BCRYPT_COST`, `DUMMY_BCRYPT_HASH`, PT-BR e ausência de `console.log`. Acoplado `tests/change-password.spec.ts` a `src/lib/auth-validation.ts` (`ChangePasswordSchema`, `RegisterSchema`, `UpdateProfileSchema`, `BCRYPT_COST`, `PASSWORD_MAX_LENGTH`, `CURRENT_PASSWORD_MAX_LENGTH`) + invariante estrutural de `changePassword()`. Acoplado `tests/auth-registration-guild-isolation.spec.ts` a `registerUserAccount()` (6 testes puros + testes de DB com colisão case-insensitive de `username`). Adicionados testes de acoplamento em `tests/auth-rate-limiting.spec.ts` (11º teste: `Credentials.authorize()` → `authorizeCredentials` + `authRateLimiter` sem dupla contagem em `authenticate()`), testes puros do handler `/api/upload` e casos E2E de SVG/MIME spoofado em `tests/upload-sanitization.spec.ts`, e edge cases `/api/auth2` e `/login-admin?tab=security` em `tests/auth-proxy-boundaries.spec.ts`. Sincronizados `tests/auth-modals-ux03.spec.ts`, `tests/auth-timing-enumeration.spec.ts` e `tests/auth-ptbr-localization.spec.ts`. Verificação: `git diff -- src/app/lib/user-actions.ts` (fronteira `setFavoriteGames*` intacta), `npx tsc --noEmit` (0 erros), `npx eslint` nos 12 arquivos criados/editados (0 erros/warnings) e **87/87 testes puros M1 passaram** (63/63 nos 10 specs puros + 1/1 `item-2-1` + 3/3 `rbac-permissions` + 2/2 `change-password` + 6/6 `auth-registration-guild-isolation` + 12/12 `upload-sanitization`). | Execução dos testes E2E/integrados dependentes de PostgreSQL (`localhost:5434`) e servidor Next.js ativo (`change-password`, `auth-registration-guild-isolation` DB, `upload-sanitization` HTTP/SVG/MIME spoofado e `rbac-permissions` DB) pendente para `H1`. `H1` e `H2` permanecem pendentes. |
| `H1` | 2026-12-22 | `Concluído` | Validações estáticas: `npx prisma validate` (válido), `npx tsc --noEmit` (0 erros) e `npm run lint` (0 erros, 1 warning pré-existente em `prisma/seed.ts:902`). Ambiente isolado (Opções `1A`/`2A`): `postgres_agent` (`localhost:5435/gamers_agent_db`, `.env.agent`) sincronizado via `npx prisma db push --skip-generate`; banco principal `localhost:5434/gamers_aposentados` preservado intacto (`token_version_exists: false`). `next dev` iniciado no mesmo processo fora do sandbox (Turbopack exige criação de junction point do `@prisma/client`, bloqueado no sandbox Windows por `os error 5`). Duas regressões de teste detectadas e corrigidas em `H1`: (1) `tests/auth-registration-guild-isolation.spec.ts` (teste 2 buscava/limpava `pilotA_`/`pilotB_` em caixa mista após normalização lowercase de `registerUserAccount()`, corrigido com `normalizedEmails` + limpeza das 2 linhas residuais em `gamers_agent_db`); (2) `tests/upload-sanitization.spec.ts:121` alinhado ao `401 { error: "Unauthorized" }` retornado pelo proxy `src/auth.config.ts:129` antes de `/api/upload` (mantendo `"Não autorizado."` no teste unitário de `handleUploadRequest` na linha 448). **6 specs obrigatórios de `H1`: 45/45 passaram (100%, 0 falhas, 0 bloqueios de infra, 19.7s)** — `auth.spec.ts` (`2/2`), `auth-rate-limiting.spec.ts` (`11/11`), `auth-registration-guild-isolation.spec.ts` (`10/10`), `change-password.spec.ts` (`4/4`), `rbac-permissions.spec.ts` (`4/4`), `upload-sanitization.spec.ts` (`14/14`). **12 specs complementares puros de M1 (`C1`–`M3`): 71/71 passaram (100%, 5.7s)** — `auth-accessibility.spec.ts` (`6/6`), `auth-modals-ux03.spec.ts` (`5/5`), `auth-proxy-boundaries.spec.ts` (`5/5`), `auth-ptbr-localization.spec.ts` (`3/3`), `auth-session-claims-m2.spec.ts` (`3/3`), `auth-timing-enumeration.spec.ts` (`7/7`), `auth-validation.spec.ts` (`7/7`), `jwt-session-revocation.spec.ts` (`9/9`), `oauth-account-linking.spec.ts` (`7/7`), `profile-image-update.spec.ts` (`6/6`), `settings-modal-password.spec.ts` (`6/6`), `settings-modal-profile.spec.ts` (`7/7`). **Total consolidado M1: 116/116 testes passando.** | Aplicar migration aditiva `prisma/migrations/20261222104500_add_user_token_version/migration.sql` (`npx prisma migrate deploy`) nos bancos principal (`localhost:5434`) e de produção. Fluxos dependentes de provedores externos reais (Google OAuth end-to-end e deleção real de blob no Vercel Blob via `BLOB_READ_WRITE_TOKEN`) não são exercitados em ambiente offline isolado (cobertos por testes puros/DI em `oauth-account-linking.spec.ts` e `profile-image-update.spec.ts`). `H2` permanece `Pendente`. |
| `H2` | 2026-12-22 | `Concluído` | Conferidos 19/19 IDs anteriores (`C1`–`H1`) com evidências registradas (`H1`: `npx prisma validate`, `npx tsc --noEmit`, `npm run lint` com 0 erros e **116/116 testes M1 passando**). Confirmado via `git diff -U0 src/app/lib/user-actions.ts` que o último hunk termina em `changePassword()` (L144) e que `setFavoriteGamesBase`, `setFavoriteGames` e `setFavoriteGamesOfYear` (L153–266, originalmente L132–248) permaneceram **não modificadas** e registradas para `M7`. Validado `npm run build` (`0` erros, 26/26 páginas + Proxy compilados). Aplicada migration aditiva `prisma/migrations/20261222104500_add_user_token_version/migration.sql` via `npx prisma migrate deploy` em produção (`neondb`, com `GUILD_MASTER: 2` / `MEMBER: 7` confirmados, `up to date`) e no banco local principal (`localhost:5434/gamers_aposentados`, histórico sincronizado, `up to date`). Atualizado `docs/audits/MODULOS_E_AUDITORIA.md` (status `Auditado e corrigido`, data `2026-12-22`, inventário atualizado e fronteira M1 ↔ M7 explicitada em `M1` e `M7`). **Fim do ciclo M1.** | (1) Realizar commit seletivo das alterações de `C1`–`H2` (working tree atual sem commit sobre `HEAD 586e934`, excluindo arquivos avulsos fora de M1) e deploy; (2) smoke test pós-deploy de login, Google OAuth real e upload/deleção no Vercel Blob (`BLOB_READ_WRITE_TOKEN`); (3) atualizar seletores em inglês de `/login` e `/register` nos 18 specs E2E fora de M1 quando seus respectivos módulos forem auditados (`UX05`). |

**Documentos de referência:**
- [`docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.md)
- [`docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.pdf`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-12-21/audit-M1-auth-security-prompt-e-plano.pdf)
- [`docs/audits/MODULOS_E_AUDITORIA.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/MODULOS_E_AUDITORIA.md)
- [`GEMINI.md`](file:///c:/Users/mathe/Desktop/gamers-aposentados/GEMINI.md)
