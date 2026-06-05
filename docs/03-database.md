# Atlas - Modelagem de Domínio

## Entidades Principais

### User

Representa uma pessoa autenticada no sistema.

### Workspace

Representa um ambiente financeiro.

Pode ser:

- Pessoa Física
- Família
- Empresa

### WorkspaceMember

Relaciona usuários a workspaces.

Permite expansão futura para múltiplos usuários.

### Account

Representa uma conta financeira.

Exemplos:

- Nubank
- Inter
- Carteira
- Caixa

### Card

Representa um cartão de crédito.

### Category

Categoria utilizada para organizar transações.

### Transaction

Movimentação financeira.

Pode ser:

- Receita
- Despesa
- Transferência

### Goal

Meta financeira.

### Investment

Investimento registrado pelo usuário.

### Subscription

Assinatura recorrente.

### Debt

Dívida.

### Notification

Alertas e lembretes do sistema.

## Relacionamento Inicial

User
│
└── WorkspaceMember
        │
        └── Workspace
                │
                ├── Account
                ├── Card
                ├── Category
                ├── Transaction
                ├── Goal
                ├── Investment
                ├── Subscription
                ├── Debt
                └── Notification

# Atributos das Entidades

## User

Representa um usuário autenticado.

Campos:

- id
- name
- email
- passwordHash
- createdAt
- updatedAt

---

## Workspace

Representa um ambiente financeiro.

Campos:

- id
- name
- type
- ownerId
- createdAt
- updatedAt

Tipos:

- PERSONAL
- FAMILY
- BUSINESS

---

## WorkspaceMember

Relaciona usuários aos workspaces.

Campos:

- id
- workspaceId
- userId
- role
- createdAt

Papéis:

- OWNER
- ADMIN
- MEMBER

---

## Account

Representa uma conta financeira.

Campos:

- id
- workspaceId
- name
- institution
- type
- initialBalance
- currentBalance
- createdAt
- updatedAt

Tipos:

- CHECKING
- SAVINGS
- WALLET
- BUSINESS

---

## Card

Representa um cartão de crédito.

Campos:

- id
- workspaceId
- accountId
- name
- brand
- creditLimit
- closingDay
- dueDay
- createdAt
- updatedAt

---

## Category

Representa uma categoria financeira.

Campos:

- id
- workspaceId
- name
- type
- icon
- color
- createdAt

Tipos:

- INCOME
- EXPENSE

---

## Transaction

Representa uma movimentação financeira.

Campos:

- id
- workspaceId
- accountId
- categoryId
- status
- cardId
- type
- amount
- description
- transactionDate
- notes
- createdAt
- updatedAt

Tipos:

- INCOME
- EXPENSE
- TRANSFER

---

## Goal

Representa uma meta financeira.

Campos:

- id
- workspaceId
- name
- targetAmount
- currentAmount
- deadline
- description
- createdAt

---

## Investment

Representa um investimento.

Campos:

- id
- workspaceId
- assetName
- ticker
- type
- quantity
- averagePrice
- currentValue
- broker
- createdAt

---

## Subscription

Representa uma assinatura recorrente.

Campos:

- id
- workspaceId
- name
- amount
- recurrence
- nextChargeDate
- categoryId
- createdAt

---

## Debt

Representa uma dívida.

Campos:

- id
- workspaceId
- creditor
- originalAmount
- remainingAmount
- interestRate
- totalInstallments
- remainingInstallments
- createdAt

---

## Notification

Representa alertas do sistema.

Campos:

- id
- workspaceId
- title
- message
- type
- isRead
- createdAt


## User

Representa um usuário autenticado.

Campos:

- id
- name
- email
- passwordHash
- createdAt
- updatedAt

---

## Workspace

Representa um ambiente financeiro.

Campos:

- id
- name
- type
- ownerId
- createdAt
- updatedAt

Tipos:

- PERSONAL
- FAMILY
- BUSINESS

---

## WorkspaceMember

Relaciona usuários aos workspaces.

Campos:

- id
- workspaceId
- userId
- role
- createdAt

Papéis:

- OWNER
- ADMIN
- MEMBER

---

## Account

Representa uma conta financeira.

Campos:

- id
- workspaceId
- name
- institution
- type
- initialBalance
- createdAt
- updatedAt

Tipos:

- CHECKING
- SAVINGS
- WALLET
- BUSINESS

---

## Card

Representa um cartão de crédito.

Campos:

- id
- workspaceId
- accountId
- name
- brand
- creditLimit
- closingDay
- dueDay
- createdAt
- updatedAt

---

## Category

Representa uma categoria financeira.

Campos:

- id
- workspaceId
- name
- type
- icon
- color
- createdAt

Tipos:

- INCOME
- EXPENSE

---

## Transaction

Representa uma movimentação financeira.

Campos:

- id
- workspaceId
- accountId
- categoryId
- cardId
- type
- amount
- description
- transactionDate
- notes
- createdAt
- updatedAt

Tipos:

- INCOME
- EXPENSE
- TRANSFER

---

## Goal

Representa uma meta financeira.

Campos:

