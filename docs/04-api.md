# Atlas - API REST

## Convenções

Base URL:

/api/v1

Autenticação:

Bearer Token (JWT)

Formato:

JSON

---

# Regras de Negócio - Sprint 1

## Cadastro de Usuário

Ao realizar o cadastro, o sistema deverá:

1. Criar o usuário.
2. Criar automaticamente um workspace do tipo PERSONAL.
3. Definir o usuário como OWNER do workspace.
4. Gerar Access Token.
5. Gerar Refresh Token.
6. Retornar os dados iniciais necessários para acesso ao sistema.

---

Workspace padrão:

{
"name": "Meu Financeiro",
"type": "PERSONAL"
}

---

Relacionamento criado automaticamente:

{
"role": "OWNER"
}


# Auth

## POST /auth/register

Descrição:

Cria um novo usuário.

Request:

{
"name": "Victor",
"email": "victor@email.com",
"password": "12345678"
}

Response:

{
  "user": {
    "id": "uuid",
    "name": "Victor",
    "email": "victor@email.com"
  },
  "workspace": {
    "id": "uuid",
    "name": "Meu Financeiro",
    "type": "PERSONAL"
  },
  "accessToken": "jwt",
  "refreshToken": "jwt"
}

---

## POST /auth/login

Descrição:

Realiza autenticação.

Request:

{
"email": "victor@email.com",
"password": "12345678"
}

Response:

{
"accessToken": "jwt",
"refreshToken": "jwt"
}

---

## POST /auth/refresh

Descrição:

Gera novo access token.

Request:

{
"refreshToken": "jwt"
}

Response:

{
"accessToken": "jwt"
}

## POST /auth/logout

Descrição:

Invalida refresh token atual.

Request:

{
  "refreshToken": "jwt"
}

Response:

{
  "message": "Logout realizado com sucesso"
}

# Users

## GET /users/me

Descrição:

Retorna usuário autenticado.

Headers:

Authorization: Bearer TOKEN

Response:

{
"id": "uuid",
"name": "Victor",
"email": "victor@email.com"
}

---

## PUT /users/me

Descrição:

Atualiza dados do usuário.

Request:

{
"name": "Victor Alonso"
}

Response:

{
"message": "Usuário atualizado com sucesso"
}


# Workspaces

## POST /workspaces

Descrição:

Cria um workspace.

Request:

{
"name": "Financeiro Pessoal",
"type": "PERSONAL"
}

Response:

[
  {
    "id": "uuid",
    "name": "Financeiro Pessoal",
    "type": "PERSONAL",
    "role": "OWNER"
  }
]

---

## GET /workspaces

Descrição:

Lista workspaces do usuário.

Response:

[
{
"id": "uuid",
"name": "Financeiro Pessoal",
"type": "PERSONAL"
}
]

---

## GET /workspaces/:id

Descrição:

Obtém detalhes de um workspace.

---

## PUT /workspaces/:id

Descrição:

Atualiza um workspace.

---

## DELETE /workspaces/:id

Descrição:

Remove um workspace.

## Respostas de Erro

Formato padrão:

{
  "message": "Descrição do erro",
  "statusCode": 400
}

## Endpoints Protegidos

Todos os endpoints protegidos exigem:

Authorization: Bearer TOKEN

# Endpoints Implementados

## Auth

POST /api/v1/auth/register
POST /api/v1/auth/login

## Users

GET /api/v1/users/me

## Workspaces

GET /api/v1/workspaces

## Accounts

POST /api/v1/accounts
GET /api/v1/accounts
GET /api/v1/accounts/:id

## Categories

POST /api/v1/categories
GET /api/v1/categories

## Transactions

POST /api/v1/transactions
GET /api/v1/transactions

## Dashboard

GET /api/v1/dashboard/summary