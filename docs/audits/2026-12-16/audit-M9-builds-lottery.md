# M9 · Builds Lottery

> A [segunda auditoria](audit-M9-builds-lottery-revisao-2.md) atualiza os resultados abaixo. Os links públicos deixaram de incluir notas. A revisão também cobre testes no navegador, concorrência em PostgreSQL e a resposta HTTP 429 do Gemini.

**16/12/2026 · Auditoria e correções P0–P3 · Ambiente local**

O gerador público continua disponível sem login. Gravações, contratos e consultas de patch exigem autenticação. Os testes locais e o build passaram. A integração externa e a experiência visual ainda precisam de validação em ambiente real.

## Achados e correções

| Severidade | Evidência e impacto | Correção aplicada |
|---|---|---|
| Alta | O corte em 5.000 caminhos de `engine.ts` tornava combinações posteriores inalcançáveis em grafos maiores. O teste anterior não alcançava esse limite. | P0 conta caminhos em um grafo com reutilização de estados e sorteia uma posição uniforme entre as combinações válidas, excluindo a última quando há alternativa. |
| Alta | O giro individual substituía opções independentes e o nome. Travas de filhos compartilhados restringiam o pai indevidamente. | P0 preserva nome e descendentes compatíveis. Recalcula travas automáticas a partir das manuais e restringe pais compartilhados aos compatíveis. |
| Alta | Contagens rígidas aceitavam dados fictícios e impediam a evolução dos catálogos. | P0 valida papéis, dependências, referências, afinidades, especializações e cobertura ofensiva. P1 revisou os cinco jogos. |
| Alta | O cliente podia fornecer vínculo com contrato e guilda. A resposta ao contrato e a gravação da build eram operações separadas. | P2 vincula a origem no servidor, verifica participantes, restringe alterações por proprietário e executa a transição e a criação em uma transação. Apenas o destinatário pode aceitar ou recusar um pendente e concluir um aceito. |
| Alta | Consultas concorrentes poderiam duplicar custos ou substituir um catálogo por uma resposta inválida. | P2 faz reserva atômica por jogo e revisão, verifica fontes e valida a estrutura inteira após aplicar as diferenças. Falhas preservam a última versão válida. |
| Média | Histórico e compartilhamento assumiam o modelo atual. Filtros e animação podiam contradizer as travas. | P3 valida histórico e links, mostra slots históricos, reinicia filtros na restauração, indica conflitos e limita a animação às opções elegíveis. O intervalo é cancelado ao desmontar. |
| Média | A lista do Grimório ficava desatualizada após aceitar um contrato. A exclusão era imediata. | P3 incorpora a build retornada, evita duplicação por ID e solicita confirmação de exclusão. |
| Baixa | Histórico ocupava espaço no celular e o link M9 da barra lateral tinha 11 px. | P3 torna o histórico recolhível, ajusta o link para 12 px e amplia alvos de toque. |

## Bases factuais

Os catálogos contêm uma seleção de opções para o gerador. As versões identificam as bases revisadas. As afinidades temáticas são filtros opcionais.

| Jogo | Base e referências |
|---|---|
| Path of Exile 2 | 10 classes, 26 ascendências e 40 gemas em 10 categorias. Abyssal Lich é uma variante. [Ascendências](https://poe2db.tw/us/Ascendancy_class) e [gemas](https://poe2db.tw/us/Skill_Gems). |
| Titan Quest II | Seis maestrias e 15 pares simétricos na [base 0.7.2](https://arpgdb.com/titan-quest-2/guides/masteries-and-classes-guide/). A [THQ Nordic](https://thqnordic.com/news/a-special-delivery-from-hermes-titan-quest-ii-launches-january-2027-on-pc-and-consoles) anunciou o lançamento para janeiro de 2027. |
| Diablo IV | Oito classes com revisão de [Paladin](https://www.icy-veins.com/d4/guides/paladin-skills/) e [Warlock](https://www.icy-veins.com/d4/guides/warlock-skills/). [Notas da Blizzard](https://news.blizzard.com/en-gb/article/24316980/diablo-iv-patch-notes). |
| Last Epoch | Cinco classes e 15 maestrias. Acesso a Shadow Cascade corrigido conforme [árvore da Bladedancer](https://support.lastepoch.com/hc/en-us/articles/46362972080667-Bladedancer-Skill-Tree) e [regras de investimento](https://support.lastepoch.com/hc/en-us/articles/46363282865435-Can-I-spend-Passive-points-in-the-Mastery-trees). |
| No Rest for the Wicked | Mantido o modelo de [atributos](https://nrftw.wiki.gg/wiki/Stats) da versão estável. As [categorias de arma](https://arpgdb.com/no-rest-for-the-wicked/guides/weapon-types-guide/) indicam afinidade, com requisitos específicos por item. A [beta anunciada para 17/12](https://steamcommunity.com/app/1371980/allnews) é separada. |

## Operação e limites

- O botão consulta somente o jogo selecionado. Cache de 24 horas, atualização antecipada por `GUILD_MASTER` após uma hora, pausa de cinco minutos após falha e até três tentativas por jogo por dia UTC.
- A consulta exige referências HTTPS associadas à versão e às mudanças. Uma citação não garante a exatidão semântica. A troca de modelo requer revisão de código. O servidor preserva links, gerador de nomes e modificadores locais.
- O alias solicitado `gemini-2.5-flash` é [redirecionado pelo Google](https://ai.google.dev/gemini-api/docs/deprecations) para `gemini-3.5-flash-lite`, com a tarifa do substituto. É possível configurar `LOTTERY_GEMINI_MODEL`.
- O fragmento `#seed=` contém a build e o nome, pode ser editado e não autentica autoria. Os links `?share=` continuam públicos para quem recebe o código, inclusive as notas compartilhadas. Códigos novos têm 128 bits e os antigos de 40 bits continuam aceitos.
- Mantidos os snapshots gravados, o isolamento dos motores de XP e a exceção visual da marca. Nenhuma implantação em produção. O schema precisa ser aplicado nos demais ambientes para ativar o cache.

## Verificação

| Verificação | Resultado |
|---|---|
| `npx tsx src/scripts/verify-builds-lottery.ts` e `npx tsc --noEmit` por fase | Passaram. A suíte final inclui 1.000 sorteios, último caminho de 5.041, travas, filtros, referências, híbridos e links Unicode com Caos. |
| `npx prisma validate`, `generate`, comparação e `db push --skip-generate` | Aplicados localmente apenas a tabela de cache e o vínculo com usuários. |
| `npx tsx src/scripts/verify-builds-lottery-sync.ts` | Passou com concorrência simulada, falhas de referência e fonte, cooldown e limite diário. |
| Mesmo script com `--local-db` | PostgreSQL local com resposta de IA simulada. Uma chamada para duas verificações, leitura JSONB e reversão confirmada. Requer usuário local e cache vazio para Diablo IV. |
| `npm run lint` | Zero erros. Um aviso anterior em `prisma/seed.ts:902`. |
| `npm run build` | Passou com a rota dinâmica. O Turbopack precisou rodar fora do sandbox para criar a junção do Prisma no Windows. |

Não houve chamada paga ao Gemini, navegação visual ou teste ponta a ponta com duas contas. O fluxo de contratos foi revisado no código e na compilação. O teste de concorrência usa um substituto do Prisma, separado do teste de persistência local.
