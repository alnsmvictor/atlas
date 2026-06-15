"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dashboardService = exports.DashboardService = void 0;
const dashboard_repository_1 = require("./dashboard.repository");
class DashboardService {
    async summary(workspaceId) {
        const accountsBalance = await dashboard_repository_1.dashboardRepository.getAccountsBalance(workspaceId);
        const transactionsSummary = await dashboard_repository_1.dashboardRepository.getTransactionsSummary(workspaceId);
        const income = transactionsSummary.find((item) => item.type === "INCOME")?._sum.amount ?? 0;
        const expense = transactionsSummary.find((item) => item.type === "EXPENSE")?._sum.amount ?? 0;
        const transactions = transactionsSummary.reduce((total, item) => total + item._count.id, 0);
        return {
            balance: accountsBalance._sum.currentBalance ?? 0,
            accounts: accountsBalance._count.id,
            income,
            expense,
            transactions,
        };
    }
    async overview(workspaceId) {
        const summary = await this.summary(workspaceId);
        const expensesByCategoryRaw = await dashboard_repository_1.dashboardRepository.getExpensesByCategory(workspaceId);
        const categoryIds = expensesByCategoryRaw
            .map((item) => item.categoryId)
            .filter((id) => Boolean(id));
        const categories = await dashboard_repository_1.dashboardRepository.getCategoriesByIds(categoryIds);
        const expensesByCategory = expensesByCategoryRaw.map((item) => {
            const category = categories.find((category) => category.id === item.categoryId);
            return {
                categoryId: item.categoryId,
                categoryName: category?.name ?? "Sem categoria",
                color: category?.color ?? "#22C55E",
                icon: category?.icon ?? "category",
                amount: item._sum.amount ?? 0,
                transactions: item._count.id,
            };
        });
        const recentTransactions = await dashboard_repository_1.dashboardRepository.getRecentTransactions(workspaceId);
        const balancesByAccount = await dashboard_repository_1.dashboardRepository.getBalancesByAccount(workspaceId);
        const monthlyCashFlowRaw = await dashboard_repository_1.dashboardRepository.getMonthlyCashFlow(workspaceId);
        const now = new Date();
        const projectedCardExpenses = await dashboard_repository_1.dashboardRepository.getProjectedCardExpensesByDueDate(workspaceId, new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 1));
        const monthlyMap = new Map();
        monthlyCashFlowRaw.forEach((transaction) => {
            const date = new Date(transaction.transactionDate);
            const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
            const current = monthlyMap.get(month) ?? {
                month,
                income: 0,
                expense: 0,
            };
            if (transaction.type === "INCOME") {
                current.income += Number(transaction.amount);
            }
            if (transaction.type === "EXPENSE") {
                current.expense += Number(transaction.amount);
            }
            monthlyMap.set(month, current);
        });
        return {
            summary,
            expensesByCategory,
            monthlyCashFlow: Array.from(monthlyMap.values()),
            recentTransactions,
            balancesByAccount,
            projectedCardExpense: projectedCardExpenses._sum.totalAmount ?? 0,
        };
    }
}
exports.DashboardService = DashboardService;
exports.dashboardService = new DashboardService();
//# sourceMappingURL=dashboard.service.js.map