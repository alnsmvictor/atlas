import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { authRoutes } from "./modules/auth/auth.routes";
import { usersRoutes } from "./modules/users/users.routes";
import { workspacesRoutes } from "./modules/workspaces/workspaces.routes";
import { accountsRoutes } from "./modules/accounts/accounts.routes";
import { categoriesRoutes } from "./modules/categories/categories.routes";
import { transactionsRoutes } from "./modules/transactions/transactions.routes";
import { dashboardRoutes } from "./modules/dashboard/dashboard.routes";
import { errorMiddleware, notFoundMiddleware } from "./middlewares/error.middleware";
import { goalsRoutes } from "./modules/goals/goals.routes";
import { cardsRoutes } from "./modules/cards/cards.routes";
import { cardInvoicesRoutes } from "./modules/card-invoices/card-invoices.routes";
import { subscriptionsRoutes } from "./modules/subscriptions/subscriptions.routes";
import { investmentsRoutes } from "./modules/investments/investments.routes";
import { categorySpendingRoutes } from "./modules/category-spending/category-spending.routes";
import { shoppingListsRoutes } from "./modules/shopping-lists/shopping-lists.routes";

export const app = express();

// O Render fica na frente da API: sem isto, todo mundo teria o mesmo endereço no limite de tentativas.
app.set("trust proxy", 1);

const allowedOrigins = ["http://localhost:4200", env.APP_URL, ...env.CORS_ORIGINS].filter(Boolean);

if (!env.APP_URL && !env.CORS_ORIGINS.length) {
  console.warn("APP_URL não definida: a API está aceitando chamadas de qualquer site.");
}

app.use(helmet());
app.use(cors({
  origin: env.APP_URL || env.CORS_ORIGINS.length ? allowedOrigins : true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "x-workspace-id"],
}));

// Só os itens da lista de compras recebem foto; o resto da API continua com o limite pequeno.
app.use("/api/v1/shopping-lists", express.json({ limit: "2mb" }));
app.use(express.json());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", usersRoutes);
app.use("/api/v1/workspaces", workspacesRoutes);
app.use("/api/v1/accounts", accountsRoutes);
app.use("/api/v1/categories", categoriesRoutes);
app.use("/api/v1/transactions", transactionsRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);
app.use("/api/v1/goals", goalsRoutes);
app.use("/api/v1/cards", cardsRoutes);
app.use("/api/v1/subscriptions", subscriptionsRoutes);
app.use("/api/v1/investments", investmentsRoutes);
app.use("/api/v1/category-spending", categorySpendingRoutes);
app.use("/api/v1/shopping-lists", shoppingListsRoutes);
app.use("/api/v1", cardInvoicesRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);
