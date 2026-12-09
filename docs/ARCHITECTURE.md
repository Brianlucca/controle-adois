# Arquitetura do Controle A Dois

Este documento descreve apenas a arquitetura que existe hoje. As invariantes
financeiras centrais também permanecem registradas nas instruções do repositório.

## Stack

- Next.js 16 com App Router e TypeScript em modo estrito.
- React 19.
- Tailwind CSS e componentes locais em `src/components/ui`.
- Firebase Authentication no cliente.
- Firebase Admin nas operações de servidor.
- Firestore para dados financeiros, espaços, usuários, objetivos e auditoria.
- Firebase Cloud Messaging para notificações push quando suportado.
- Vitest para testes unitários.
- Vercel como configuração de hospedagem presente no repositório.

## Estrutura principal

```text
src/
├── actions/       Server Actions e mutações autenticadas
├── app/           Rotas, layouts, páginas e estilos
├── components/    Interface reutilizável e componentes de domínio
├── contexts/      Autenticação, preferências e espaço ativo
├── hooks/         Estado financeiro e operações de tela
└── lib/           Regras de negócio, segurança, Firebase e utilitários
```

## Rotas

| Rota | Responsabilidade |
| --- | --- |
| `/` | Landing page |
| `/auth/login` | Entrada do usuário |
| `/auth/register` | Criação de conta |
| `/auth/verify` | Verificação de e-mail |
| `/dashboard` | Visão geral financeira |
| `/dashboard/accounts` | Contas financeiras, saldos e transferências internas |
| `/dashboard/transactions` | Movimentações e importação |
| `/dashboard/settlement` | Conferência do acerto do ciclo entre participantes |
| `/dashboard/budgets` | Limites individuais e compartilhados por categoria no ciclo |
| `/dashboard/goals` | Metas de valor, etapas e constância do casal |
| `/dashboard/payments` | Boletos e contas pendentes |
| `/dashboard/calendar` | Calendário financeiro |
| `/dashboard/reports` | Relatórios |
| `/dashboard/workspace` | Espaços, convites e pessoas |
| `/dashboard/settings` | Preferências, conta e catálogo de categorias financeiras |
| `/api/auth/session` | Sessão autenticada |
| `/api/cron/financial-reminders` | Processamento de lembretes financeiros |

## Fluxo de dados atual

1. O cliente autentica o usuário com Firebase Authentication.
2. A aplicação cria e mantém uma sessão protegida em cookie.
3. Server Actions recuperam o usuário da sessão e validam o espaço ativo.
4. A autorização confirma participação e permissão antes de acessar dados.
5. Operações financeiras usam Firebase Admin e registram auditoria quando aplicável.
6. Contextos e hooks entregam o estado necessário às páginas.

Os providers de autenticação, espaço, preferências e finanças ficam restritos ao
layout do dashboard. A landing page e as rotas de autenticação renderizam sem
aguardar a hidratação desses estados privados.

O `AppFeedbackProvider`, montado no layout raiz, é a camada visual global para
notificações e confirmações. Telas e hooks devem usar `useAppFeedback` em vez de
`alert`, `confirm` ou `prompt` do navegador. A API também oferece confirmação
digitada para operações permanentes, sem deslocar regras de autorização ou de
domínio para o cliente.

## Estrutura atual no Firestore

As coleções observadas no código incluem:

```text
users/{userId}
workspaces/{workspaceId}
workspaces/{workspaceId}/transactions/{transactionId}
workspaces/{workspaceId}/accounts/{accountId}
workspaces/{workspaceId}/transfers/{transferId}
workspaces/{workspaceId}/budgets/{budgetId}
workspaces/{workspaceId}/categories/{categoryId}
workspaces/{workspaceId}/pixKeys/{pixKeyId}
workspaces/{workspaceId}/categoryNameKeys/{normalizedNameHash}
workspaces/{workspaceId}/actionRateLimits/{subjectScopeHash}
workspaces/{workspaceId}/auditLogs/{auditLogId}
workspaces/{workspaceId}/goals/{goalId}
workspaces/{workspaceId}/goals/{goalId}/progressEntries/{entryId}
terms_acceptances/{acceptanceId}
```

