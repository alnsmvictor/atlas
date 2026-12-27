import { dashboardRepository } from "./dashboard.repository";
import { cardInvoicesService } from "../card-invoices/card-invoices.service";
import { today } from "../../shared/utils/dates";
import { dueService } from "../due/due.service";

interface DashboardPeriodInput {
  month?: string;
  startDate?: string;
  endDate?: string;
}

interface CategoryExpenseItem {
  categoryId: string | null;
  amount: number;
  transactions: number;
}

export class DashboardService {
  async summary(workspaceId: string, period?: { startDate: Date; endDate: Date }) {
    await dueService.run(workspaceId);
    await cardInvoicesService.refreshInvoiceStatuses(workspaceId);
    const accountsBalance = await dashboardRepository.getAccountsBalance(workspaceId);
    const transactionsSummary = await dashboardRepository.getTransactionsSummary(
      workspaceId,
      period?.startDate,
      period?.endDate
    );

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

  async overview(workspaceId: string, periodInput?: DashboardPeriodInput) {
    const requestedPeriod = this.resolvePeriod(periodInput);
    const summary = await this.summary(workspaceId, requestedPeriod);
    const cardInvoices = await dashboardRepository.getCardInvoicesForPeriod(
      workspaceId,
      requestedPeriod.startDate,
      requestedPeriod.endDate
    );
    const expenseSummaryTransactions = await dashboardRepository.getExpenseSummaryTransactions(
      workspaceId,
      requestedPeriod.startDate,
      requestedPeriod.endDate
    );

    const [realizedCategoryExpenses, predictedCategoryExpenses] = await Promise.all(
      (["realized", "predicted"] as const).map(async (view) => {
        const expenses = await dashboardRepository.getExpensesByCategory(
          workspaceId,
          requestedPeriod.startDate,
          requestedPeriod.endDate,
          view
        );

        return expenses.map((item) => ({
          categoryId: item.categoryId,
          amount: Number(item._sum.amount ?? 0),
          transactions: item._count.id,
        }));
      })
    );

    const categoryIds = [...realizedCategoryExpenses, ...predictedCategoryExpenses]
      .map((item) => item.categoryId)
      .filter((id): id is string => Boolean(id));

    const categories = await dashboardRepository.getCategoriesByIds(categoryIds);

    const expensesByCategory = this.hydrateCategoryExpenses(realizedCategoryExpenses, categories);
    const predictedExpensesByCategory = this.hydrateCategoryExpenses(predictedCategoryExpenses, categories);

    const recentTransactions = await dashboardRepository.getRecentTransactions(
      workspaceId,
      requestedPeriod.startDate,
      requestedPeriod.endDate
    );
    const balancesByAccount = await dashboardRepository.getBalancesByAccount(workspaceId);
    const monthlyCashFlow = await this.getMonthlyCashFlow(workspaceId, requestedPeriod);

    const dashboardMonthKey = requestedPeriod.monthKey;
    const currentMonthAccountExpense = Math.max(0, Number(expenseSummaryTransactions.accountExpenses));
    const cardInvoiceExpense = Math.max(
      0,
      cardInvoices.reduce((total, invoice) => total + this.getInvoiceDisplayTotal(invoice), 0)
    );
    const predictedExpense = currentMonthAccountExpense + cardInvoiceExpense;
    const expenseSummary = {
      realized: expenseSummaryTransactions.realized,
      predicted: predictedExpense,
    };
    const normalizedSummary = {
      ...summary,
      expense: predictedExpense,
    };

    return {
      summary: normalizedSummary,
      expensesByCategory,
      predictedExpensesByCategory,
      monthlyCashFlow,
      recentTransactions,
      balancesByAccount,
      expenseSummary,
      currentMonthExpense: currentMonthAccountExpense,
      currentMonthAccountExpense,
      openInvoiceExpense: predictedExpense,
      cardInvoiceExpense,
      selectedMonth: dashboardMonthKey,
    };
  }

  /** Um ano até o mês pedido. A fatura entra no mês em que vence, igual ao total de despesas. */
  private async getMonthlyCashFlow(workspaceId: string, period: { startDate: Date; endDate: Date }) {
    const startDate = new Date(period.startDate.getFullYear(), period.startDate.getMonth() - 11, 1);
    const [transactions, invoices] = await Promise.all([
      dashboardRepository.getMonthlyCashFlow(workspaceId, startDate, period.endDate),
      dashboardRepository.getCardInvoicesForPeriod(workspaceId, startDate, period.endDate),
    ]);
    const months = new Map<string, { month: string; income: number; expense: number }>();
    const add = (date: Date, type: "income" | "expense", amount: number) => {
      const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const current = months.get(month) ?? { month, income: 0, expense: 0 };
      current[type] += amount;
      months.set(month, current);
    };

    transactions.forEach((item) => add(item.transactionDate, item.type === "INCOME" ? "income" : "expense", Number(item.amount)));
    invoices.forEach((invoice) => add(invoice.dueDate, "expense", this.getInvoiceDisplayTotal(invoice)));

    return [...months.values()].sort((first, second) => first.month.localeCompare(second.month));
  }

  private getCurrentPeriod() {
    const now = today();

    return {
      monthKey: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
      startDate: new Date(now.getFullYear(), now.getMonth(), 1),
      endDate: new Date(now.getFullYear(), now.getMonth() + 1, 1),
    };
  }

  private resolvePeriod(periodInput?: DashboardPeriodInput) {
    return this.parseDateRange(periodInput?.startDate, periodInput?.endDate)
      ?? this.parsePeriodMonth(periodInput?.month)
      ?? this.getCurrentPeriod();
  }

  private parseDateRange(startDate?: string, endDate?: string) {
    if (!startDate || !endDate) {
      return null;
    }

    const start = this.parseDateOnly(startDate);
    const end = this.parseDateOnly(endDate);

    if (!start || !end || end <= start) {
      return null;
    }

    return {
      monthKey: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`,
      startDate: start,
      endDate: end,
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

  private parseDateOnly(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return null;
    }

    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  private getInvoiceDisplayTotal(invoice: { totalAmount: unknown }) {
    const totalAmount = Number(invoice.totalAmount ?? 0);

    return Math.max(0, totalAmount);
  }

  private hydrateCategoryExpenses(
    expenses: CategoryExpenseItem[],
    categories: { id: string; name: string; color: string | null; icon: string | null }[]
  ) {
    return expenses.map((item) => {
      const category = categories.find((category) => category.id === item.categoryId);

      return {
        categoryId: item.categoryId,
        categoryName: category?.name ?? "Sem categoria",
        color: category?.color ?? "#22C55E",
        icon: category?.icon ?? "category",
        amount: item.amount,
        transactions: item.transactions,
      };
    });
  }
}

export const dashboardService = new DashboardService();
