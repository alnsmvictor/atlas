import { dashboardRepository } from "./dashboard.repository";
import { cardInvoicesService } from "../card-invoices/card-invoices.service";
import { subscriptionsService } from "../subscriptions/subscriptions.service";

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
    await subscriptionsService.processDueSubscriptions(workspaceId);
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
    await subscriptionsService.processDueSubscriptions(workspaceId);
    await cardInvoicesService.refreshInvoiceStatuses(workspaceId);
    const requestedPeriod = this.resolvePeriod(periodInput);
    const summary = await this.summary(workspaceId, requestedPeriod);
    const { month: referenceMonth, year: referenceYear } = this.getPeriodReference(requestedPeriod.monthKey);
    const periodCardInvoices = await dashboardRepository.getCardInvoicesForPeriod(
      workspaceId,
      requestedPeriod.startDate,
      requestedPeriod.endDate,
      referenceMonth,
      referenceYear
    );
    const currentOpenInvoices = this.isCurrentPeriod(requestedPeriod)
      ? await dashboardRepository.getOpenCardInvoices(workspaceId)
      : [];
    const cardInvoices = this.mergeInvoices([
      ...periodCardInvoices,
      ...currentOpenInvoices,
    ]);
    const expenseSummaryTransactions = await dashboardRepository.getExpenseSummaryTransactions(
      workspaceId,
      requestedPeriod.startDate,
      requestedPeriod.endDate
    );

    const expensesByCategoryRaw = await dashboardRepository.getExpensesByCategory(
      workspaceId,
      requestedPeriod.startDate,
      requestedPeriod.endDate
    );

    const realizedCategoryExpenses = expensesByCategoryRaw.map((item) => ({
      categoryId: item.categoryId,
      amount: Number(item._sum.amount ?? 0),
      transactions: item._count.id,
    }));
    const invoiceCategoryExpenses = await this.getInvoiceCategoryExpenses(workspaceId, cardInvoices);
    const predictedCategoryExpenses = this.mergeCategoryExpenses([
      ...realizedCategoryExpenses,
      ...invoiceCategoryExpenses,
    ]);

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

    const dashboardMonthKey = requestedPeriod.monthKey;
    const currentMonthAccountExpense = Math.max(0, Number(expenseSummaryTransactions.accountExpenses));
    const cardInvoiceExpense = Math.max(
      0,
      invoiceCategoryExpenses.reduce((total, item) => total + item.amount, 0)
    );
    const predictedExpense = currentMonthAccountExpense + cardInvoiceExpense;
    const expenseSummary = {
      realized: currentMonthAccountExpense,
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
      monthlyCashFlow: Array.from(monthlyMap.values()).map(({ month, income, expense }) => ({
        month,
        income,
        expense,
      })),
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

  private getPeriodReference(monthKey: string) {
    const [year, month] = monthKey.split("-").map(Number);

    return {
      month,
      year,
    };
  }

  private getCurrentPeriod() {
    const now = new Date();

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

  private getInvoiceDisplayTotal(invoice: { totalAmount: unknown; installments?: { amount: unknown }[] }) {
    const totalAmount = Number(invoice.totalAmount ?? 0);
    const installmentsTotal = (invoice.installments ?? []).reduce(
      (total, installment) => total + Number(installment.amount ?? 0),
      0
    );

    // Quando ha parcelas vinculadas, elas sao a fonte correta do valor mensal da fatura.
    return Math.max(0, invoice.installments?.length ? installmentsTotal : totalAmount);
  }

  private isCurrentPeriod(period: { startDate: Date; endDate: Date }) {
    const today = new Date();
    const currentMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const currentMonthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1);

    return period.startDate.getTime() === currentMonthStart.getTime()
      && period.endDate.getTime() === currentMonthEnd.getTime();
  }

  private mergeInvoices<T extends { id: string }>(invoices: T[]): T[] {
    const invoiceMap = new Map<string, T>();

    invoices.forEach((invoice) => {
      invoiceMap.set(invoice.id, invoice);
    });

    return Array.from(invoiceMap.values());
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

  private mergeCategoryExpenses(expenses: CategoryExpenseItem[]): CategoryExpenseItem[] {
    const categoryMap = new Map<string, CategoryExpenseItem>();

    expenses.forEach((item) => {
      const key = item.categoryId ?? "__uncategorized__";
      const current = categoryMap.get(key) ?? {
        categoryId: item.categoryId,
        amount: 0,
        transactions: 0,
      };

      current.amount += item.amount;
      current.transactions += item.transactions;
      categoryMap.set(key, current);
    });

    return Array.from(categoryMap.values());
  }

  private async getInvoiceCategoryExpenses(
    workspaceId: string,
    invoices: {
      cardId: string;
      closingDate: Date;
      openingDate?: Date;
      totalAmount: unknown;
      installments?: { amount: unknown; transaction?: { categoryId: string | null } | null }[];
    }[]
  ): Promise<CategoryExpenseItem[]> {
    const expenses: CategoryExpenseItem[] = [];

    for (const invoice of invoices) {
      if (this.getInvoiceDisplayTotal(invoice) <= 0) {
        continue;
      }

      if (invoice.installments?.length) {
        invoice.installments.forEach((installment) => {
          expenses.push({
            categoryId: installment.transaction?.categoryId ?? null,
            amount: Number(installment.amount ?? 0),
            transactions: 1,
          });
        });
        continue;
      }

      const cycleStart = invoice.openingDate ?? this.getInvoiceCycleStart(invoice.closingDate);
      const cycleEnd = this.addDays(invoice.closingDate, 1);
      const cycleExpenses = await dashboardRepository.getCardExpensesForInvoiceCycle(
        workspaceId,
        invoice.cardId,
        cycleStart,
        cycleEnd
      );

      cycleExpenses.forEach((transaction) => {
        const installmentsCount = Math.max(1, Number(transaction.installmentsCount ?? 1));

        expenses.push({
          categoryId: transaction.categoryId,
          amount: Number(transaction.amount ?? 0) / installmentsCount,
          transactions: 1,
        });
      });
    }

    return this.mergeCategoryExpenses(expenses);
  }

  private getInvoiceCycleStart(closingDate: Date) {
    return new Date(
      closingDate.getFullYear(),
      closingDate.getMonth() - 1,
      closingDate.getDate() + 1
    );
  }

  private addDays(date: Date, days: number) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  }
}

export const dashboardService = new DashboardService();