Novas coleções para cartões, divisões e desafios ainda são propostas. Não devem ser tratadas como existentes.

Cada conta mantém `currentBalanceCents` materializado. Criação, edição, pagamento,
exclusão e restauração de movimentações, além de transferências e estornos,
atualizam o saldo e a auditoria na mesma transação do Firestore. A regra pura que
calcula o impacto permanece em `src/lib/finance`.
Uma receita ou despesa pode ser marcada como recebida ou paga antes da data prevista;
a data futura representa o agendamento, mas não bloqueia a confirmação antecipada.

Contas sem a versão atual do cálculo materializado são reconciliadas uma única vez:
o saldo é reconstruído pelo saldo inicial, por todas as movimentações vinculadas e
pelas transferências. A conta guarda a versão e os valores anterior e reconstruído
para auditoria da migração; depois disso, as telas voltam a ler o saldo diretamente.
Depois disso, a visão geral lê as contas diretamente e limita o histórico recente
a 12 transferências; o resumo do dashboard lê somente as contas. Assim, nenhuma
tela reconstrói o saldo relendo todo o histórico financeiro.

O carregamento financeiro inicial consulta somente o ciclo atual e os próximos
12 meses. Períodos anteriores são buscados sob demanda e o histórico completo é
carregado apenas quando a pessoa seleciona explicitamente essa opção.

A transferência possui um único registro e afeta as duas contas atomicamente;
ela nunca é convertida em receita ou despesa.

O vínculo `accountId` das movimentações é opcional para preservar os registros
anteriores à criação das contas financeiras.

Uma conta pode ser excluída definitivamente somente quando não possui nenhuma
movimentação ou transferência vinculada. Contas com histórico financeiro devem
ser arquivadas, preservando seus vínculos, saldos materializados e auditoria.

Recorrências mensais são materializadas como movimentações ligadas por
`recurrenceGroupId`. A central de recorrências usa esse grupo como unidade de
controle: uma edição atualiza as ocorrências ativas do grupo e a exclusão envia
as ocorrências pendentes para a lixeira. Ocorrências pagas são preservadas para não
reescrever o histórico nem alterar o saldo já realizado.
Para listar a central, as ocorrências recorrentes são agrupadas no servidor e a
ocorrência ativa de menor índice representa cada grupo. Isso mantém compatibilidade
com registros antigos, mesmo quando a primeira ocorrência foi removida ou não tem
os metadados mais recentes. Ao interromper um grupo, `recurrenceActive` é marcado
como falso também nas ocorrências pagas preservadas, retirando-o da central sem
reescrever o histórico ou o saldo. O resultado permanece em memória enquanto o
espaço ativo não muda e é atualizado após mutações da recorrência.
Ao editar uma ocorrência, a duração informada começa nela: ocorrências anteriores
são preservadas e somente ela e as seguintes são atualizadas. A central prioriza
a primeira ocorrência pendente para que a edição não volte a uma parcela histórica
já paga. Os campos editáveis são propagados para todas as ocorrências pendentes do
grupo, inclusive pendências anteriores, sem modificar ocorrências pagas. Séries
legadas duplicadas com a mesma descrição, valor, categoria, conta e dia de vencimento
são consolidadas visualmente na central.

Despesas novas podem guardar `scope`, `fundingSource`, pagador, responsável,
beneficiários, método de divisão e partes em centavos dentro do próprio documento
da movimentação. A conta vinculada é a fonte de verdade do desembolso: conta
pessoal identifica seu titular como pagador e conta conjunta registra o uso do
dinheiro do casal. A Server Action resolve essa origem dentro da mesma transação
que já lê a conta para atualizar o saldo, reutiliza os participantes obtidos na
validação do espaço ativo e rejeita identificadores externos. Não há leitura
adicional por participante ou por lançamento.

