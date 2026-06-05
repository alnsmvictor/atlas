# Atlas - Arquitetura Backend

O Atlas seguirá uma arquitetura em camadas (Layered Architecture).

Cada domínio será organizado em:

- Routes
- Controllers
- Services
- Repositories
- Validations
- Middlewares

Fluxo padrão:

Request
↓
Route
↓
Controller
↓
Service
↓
Repository
↓
Prisma
↓
PostgreSQL

## Estrutura de Pastas

backend/
src/
│
├── modules/
│   ├── auth/
│   ├── users/
│   ├── workspaces/
│   ├── accounts/
│   ├── transactions/
│   ├── categories/
│   ├── cards/
│   ├── goals/
│   ├── investments/
│   ├── subscriptions/
│   ├── debts/
│   └── notifications/
│
├── config/
├── middlewares/
├── prisma/
├── shared/
└── server.ts

## Módulos Principais

### Auth 

Responsável por:

- Login
- Cadastro
- Recuperação de senha
- JWT
- Refresh Token

Arquivos:

- auth.routes.ts
- auth.controller.ts
- auth.service.ts
- auth.repository.ts
---

### Users 

Responsável por:

- Perfil do usuário
- Atualização de dados
- Configurações da conta

Arquivos:

- users.routes.ts
- users.controller.ts
- users.service.ts
- users.repository.ts

---

### Workspaces 

Responsável por:

- Criar workspace
- Editar workspace
- Gerenciar membros
- Convites

Arquivos:

- workspaces.routes.ts
- workspaces.controller.ts
- workspaces.service.ts
- workspaces.repository.ts

---

### Accounts

Responsável por:

- Contas bancárias
- Carteiras
- Saldo

Arquivos:

- accounts.routes.ts
- accounts.controller.ts
- accounts.service.ts
- accounts.repository.ts

### Transactions 

Responsável por:

- Receitas
- Despesas
- Transferências
- Parcelamentos

Arquivos:

- transactions.routes.ts
- transactions.controller.ts
- transactions.service.ts
- transactions.repository.ts

---

### Categories 

Responsável por:

- Categorias
- Subcategorias

Arquivos:

- categories.routes.ts
- categories.controller.ts
- categories.service.ts
- categories.repository.ts

---

### Cards 

Responsável por:

- Cartões de crédito
- Limites
- Faturas

Arquivos:

- cards.routes.ts
- cards.controller.ts
- cards.service.ts
- cards.repository.ts

---

### Goals 

Responsável por:

- Metas financeiras

Arquivos:

- goals.routes.ts
- goals.controller.ts
- goals.service.ts
- goals.repository.ts

---

### Investments 

Responsável por:

- Investimentos
- Patrimônio

Arquivos:

- investments.routes.ts
- investments.controller.ts
- investments.service.ts
- investments.repository.ts

---

### Subscriptions 

Responsável por:

- Assinaturas recorrentes

Arquivos:

- subscriptions.routes.ts
- subscriptions.controller.ts
- subscriptions.service.ts
- subscriptions.repository.ts

---

### Debts 

Responsável por:

- Dívidas
- Financiamentos

Arquivos:

- debts.routes.ts
- debts.controller.ts
- debts.service.ts
- debts.repository.ts

---

### Notifications 

Responsável por:

- Alertas
- Lembretes
- Notificações internas

Arquivos:

- notifications.routes.ts
- notifications.controller.ts
- notifications.service.ts
- notifications.repository.ts

## Regras Arquiteturais

O Atlas seguirá os seguintes princípios:

Separação de responsabilidades.
Baixo acoplamento entre domínios.
Alta coesão dentro de cada domínio.
Regras de negócio centralizadas nos Services.
Acesso a dados centralizado nos Repositories.
APIs RESTful.
Tipagem forte utilizando TypeScript.
Banco de dados acessado exclusivamente através do Prisma.
Código preparado para evolução futura para microsserviços, sem necessidade de reestruturação completa.
Os domínios devem se comunicar através de Services e nunca acessar diretamente Repositories de outros domínios.
Controllers não acessam Prisma diretamente.
Controllers não possuem regras de negócio.
Services concentram regras de negócio.
Repositories são responsáveis pelo acesso aos dados.
Middlewares são responsáveis por autenticação e autorização.
Validações devem ocorrer antes da execução das regras de negócio.
Controllers nunca chamam outros Controllers.
Services nunca chamam Controllers.
Repositories nunca chamam Services.

## Middlewares

### Auth Middleware

Responsável por:

- Validar JWT
- Identificar usuário autenticado

### Workspace Middleware

Responsável por:

- Validar acesso ao workspace

### Error Middleware

Responsável por:

- Padronizar erros da API

### Validation Middleware

Responsável por:

- Validar payloads recebidos

## Validações

As validações serão realizadas utilizando Zod.

Objetivos:

- Validar payloads de entrada
- Garantir tipagem
- Evitar dados inválidos
- Padronizar mensagens de erro

## Persistência

O Atlas utilizará Prisma ORM como camada de acesso ao banco.

Responsabilidades:

- Migrations
- Queries
- Relacionamentos
- Transações de banco

Nenhum módulo deverá acessar o PostgreSQL diretamente.

### Shared

Responsável por:

- Helpers
- Constantes
- Tipagens compartilhadas
- Erros customizados
- Utilitários globais




## Config

Responsável por:

- Variáveis de ambiente
- Configuração do Prisma
- Configuração JWT
- Configuração da aplicação

## Logging

Responsável por:

- Logs da aplicação
- Logs de erro
- Auditoria
- Monitoramento

## Convenções REST

GET     /accounts

GET     /accounts/:id

POST    /accounts

PUT     /accounts/:id

DELETE  /accounts/:id