- id
- workspaceId
- name
- targetAmount
- currentAmount
- deadline
- description
- createdAt

---

## Investment

Representa um investimento.

Campos:

- id
- workspaceId
- assetName
- ticker
- type
- quantity
- averagePrice
- currentValue
- broker
- createdAt

---

## Subscription

Representa uma assinatura recorrente.

Campos:

- id
- workspaceId
- name
- amount
- recurrence
- nextChargeDate
- categoryId
- createdAt

---

## Debt

Representa uma dívida.

Campos:

- id
- workspaceId
- creditor
- originalAmount
- remainingAmount
- interestRate
- totalInstallments
- remainingInstallments
- createdAt

---

## Notification

Representa alertas do sistema.

Campos:

- id
- workspaceId
- title
- message
- type
- isRead
- createdAt

# Cardinalidade dos Relacionamentos

## User -> WorkspaceMember

1 usuário pode possuir vários relacionamentos com workspaces.

User (1) -> (N) WorkspaceMember

---

## Workspace -> WorkspaceMember

1 workspace pode possuir vários membros.

Workspace (1) -> (N) WorkspaceMember

---

## Workspace -> Account

1 workspace pode possuir várias contas.

Workspace (1) -> (N) Account

---

## Workspace -> Card

1 workspace pode possuir vários cartões.

Workspace (1) -> (N) Card

---

## Workspace -> Category

1 workspace pode possuir várias categorias.

Workspace (1) -> (N) Category

---

## Workspace -> Transaction

1 workspace pode possuir várias transações.

Workspace (1) -> (N) Transaction

---

## Workspace -> Goal

1 workspace pode possuir várias metas.

Workspace (1) -> (N) Goal

---

## Workspace -> Investment

1 workspace pode possuir vários investimentos.

Workspace (1) -> (N) Investment

---

## Workspace -> Subscription

1 workspace pode possuir várias assinaturas.

Workspace (1) -> (N) Subscription

---

## Workspace -> Debt

1 workspace pode possuir várias dívidas.

Workspace (1) -> (N) Debt

---

## Workspace -> Notification

1 workspace pode possuir várias notificações.

Workspace (1) -> (N) Notification

---

## Account -> Transaction

1 conta pode possuir várias transações.

Account (1) -> (N) Transaction

---

## Category -> Transaction

1 categoria pode possuir várias transações.

Category (1) -> (N) Transaction

---

## Card -> Transaction

1 cartão pode possuir várias transações.

Card (1) -> (N) Transaction

# Regras e Restrições de Negócio

## User

- Email deve ser único.
- Nome é obrigatório.
- Senha deve ser armazenada apenas como hash.
- Usuário não pode existir sem email.

---

## Workspace

- Todo workspace deve possuir um proprietário.
- Todo workspace deve possuir um nome.
- Um usuário pode possuir vários workspaces.
- Workspace não pode existir sem owner.
- Todo owner deve possuir um registro correspondente em workspace_members com role OWNER.
---

## WorkspaceMember

- Um usuário não pode ser adicionado duas vezes ao mesmo workspace.
- Todo membro deve possuir um papel (OWNER, ADMIN ou MEMBER).

---

## Account

- Toda conta pertence a um único workspace.
- Nome da conta é obrigatório.
- Saldo inicial não pode ser nulo.
- Conta não pode ser removida se possuir transações.
- currentBalance é atualizado automaticamente a cada movimentação financeira.

---

## Card

- Todo cartão pertence a um workspace.
- Todo cartão deve possuir limite.
- Dia de fechamento é obrigatório.
- Dia de vencimento é obrigatório.
- available_limit é atualizado automaticamente após movimentações do cartão.
---

## Category

- Toda categoria pertence a um workspace.
- Nome da categoria é obrigatório.
- Categoria não pode ser removida se possuir transações vinculadas.
- Não pode existir duas categorias com o mesmo nome dentro do mesmo workspace.
---

## Transaction

- Toda transação pertence a um workspace.
- Toda transação deve possuir valor.
- Valor deve ser maior que zero.
- Toda transação deve possuir data.
- Receita aumenta saldo.
- Despesa reduz saldo.
- Transferência reduz saldo da origem e aumenta saldo do destino.
- INCOME:
    source_account_id = null
    destination_account_id = obrigatório
- EXPENSE:
    source_account_id = obrigatório
    destination_account_id = null
- TRANSFER:
    source_account_id = obrigatório
    destination_account_id = obrigatório
---

## Goal

- Toda meta pertence a um workspace.
- Valor objetivo deve ser maior que zero.
- Data limite é obrigatória.

---

## Investment

- Todo investimento pertence a um workspace.
- Quantidade deve ser maior que zero.
- Preço médio deve ser maior que zero.

---

## Subscription

- Toda assinatura pertence a um workspace.
- Valor deve ser maior que zero.
- Próxima cobrança é obrigatória.

---

## Debt

- Toda dívida pertence a um workspace.
- Valor original deve ser maior que zero.
- Parcelas devem ser maiores que zero.

---

## Notification

- Toda notificação pertence a um workspace.