Na interface, uma saída pessoal aparece pelo primeiro nome de cada participante;
“Nosso” representa uma despesa compartilhada. O seletor de conta combina instituição
e titular em um rótulo consistente, como “Itaú — Destruidor” ou
“Nubank — Destruidor e Maria”, e
apresenta as opções em uma lista visual com banco e titular separados. A divisão
compartilhada começa igual e pode ser personalizada,
sempre fechando o total em centavos. O acerto do ciclo considera somente despesas
pagas com alocação válida, calcula a menor transferência líquida entre pessoas e
é apenas informativo: não cria receita, despesa, cobrança ou movimentação
automática. Valores pagos por conta conjunta não geram dívida entre o casal.

Contas financeiras não possuem apelido editável. O título é derivado dos
participantes do nosso espaço: uma conta pessoal usa o primeiro nome do titular e
uma conta compartilhada reúne os nomes das pessoas incluídas. A instituição
financeira permanece um dado separado. O servidor repete essa derivação ao criar
ou editar a conta, evitando que nomes antigos ou manuais voltem a aparecer.
O cadastro de movimentações mantém somente tipo, descrição e valor no fluxo
principal. Data, categoria, conta e status recebem padrões seguros e permanecem
editáveis em detalhes recolhidos. A classificação usada pelo acerto também é
opcional; a escolha compacta pelos nomes das pessoas ou “Nosso” fica
visível no fluxo rápido, enquanto divisão e pagador permanecem recolhidos. Uma
nova despesa começa pessoal e fora do acerto, que só surge quando a divisão ou o
pagador escolhido cria diferença entre as pessoas.
O seletor de conta reutiliza o resumo de saldos já carregado pelo provider
financeiro, sem fazer uma segunda consulta ao abrir a tela de movimentações.
Os participantes do espaço são hidratados em lote com o nome de perfil do
Firebase Authentication ao carregar o espaço ativo. Rótulos de conta mostram
esses nomes, nunca o endereço de e-mail; valores legados recebem um fallback
legível até a hidratação terminar. A lista de contas usa um popover em portal,
posicionado conforme o espaço disponível na janela para não ser recortado pelo
modal de movimentação. Seletores, projeções e histórico de transferências usam o
mesmo formato `instituição — titulares`, distinguindo contas das mesmas pessoas.
O registro de movimentações pelo assistente também reutiliza essas contas e exige
uma confirmação visual do banco antes de persistir. Metas possuem uma tela própria;
o assistente consulta os três formatos e direciona a atualização para essa tela,
sem manter uma segunda interface de objetivos dentro do chat.

Os orçamentos são limites recorrentes por ciclo e nunca movimentam saldo. Cada
registro define categoria, escopo compartilhado ou individual, titular quando
aplicável, responsável pelo acompanhamento e valor em centavos. O uso é derivado
no cliente das movimentações do ciclo já carregadas: despesas pagas formam o
realizado e despesas pendentes formam a projeção. Limites compartilhados consideram
somente despesas compartilhadas; limites individuais consideram somente a parte da
pessoa em despesas individuais, evitando dupla contagem entre os dois escopos.

O cálculo puro em `src/lib/finance/budgets.ts` produz progresso, saldo disponível,
uso por participante, alertas progressivos e sugestão diária baseada nos dias
restantes. O servidor valida todos os identificadores contra os participantes do
espaço, mantém uma cota atômica de 48 registros e registra criação, edição,
arquivamento, restauração e exclusão na auditoria. Excluir um orçamento remove
somente o limite e não altera movimentações ou saldos. A listagem é limitada a 48 documentos e
não relê movimentações.

As metas ficam isoladas por espaço e permitem criar dois formatos: valor-alvo e
plano por etapas. Registros antigos de desafio de constância continuam compatíveis
para preservar o histórico existente. Metas podem ser do casal ou individuais e sempre
possuem uma pessoa responsável pelo acompanhamento. O progresso de valor é
declarativo e produz somente um plano mensal; etapas usam checklist e desafios
usam contagem. Nenhum desses formatos reserva dinheiro, cria saldo, receita,
despesa ou movimentação. Registros antigos de objetivo com valores em reais são
convertidos na leitura para centavos e continuam visíveis.

