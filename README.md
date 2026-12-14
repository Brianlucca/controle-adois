<div align="center">
  <img src="./public/app-icon.svg" alt="Controle A Dois" width="96" />

  # Controle A Dois

  **Meu, seu e nosso dinheiro em um só lugar.**

  Controle A Dois é uma plataforma de organização financeira para casais acompanharem contas, movimentações, responsabilidades e planos em um espaço compartilhado, sem perder a visão individual de cada pessoa.

  [Portfólio](https://brianlucca.vercel.app/)
</div>

## A experiência

O Controle A Dois foi pensado para responder com clareza quanto o casal possui, onde o dinheiro está, quem pagou cada compromisso, o que ainda falta pagar e se os planos cabem no orçamento. A experiência reúne a vida financeira em **nosso espaço**, com linguagem simples para distinguir meu, seu e nosso dinheiro.

## O que o Controle A Dois oferece hoje

- **Visão financeira do casal** — Dashboard com saldo disponível, receitas, despesas, compromissos e previsão para o fim do ciclo.
- **Contas e patrimônio** — Cadastro de contas pessoais e compartilhadas, titularidade, saldo inicial, saldo materializado e arquivamento com preservação do histórico.
- **Movimentações completas** — Receitas, despesas e investimentos com categorias, datas, status, observações, recorrências e importação por planilha.
- **Transferências seguras** — Movimentações atômicas entre contas, sem classificar o valor como receita ou despesa e com estorno consistente das duas pontas.
- **Meu, seu e nosso** — Identificação de pagador, responsável e beneficiários, com despesas individuais ou compartilhadas e divisão que sempre fecha o total em centavos.
- **Acerto do ciclo** — Cálculo informativo da menor transferência necessária para equilibrar os gastos entre as duas pessoas, sem criar cobranças ou alterar o patrimônio conjunto.
- **Orçamentos por categoria** — Limites individuais e compartilhados, progresso do ciclo, projeção, alertas e sugestão diária sem movimentar ou reservar saldo.
- **Metas e planos** — Metas de valor e planos por etapas, com ritmo mensal, histórico de progresso e sugestões que não criam saldo fictício.
- **Agenda e contas pendentes** — Calendário financeiro, acompanhamento de compromissos e visão do que está pago, recebido ou ainda pendente.
- **Relatórios financeiros** — Resultado do período, previsão de saldo, composição por categoria e comparação entre valores realizados e pendentes.
- **Assistente financeiro** — Consulta das contas e registro guiado de movimentações, sempre com confirmação visual da conta antes de salvar.
- **Organização pessoal de Pix** — Cadastro de chaves próprias vinculadas a contas permitidas, sem iniciar pagamentos ou consultar o sistema bancário.
- **Histórico e segurança** — Sessão protegida, autorização por espaço, validação no servidor, limites de requisição e auditoria das operações relevantes.
- **Experiência responsiva** — Landing page, autenticação e dashboard adaptados para computadores e dispositivos móveis.

## Finanças feitas para dois

O produto trata o espaço compartilhado como uma fronteira técnica, mas mantém o casal no centro da interface. Contas pessoais preservam a autonomia de cada pessoa, contas conjuntas representam o dinheiro dos dois e as despesas podem registrar exatamente quem pagou e para quem aquele gasto foi feito.

As regras financeiras evitam atalhos que distorcem o resultado: transferências não viram receitas ou despesas, o acerto do casal não muda o patrimônio conjunto e metas ou orçamentos nunca criam dinheiro artificialmente.

## Arquitetura

O Controle A Dois utiliza Next.js com App Router e separa a interface pública das áreas autenticadas. O cliente autentica a pessoa com Firebase Authentication, enquanto as operações de servidor validam sessão, participação no espaço e permissões antes de acessar o Firestore por meio do Firebase Admin.

As regras financeiras reutilizáveis ficam em funções puras e testadas. Operações compostas, como transferências e atualizações de saldo, preservam as duas pontas em transações atômicas e registram auditoria quando aplicável.

## Estrutura do projeto

```text
src/
├── actions/       Server Actions e mutações autenticadas
├── app/           Rotas, layouts, páginas e estilos
├── components/    Interface reutilizável e componentes de domínio
├── contexts/      Autenticação, preferências e espaço ativo
├── hooks/         Estado financeiro e operações de tela
└── lib/           Regras de negócio, segurança, Firebase e utilitários
```

## Tecnologia

- Next.js 16 com App Router
- React 19
- TypeScript em modo estrito
- Tailwind CSS e componentes locais
- Firebase Authentication
- Firebase Admin e Cloud Firestore
- Firebase Cloud Messaging
- Zod para validação nas fronteiras
- Recharts e FullCalendar
- Vitest para testes unitários
- Vercel para hospedagem

## Status do projeto

O Controle A Dois está em desenvolvimento ativo. Os fluxos centrais de autenticação, contas, movimentações, transferências, divisão de despesas, acerto do ciclo, orçamentos, metas, calendário e relatórios estão disponíveis, enquanto novas capacidades continuam sendo planejadas e validadas.

O projeto é desenvolvido para portfólio e estudo de programação. Ele não substitui orientação financeira profissional e não deve receber credenciais bancárias, documentos oficiais ou outros dados reais sensíveis.

## Direção atual

O Controle A Dois evolui para tornar as conversas financeiras do casal mais claras: mostrar onde o dinheiro está, antecipar compromissos, dividir responsabilidades com justiça e apoiar planos em comum sem confundir organização com movimentação bancária real.



<div align="center">
  Desenvolvido por <a href="https://brianlucca.vercel.app/">Brian Lucca</a>
</div>
