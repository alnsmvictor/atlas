# Atlas - Frontend Guidelines

## Objetivo

Criar o frontend do Atlas consumindo a API já existente do backend.

O frontend deve seguir o protótipo visual já criado para o projeto, mantendo uma aparência moderna, limpa e próxima de aplicativos bancários.

## Stack

- Angular
- TypeScript
- HTML
- SCSS ou CSS
- Capacitor futuramente para mobile
- Consumo de API REST

## Identidade Visual

O Atlas deve utilizar majoritariamente:

- Verde
- Branco
- Cinza
- Preto em textos principais

O visual deve transmitir:

- Modernidade
- Clareza
- Segurança
- Organização financeira
- Simplicidade de uso

## Regras para a IA/Codex

A IA deve:

- Respeitar a estrutura do projeto Angular.
- Criar código limpo e modular.
- Não alterar o backend sem solicitação.
- Não alterar contratos da API sem aprovação.
- Não criar endpoints inexistentes.
- Utilizar os endpoints documentados.
- Separar services, pages, components e models.
- Evitar código duplicado.
- Manter responsividade para desktop e mobile.

## API Base

```txt
http://localhost:3000/api/v1

Autenticação

Após login, o frontend recebe:

{
  "user": {
    "id": "uuid",
    "name": "Victor",
    "email": "victor@email.com"
  },
  "accessToken": "jwt"
}

O token deve ser enviado em rotas protegidas:

Authorization: Bearer TOKEN
Workspace

Após login, o frontend deve buscar:

GET /workspaces

O workspace selecionado deve ser enviado nas rotas financeiras:

x-workspace-id: WORKSPACE_ID
Endpoints Disponíveis
Auth
POST /auth/register
POST /auth/login
Users
GET /users/me
Workspaces
GET /workspaces
Accounts
POST /accounts
GET /accounts
GET /accounts/:id
Categories
POST /categories
GET /categories
Transactions
POST /transactions
GET /transactions
Dashboard
GET /dashboard/summary
Estrutura Recomendada do Frontend
frontend/src/app
├── core
│   ├── interceptors
│   ├── guards
│   └── services
│
├── shared
│   ├── components
│   ├── models
│   └── utils
│
├── features
│   ├── auth
│   ├── dashboard
│   ├── accounts
│   ├── transactions
│   ├── categories
│   └── workspaces
│
└── layout
Telas Iniciais
Login

Responsável por:

Receber email e senha
Chamar POST /auth/login
Salvar token
Buscar workspaces
Redirecionar para dashboard
Dashboard

Responsável por:

Exibir saldo total
Exibir total de receitas
Exibir total de despesas
Exibir quantidade de contas
Exibir quantidade de transações
Consumir GET /dashboard/summary
Accounts

Responsável por:

Listar contas
Criar conta
Exibir saldo atual
Exibir instituição
Exibir tipo da conta
Transactions

Responsável por:

Listar transações
Criar receita
Criar despesa
Criar transferência
Selecionar conta de origem/destino
Selecionar categoria
Categories

Responsável por:

Listar categorias
Criar categoria
Definir nome, tipo, cor e ícone
Fluxo Principal
Login
↓
Salvar accessToken
↓
GET /workspaces
↓
Selecionar workspace
↓
Salvar workspaceId
↓
GET /dashboard/summary
↓
Exibir Dashboard
Regras de Implementação
Usar services Angular para comunicação HTTP.
Usar interceptor para enviar Authorization automaticamente.
Usar interceptor ou service centralizado para enviar x-workspace-id.
Criar models TypeScript para respostas da API.
Não deixar lógica de API dentro dos componentes.
Componentes devem focar em exibição e interação.
Services devem focar em comunicação com API.
Guards devem proteger rotas privadas.