Criação, edição e exclusão de metas validam participantes e o espaço ativo no
servidor, aplicam limite de 36 registros, rate limit por usuário e espaço e deixam
auditoria. Os cálculos de progresso, ritmo e resumo permanecem puros em
`src/lib/finance/goals.ts`.

Edição de metadados e atualização de progresso são fluxos separados. Metas de
valor registram entradas e retiradas em um histórico próprio, sempre preservando
o valor anterior e o posterior. Etapas são adicionadas e concluídas em um modal
dedicado; cada nova etapa registra nome, valor informativo em centavos e um link
HTTP(S) de referência. Ao adicionar a etapa, o servidor tenta obter título, site e
imagem dos metadados Open Graph/Twitter da página, com timeout, limite de resposta,
redirecionamentos controlados e bloqueio de endereços privados. Falhas nessa prévia
não impedem o cadastro. Cada etapa pode ser editada ou excluída individualmente;
editar o link renova os metadados e todas essas alterações ficam na auditoria.
Etapas legadas sem valor, link ou prévia continuam legíveis.
Desafios de constância recebem acréscimos ou correções de contagem. Cada
alteração valida que o progresso não fique negativo e não toca nos saldos bancários.
Desafios usam somente unidades predefinidas (`dias`, `semanas`, `meses` ou `vezes`),
evitando textos livres inconsistentes entre o cadastro e os cartões.

A tela de metas cruza o ritmo mensal de metas de valor e o custo das etapas
pendentes com os saldos materializados e os lançamentos do ciclo. A sugestão de
aporte é apenas informativa: usa no máximo metade da margem positiva do ciclo e
ainda é limitada pelo saldo projetado e pela necessidade mensal das metas. O
cadastro de uma nova despesa mostra como o valor reduziria essa margem antes da
confirmação. Essa integração nunca reserva dinheiro, cria movimentação, altera
saldo ou atualiza o progresso de uma meta automaticamente.

As categorias financeiras formam um catálogo por espaço, administrado somente em
Configurações e consumido pelas telas de Movimentações e Orçamento. A aplicação oferece um
conjunto de categorias prontas, permite criar categorias personalizadas e permite
renomear tanto categorias prontas quanto personalizadas. O identificador da
categoria permanece estável e seus nomes anteriores são preservados como aliases;
assim, um orçamento continua reconhecendo movimentações antigas sem reescrever nem
reler o histórico inteiro.

O catálogo executa uma única consulta limitada a 64 documentos por espaço. Criação
e edição exigem permissão de edição, validam o espaço ativo e registram auditoria.
Uma cota atômica limita os registros e chaves normalizadas com hash impedem nomes
duplicados ou ambíguos sem expor o texto da categoria no identificador do documento.

As mutações de categorias e orçamentos possuem duas camadas de limitação. O proxy
aplica um limite geral por sessão antes da Server Action; depois da autenticação e
autorização, um contador atômico no Firestore limita cada usuário e espaço a 12
alterações de categoria ou 30 alterações de orçamento por janela de cinco minutos.
Cada escopo usa um documento fixo: uma operação aceita acrescenta uma leitura e uma
gravação, enquanto uma operação bloqueada faz somente a leitura e não cria auditoria.
Listagens e cálculos financeiros não recebem leituras adicionais por essa proteção.

As chaves Pix pessoais ficam isoladas por espaço e por usuário. Cada pessoa visualiza
e administra somente as próprias chaves, com limite de 20 registros, validação do
tipo e formato, auditoria e rate limit. Toda chave precisa estar vinculada a uma
conta ativa que pertença ao usuário ou seja compartilhada. Contas de outro
participante não podem receber esse vínculo e uma conta com chaves associadas não
pode ser excluída antes da remoção das chaves.

