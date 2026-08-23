"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dashboardService = exports.DashboardService = void 0;
const dashboard_repository_1 = require("./dashboard.repository");
const card_invoices_service_1 = require("../card-invoices/card-invoices.service");
const subscriptions_service_1 = require("../subscriptions/subscriptions.service");
class DashboardService {
    async summary(workspaceId, period) {
        await subscriptions_service_1.subscriptionsService.processDueSubscriptions(workspaceId);
        await card_invoices_service_1.cardInvoicesService.refreshInvoiceStatuses(workspaceId);
        const accountsBalance = await dashboard_repository_1.dashboardRepository.getAccountsBalance(workspaceId);
        const transactionsSummary = await dashboard_repository_1.dashboardRepository.getTransactionsSummary(workspaceId, period?.startDate, period?.endDate);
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
    async overview(workspaceId, periodInput) {
        await subscriptions_service_1.subscriptionsService.processDueSubscriptions(workspaceId);
        await card_invoices_service_1.cardInvoicesService.refreshInvoiceStatuses(workspaceId);
        const requestedPeriod = this.resolvePeriod(periodInput);
        const summary = await this.summary(workspaceId, requestedPeriod);
        const { month: referenceMonth, year: referenceYear } = this.getPeriodReference(requestedPeriod.monthKey);
        const periodCardInvoices = await dashboard_repository_1.dashboardRepository.getCardInvoicesForPeriod(workspaceId, requestedPeriod.startDate, requestedPeriod.endDate, referenceMonth, referenceYear);
        const currentOpenInvoices = this.isCurrentPeriod(requestedPeriod)
            ? await dashboard_repository_1.dashboardRepository.getOpenCardInvoices(workspaceId)
            : [];
        const cardInvoices = this.mergeInvoices([
            ...periodCardInvoices,
            ...currentOpenInvoices,
        ]);
        const expenseSummaryTransactions = await dashboard_repository_1.dashboardRepository.getExpenseSummaryTransactions(workspaceId, requestedPeriod.startDate, requestedPeriod.endDate);
        const expensesByCategoryRaw = await dashboard_repository_1.dashboardRepository.getExpensesByCategory(workspaceId, requestedPeriod.startDate, requestedPeriod.endDate);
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
            .filter((id) => Boolean(id));
        const categories = await dashboard_repository_1.dashboardRepository.getCategoriesByIds(categoryIds);
        const expensesByCategory = this.hydrateCategoryExpenses(realizedCategoryExpenses, categories);
        const predictedExpensesByCategory = this.hydrateCategoryExpenses(predictedCategoryExpenses, categories);
        const recentTransactions = await dashboard_repository_1.dashboardRepository.getRecentTransactions(workspaceId, requestedPeriod.startDate, requestedPeriod.endDate);
        const balancesByAccount = await dashboard_repository_1.dashboardRepository.getBalancesByAccount(workspaceId);
        const monthlyCashFlowRaw = await dashboard_repository_1.dashboardRepository.getMonthlyCashFlow(workspaceId);
        const monthlyMap = new Map();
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
        const cardInvoiceExpense = Math.max(0, invoiceCategoryExpenses.reduce((total, item) => total + item.amount, 0));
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
    getPeriodReference(monthKey) {
        const [year, month] = monthKey.split("-").map(Number);
        return {
            month,
            year,
        };
    }
    getCurrentPeriod() {
        const now = new Date();
        return {
            monthKey: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
            startDate: new Date(now.getFullYear(), now.getMonth(), 1),
            endDate: new Date(now.getFullYear(), now.getMonth() + 1, 1),
        };
    }
    resolvePeriod(periodInput) {
        return this.parseDateRange(periodInput?.startDate, periodInput?.endDate)
            ?? this.parsePeriodMonth(periodInput?.month)
            ?? this.getCurrentPeriod();
    }
    parseDateRange(startDate, endDate) {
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
    parsePeriodMonth(periodMonth) {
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
    parseDateOnly(value) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return null;
        }
        const [year, month, day] = value.split("-").map(Number);
        return new Date(year, month - 1, day);
    }
    getInvoiceDisplayTotal(invoice) {
        const totalAmount = Number(invoice.totalAmount ?? 0);
        const installmentsTotal = (invoice.installments ?? []).reduce((total, installment) => total + Number(installment.amount ?? 0), 0);
        // Quando ha parcelas vinculadas, elas sao a fonte correta do valor mensal da fatura.
        return Math.max(0, invoice.installments?.length ? installmentsTotal : totalAmount);
    }
    isCurrentPeriod(period) {
        const today = new Date();
        const currentMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        const currentMonthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1);
        return period.startDate.getTime() === currentMonthStart.getTime()
            && period.endDate.getTime() === currentMonthEnd.getTime();
    }
    mergeInvoices(invoices) {
        const invoiceMap = new Map();
        invoices.forEach((invoice) => {
            invoiceMap.set(invoice.id, invoice);
        });
        return Array.from(invoiceMap.values());
    }
    hydrateCategoryExpenses(expenses, categories) {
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
    mergeCategoryExpenses(expenses) {
        const categoryMap = new Map();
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
    async getInvoiceCategoryExpenses(workspaceId, invoices) {
        const expenses = [];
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
            const cycleExpenses = await dashboard_repository_1.dashboardRepository.getCardExpensesForInvoiceCycle(workspaceId, invoice.cardId, cycleStart, cycleEnd);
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
    getInvoiceCycleStart(closingDate) {
        return new Date(closingDate.getFullYear(), closingDate.getMonth() - 1, closingDate.getDate() + 1);
    }
    addDays(date, days) {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
    }
}
exports.DashboardService = DashboardService;
exports.dashboardService = new DashboardService();
//# sourceMappingURL=dashboard.service.js.map