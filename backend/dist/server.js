"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const env_1 = require("./config/env");
const auth_routes_1 = require("./modules/auth/auth.routes");
const users_routes_1 = require("./modules/users/users.routes");
const workspaces_routes_1 = require("./modules/workspaces/workspaces.routes");
const accounts_routes_1 = require("./modules/accounts/accounts.routes");
const categories_routes_1 = require("./modules/categories/categories.routes");
const transactions_routes_1 = require("./modules/transactions/transactions.routes");
const dashboard_routes_1 = require("./modules/dashboard/dashboard.routes");
const error_middleware_1 = require("./middlewares/error.middleware");
const goals_routes_1 = require("./modules/goals/goals.routes");
const cards_routes_1 = require("./modules/cards/cards.routes");
const card_invoices_routes_1 = require("./modules/card-invoices/card-invoices.routes");
const subscriptions_routes_1 = require("./modules/subscriptions/subscriptions.routes");
const investments_routes_1 = require("./modules/investments/investments.routes");
const category_spending_routes_1 = require("./modules/category-spending/category-spending.routes");
const app = (0, express_1.default)();
app.use((0, cors_1.default)({
    origin: true,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-workspace-id"],
}));
app.use(express_1.default.json());
app.use("/api/v1/auth", auth_routes_1.authRoutes);
app.use("/api/v1/users", users_routes_1.usersRoutes);
app.use("/api/v1/workspaces", workspaces_routes_1.workspacesRoutes);
app.use("/api/v1/accounts", accounts_routes_1.accountsRoutes);
app.use("/api/v1/categories", categories_routes_1.categoriesRoutes);
app.use("/api/v1/transactions", transactions_routes_1.transactionsRoutes);
app.use("/api/v1/dashboard", dashboard_routes_1.dashboardRoutes);
app.use("/api/v1/goals", goals_routes_1.goalsRoutes);
app.use("/api/v1/cards", cards_routes_1.cardsRoutes);
app.use("/api/v1/subscriptions", subscriptions_routes_1.subscriptionsRoutes);
app.use("/api/v1/investments", investments_routes_1.investmentsRoutes);
app.use("/api/v1/category-spending", category_spending_routes_1.categorySpendingRoutes);
app.use("/api/v1", card_invoices_routes_1.cardInvoicesRoutes);
app.use(error_middleware_1.errorMiddleware);
app.listen(env_1.env.PORT, () => {
    console.log(`🚀 Server running on port ${env_1.env.PORT}`);
});
//# sourceMappingURL=server.js.map