O cadastro serve somente como organização pessoal. Não gera QR Code, Pix Copia e
Cola, cobrança, movimentação financeira ou alteração de saldo, e não consulta o
DICT nem inicia ou liquida pagamentos.

A meta geral de gastos do espaço alimenta o painel, os relatórios e a tela do
próprio espaço. O realizado considera despesas pagas no ciclo e a projeção soma
as pendências, sem movimentar saldo ou duplicar despesas.

O ciclo financeiro é definido somente pelo dia inicial, limitado do dia 1 ao 28.
O dia de fechamento é incluído no intervalo: um ciclo iniciado no dia 13 termina
no dia 13 do mês seguinte, garantindo que os compromissos desse dia façam parte do
ciclo. O dia de fechamento também é a fronteira inicial do ciclo seguinte. Um ciclo
iniciado no dia 1 continua correspondendo ao mês civil atual.

O saldo disponível usa a soma materializada das contas ativas como fonte de
verdade, e não uma reconstrução parcial pelas movimentações carregadas. A previsão
do fim do período soma o saldo disponível às entradas ainda pendentes e subtrai
as despesas ainda pendentes, considerando também pendências vencidas e impedindo
que uma movimentação já confirmada por paidAt seja projetada novamente.

Ao consultar um ciclo futuro nas telas com filtro de período, o saldo inicial
previsto carrega o efeito das pendências desde o início do ciclo atual até a
véspera do intervalo selecionado. “A receber”, “A pagar”, gráficos, listas e metas
de gastos continuam restritos ao período escolhido, e o saldo final previsto
aplica esses compromissos sobre o saldo inicial. A Visão geral, Movimentações e o
assistente reutilizam a mesma regra pura, preservando a continuidade entre ciclos
sem reclassificar contas anteriores como compromissos do ciclo consultado.

Em Relatórios, o destaque financeiro representa o saldo previsto das contas, não
apenas a diferença entre entradas e saídas confirmadas. O resultado confirmado
permanece identificado como informação secundária, enquanto entradas e saídas
mostram separadamente valores realizados e pendentes. A composição por categoria
inclui despesas pagas e pendentes, exclui investimentos e agrupa categorias menores
em “Demais categorias” para não confundir o agrupamento visual com a categoria real
“Outros”. A Visão geral preserva o valor integral das despesas com a mesma regra,
mesmo quando há mais de cinco categorias no período.

Ao excluir um espaço ou a conta proprietária, o servidor usa exclusão recursiva para
remover também todas as subcoleções financeiras, de auditoria e de segurança.

## Segurança

- Rotas de dashboard exigem sessão.
- Server Actions validam usuário e espaço ativo.
- Mutações verificam origem confiável.
- O proxy aplica limites básicos de requisição.
- Cabeçalhos de segurança são configurados no Next.js.
- Segredos ficam em `.env*` e não entram no Git.
- Qualquer nova entidade financeira deve ser isolada por espaço e passar pelas mesmas verificações de autorização.
- Orçamentos aceitam somente categorias conhecidas, participantes do espaço e valores inteiros em centavos dentro dos limites definidos.
- Categorias personalizadas e renomeadas são isoladas por espaço, limitadas por cota e protegidas contra nomes duplicados normalizados.
- Mutações de categorias e orçamentos possuem rate limit geral no proxy e limite atômico por usuário e espaço.

## Regras de implementação

- Cálculos financeiros devem permanecer em funções puras dentro de `src/lib/finance` sempre que possível.
- Componentes não devem reimplementar regras de saldo, previsão ou classificação.
- Entradas de Server Actions devem ser validadas antes de persistir.
- Operações compostas, como transferências, precisam ser atômicas.
- Alterações financeiras relevantes precisam deixar histórico suficiente para auditoria.
- Textos públicos devem refletir somente funcionalidades entregues.

## Validação

```bash
npm run lint
npm test
npm run build
```

Além dos comandos, valide manualmente fluxos financeiros alterados e estados responsivos da interface.
