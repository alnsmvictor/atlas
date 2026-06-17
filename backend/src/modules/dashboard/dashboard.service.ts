import { dashboardRepository } from "./dashboard.repository";

export class DashboardService {
  async summary(workspaceId: string) {
    const accountsBalance = await dashboardRepository.getAccountsBalance(workspaceId);
    const transactionsSummary = await dashboardRepository.getTransactionsSummary(workspaceId);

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

  async overview(workspaceId: string) {
    const summary = await this.summary(workspaceId);

    const expensesByCategoryRaw = await dashboardRepository.getExpensesByCategory(workspaceId);

    const categoryIds = expensesByCategoryRaw
      .map((item) => item.categoryId)
      .filter((id): id is string => Boolean(id));

    const categories = await dashboardRepository.getCategoriesByIds(categoryIds);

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

    const recentTransactions = await dashboardRepository.getRecentTransactions(workspaceId);
    const balancesByAccount = await dashboardRepository.getBalancesByAccount(workspaceId);
    const monthlyCashFlowRaw = await dashboardRepository.getMonthlyCashFlow(workspaceId);
    const monthlyMap = new Map<string, { month: string; income: number; expense: number; accountExpense: number }>();

    monthlyCashFlowRaw.forEach((transaction) => {
      const date = new Date(transaction.transactionDate);
      const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

      const current = monthlyMap.get(month) ?? {
        month,
        income: 0,
        expense: 0,
        accountExpense: 0,
      };

      if (transaction.type === "INCOME") {
        current.income += Number(transaction.amount);
      }

      if (transaction.type === "EXPENSE") {
        current.expense += Number(transaction.amount);

        if (!transaction.cardId) {
          current.accountExpense += Number(transaction.amount);
        }
      }

      monthlyMap.set(month, current);
    });

    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const currentMonthAccountExpense = Math.max(0, monthlyMap.get(currentMonthKey)?.accountExpense ?? 0);
    const openInvoiceInstallments = await dashboardRepository.getOpenCardInvoiceInstallmentsTotal(workspaceId);
    const openInvoiceTotal = Math.max(0, Number(openInvoiceInstallments._sum.amount ?? 0));
    const totalProjectedExpense = currentMonthAccountExpense + openInvoiceTotal;

    return {
      summary,
      expensesByCategory,
      monthlyCashFlow: Array.from(monthlyMap.values()).map(({ month, income, expense }) => ({
        month,
        income,
        expense,
      })),
      recentTransactions,
      balancesByAccount,
      currentMonthAccountExpense,
      openInvoiceExpense: openInvoiceTotal,
      projectedCardExpense: totalProjectedExpense,
    };
  }
}

export const dashboardService = new DashboardService();
