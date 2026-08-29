import "dotenv/config";
import cors from "cors";
import express from "express";
import { env } from "./config/env";
import { authRoutes } from "./modules/auth/auth.routes";
import { usersRoutes } from "./modules/users/users.routes";
import { workspacesRoutes } from "./modules/workspaces/workspaces.routes";
import { accountsRoutes } from "./modules/accounts/accounts.routes";
import { categoriesRoutes } from "./modules/categories/categories.routes";
import { transactionsRoutes } from "./modules/transactions/transactions.routes";
import { dashboardRoutes } from "./modules/dashboard/dashboard.routes";
import { errorMiddleware } from "./middlewares/error.middleware";
import { goalsRoutes } from "./modules/goals/goals.routes";
import { cardsRoutes } from "./modules/cards/cards.routes";
import { cardInvoicesRoutes } from "./modules/card-invoices/card-invoices.routes";
import { subscriptionsRoutes } from "./modules/subscriptions/subscriptions.routes";
import { investmentsRoutes } from "./modules/investments/investments.routes";
import { categorySpendingRoutes } from "./modules/category-spending/category-spending.routes";

const app = express();

app.use(cors({
  origin:true ,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "x-workspace-id"],
}));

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
app.use("/api/v1", cardInvoicesRoutes);

app.use(errorMiddleware);

app.listen(env.PORT, () => {
  console.log(`🚀 Server running on port ${env.PORT}`);
});
