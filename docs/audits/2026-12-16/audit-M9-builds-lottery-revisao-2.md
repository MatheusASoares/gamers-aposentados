# M9 · Segunda auditoria de Builds Lottery

**16/12/2026 · Revisão após as fases P0–P3**

O fluxo local de contratos passou com duas contas de teste. A consulta real de Diablo IV recebeu HTTP 429 por cota excedida. A resposta bem-sucedida do Gemini continua sem homologação.

## Achados reproduzidos

| Severidade | Antes | Correção e verificação |
|---|---|---|
| Alta | Uma visita anônima a um link do Grimório recebia as notas pessoais. A prévia de contrato também incluía a mensagem ao destinatário. | A consulta pública seleciona apenas os campos da prévia. Conferi no HTML retornado e na tela que a nota fictícia sumiu dos dois tipos de link. O destinatário ainda lê a mensagem no contrato autenticado. |
| Média | O nome alterado no salvamento ficava diferente do nome restaurado pelo link. | Novas gravações usam o nome confirmado. A leitura aplica o nome salvo também aos registros anteriores, sem regravar snapshots históricos. Testei um registro anterior à correção e outro posterior. |
| Média | Duas abas aceitavam o mesmo contrato e uma delas mantinha o status pendente com contador desatualizado. | A resposta de conflito consulta o estado atual restrito ao destinatário. As duas abas passaram de uma para duas builds. Houve apenas uma nova build vinculada e o contrato foi concluído. Abas ociosas não recebem atualizações em tempo real. |
| Média | Os controles cobriam os títulos no PoE 2. Em 1280 px os rótulos chegaram a ter largura útil zero. | Os controles quebram linha conforme o espaço do cartão. O rótulo passou a ter 116 px em 1280 px. Conferi também 1024, 1440 e 390 px. [Antes](M9-layout-antes.png) e [depois](M9-layout-depois.png). |
| Média | Falhas de edição ou resposta podiam deixar ações sem retorno visível. O limite do Gemini gerava mensagem genérica. | Os formulários liberam o estado de espera e informam falhas. O serviço identifica HTTP 429. O teste automatizado verifica preservação do cache e pausa após falha. |
| Baixa | A página repetia a região principal do layout. Os guias de terceiros eram chamados de oficiais. | O navegador encontrou uma única região principal após a correção. Os links agora indicam que são da comunidade. |

## Ensaios e limites

- Usei o build de produção local, Playwright com Edge e dois usuários fictícios autenticados em contextos separados. O PostgreSQL 16 descartável foi encerrado ao final. Nenhuma conta real recebeu contrato.
- Em 320 e 390 px conferi o compartilhamento e a navegação. Em 390 px sorteei nos cinco jogos e verifiquei a largura dos cartões. O link direto foi copiado e reaberto. Os testes usaram tamanhos de janela emulados.
- Em 12 solicitações concorrentes ao serviço com PostgreSQL real e provedor simulado, uma obteve a reserva e 11 receberam indicação de ocupação. A leitura seguinte usou cache. Na verificação concorrente de contratos usei duas abas da conta destinatária.
- A única solicitação real autorizada usou o catálogo público de Diablo IV. A tabela registrou uma tentativa, sem versão ou data de verificação. Não repeti a chamada. A preservação de um cache previamente preenchido foi testada com erro simulado. A atualização externa com fontes e dados válidos ainda precisa de uma resposta real após a liberação da cota.
- Passaram os dois scripts de verificação do módulo, TypeScript e o build de produção. O lint global terminou sem erros e com o aviso anterior em `prisma/seed.ts:902`. Os ensaios de navegador e banco concorrente foram executados separadamente dos scripts de verificação.

Esta revisão se concentrou nos fluxos de integração e regressões da [auditoria inicial](audit-M9-builds-lottery.md). Não houve publicação em produção nem nova pesquisa factual de todos os itens dos catálogos.

## Atualização posterior · Banco de produção

Em 16/12/2026, o Neon usado pela aplicação recebeu a migration `20261216230000_add_lottery_catalog_overrides`. A alteração criou a tabela de cache e a referência a `users`. O código da aplicação ainda não foi publicado nesta etapa.

- Comparei a conexão da aplicação e o endereço direto derivado do mesmo endpoint. O host de `DIRECT_URL` local divergia do endereço esperado e não foi usado.
- Salvei a estrutura pública e o histórico Prisma fora do repositório, sem dados dos usuários. O ensaio usou uma cópia em PostgreSQL 17 descartável, sem o parâmetro de coluna `pg_attver` específico do Neon.
- A estrutura das quatro migrations de julho e dezembro já existia. Registrei as quatro com `migrate resolve --applied` sem repetir a atualização de dados em `game_progress`. O ensaio confirmou que uma segunda execução de `migrate deploy` não tinha pendências.
- Em produção, confirmei 13 migrations concluídas, nenhuma diferença entre schema Prisma e banco e permissões de leitura, inserção e atualização no cache. As tabelas de builds e contratos estavam vazias antes e depois. A validação cobre a atualização do banco existente, sem certificar a recriação completa a partir de um banco vazio.
- O próximo commit deve incluir `.gitignore`, o schema e os três arquivos `migration.sql` de dezembro, antes ignorados ou novos. Não há necessidade de repetir a reconciliação no Neon.
