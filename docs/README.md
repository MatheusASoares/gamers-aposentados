# 📚 Documentação do App Gamers Aposentados

Este diretório centraliza a documentação técnica, funcional, de design, gamificação e auditorias do projeto, organizada por **domínio funcional**.

---

## 📁 Estrutura de Diretórios

### 1. Arquitetura & Infraestrutura (`docs/architecture/`)
- **[Arquitetura do Sistema](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/architecture/ARCHITECTURE.md)** (`docs/architecture/ARCHITECTURE.md`) — Visão geral das camadas, fluxos e organização de pastas.
- **[Guia de Tecnologias & Blueprint](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/architecture/TECH_STACK_GUIDE.md)** (`docs/architecture/TECH_STACK_GUIDE.md`) — Mapeamento da stack (Next.js 16, React 19, Tailwind v4, Prisma, NextAuth v5, Gemini).
- **[Integrações & APIs](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/architecture/INTEGRATIONS_AND_APIS.md)** (`docs/architecture/INTEGRATIONS_AND_APIS.md`) — Contratos de integração com IGDB, Steam, ITAD, Gemini e Vercel Blob.
- **[Guia de Deploy](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/architecture/DEPLOYMENT_GUIDE.md)** (`docs/architecture/DEPLOYMENT_GUIDE.md`) — Manual oficial de produção, variáveis de ambiente e contingência.

### 2. Produto & Regras de Negócio (`docs/product/`)
- **[Mapa Funcional (v2.0)](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/product/MAPA_FUNCIONAL.md)** (`docs/product/MAPA_FUNCIONAL.md`) — Mapeamento completo das features (`M1`–`M8`), fluxos e evolução do produto.
- **[Regras de Negócio](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/product/business-rules.md)** (`docs/product/business-rules.md`) — Especificação das regras vigentes, ciclos de indicação, pools/sorteios e permissões.
- **[Relatório de Impacto de Guildas](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/product/RELATORIO_IMPACTO_GUILDAS.md)** (`docs/product/RELATORIO_IMPACTO_GUILDAS.md`) — Análise de impacto da transição multi-tenancy e guildas.

### 3. Design & Interface (`docs/design/`)
- **[Especificação de Temas](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/design/THEMES_SPECIFICATION.md)** (`docs/design/THEMES_SPECIFICATION.md`) — Paletas, tokens CSS e identidade visual dos temas globais.
- **[Roteiro de Refatoração Mobile](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/design/ROTEIRO_REFATORACAO_MOBILE.md)** (`docs/design/ROTEIRO_REFATORACAO_MOBILE.md`) — Diretrizes e plano de evolução responsiva mobile/desktop.

### 4. Gamificação & Recompensas (`docs/gamification/`)
- **[Especificação de Gamificação](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/gamification/GAMIFICATION_SPEC.md)** (`docs/gamification/GAMIFICATION_SPEC.md`) — Fórmulas de XP, curva de níveis e ranks.
- **[Recompensas de Guilda (25 Níveis)](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/gamification/GUILD_REWARDS_25_LEVELS.md)** (`docs/gamification/GUILD_REWARDS_25_LEVELS.md`) — Progressão, mascotes, emblemas e títulos de guilda.
- **[Recompensas Hall of Fame (25 Níveis)](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/gamification/HALL_OF_FAME_REWARDS_25_LEVELS.md)** (`docs/gamification/HALL_OF_FAME_REWARDS_25_LEVELS.md`) — Cosméticos, molduras e banners individuais.
- **[Proposta de Gamificação](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/gamification/proposals/gamification.md)** (`docs/gamification/proposals/gamification.md`) — Histórico de ideação do sistema de conquistas e badges.

### 5. Auditorias & Governança Modular (`docs/audits/`)
> 📅 **Convenção:** Toda nova auditoria deve ser salva em `docs/audits/YYYY-MM-DD/audit-M{N}-{slug}.md` (ou relatório geral datado na pasta do dia).

- **[Manifesto de Módulos & Guia de Auditoria](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/MODULOS_E_AUDITORIA.md)** (`docs/audits/MODULOS_E_AUDITORIA.md`) — Divisão lógica `M0`–`M8`, tracker de audits e template de prompt econômico em tokens.
- **[Auditoria 2026-11-23](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-11-23/audit-report-2026-11-23.md)** (`docs/audits/2026-11-23/audit-report-2026-11-23.md`) — Auditoria completa de bugs, segurança, performance e qualidade.
- **[Auditoria 2026-11-06](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-11-06/audit-report-2026.md)** (`docs/audits/2026-11-06/audit-report-2026.md`) — Relatório de auditoria de novembro de 2026.
- **[Auditoria 2026-07-15](file:///c:/Users/mathe/Desktop/gamers-aposentados/docs/audits/2026-07-15/project-audit.md)** (`docs/audits/2026-07-15/project-audit.md`) — Relatório inicial de saúde e refatoração do projeto.
