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

  async overview(workspaceId: string, periodMonth?: string) {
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

    const requestedPeriod = this.parsePeriodMonth(periodMonth);
    const openInvoices = requestedPeriod
      ? await dashboardRepository.getOpenCardInvoices(workspaceId, requestedPeriod.startDate, requestedPeriod.endDate)
      : await dashboardRepository.getOpenCardInvoices(workspaceId);
    const dashboardMonthKey = requestedPeriod?.monthKey ?? this.getDashboardMonthKey(monthlyMap, openInvoices);
    const currentMonthAccountExpense = Math.max(0, monthlyMap.get(dashboardMonthKey)?.accountExpense ?? 0);
    const openInvoiceTotal = Math.max(
      0,
      openInvoices.reduce((total, invoice) => total + Number(invoice.totalAmount ?? 0), 0)
    );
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
      selectedMonth: dashboardMonthKey,
    };
  }

  private parsePeriodMonth(periodMonth?: string) {
    if (!periodMonth || !/^\d{4}-\d{2}$/.test(periodMonth)) {
      return null;
    }

    const [year, month] = periodMonth.split("-").map(Number);

    if (month < 1 || month > 12) {
      return null;
    }

    return {
      monthKey: periodMonth,
      startDate: new Date(year, month - 1, 1),
      endDate: new Date(year, month, 1),
    };
  }

  private getDashboardMonthKey(
    monthlyMap: Map<string, { month: string; income: number; expense: number; accountExpense: number }>,
    openInvoices: { dueDate: Date; referenceMonth: number; referenceYear: number }[]
  ) {
    const firstOpenInvoice = openInvoices[0];

    if (firstOpenInvoice) {
      const dueDate = new Date(firstOpenInvoice.dueDate);
      return `${dueDate.getFullYear()}-${String(dueDate.getMonth() + 1).padStart(2, "0")}`;
    }

    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    if (monthlyMap.has(currentMonthKey)) {
      return currentMonthKey;
    }

    const sortedMonths = Array.from(monthlyMap.keys()).sort();
    return sortedMonths[sortedMonths.length - 1] ?? currentMonthKey;
  }
}

export const dashboardService = new DashboardService();
