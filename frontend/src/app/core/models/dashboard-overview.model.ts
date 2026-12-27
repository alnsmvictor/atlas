import { AccountType } from "./account.model";
import { DashboardSummary } from "./dashboard.model";

export interface ExpenseByCategory {
  categoryId: string | null;
  categoryName: string;
  color: string;
  icon: string;
  amount: string;
  transactions: number;
}

export interface MonthlyCashFlow {
  month: string;
  income: number;
  expense: number;
}

export interface RecentTransaction {
  id: string;
  type: string;
  amount: string;
  description: string;
  transactionDate: string;
  installmentsCount?: number | null;
  category: {
    id: string;
    name: string;
    color: string;
    icon: string;
  } | null;
  sourceAccount?: {
    id: string;
    name: string;
  } | null;
  destinationAccount?: {
    id: string;
    name: string;
  } | null;
  card?: {
    id: string;
    name: string;
    brand: string;
  } | null;
  installments?: {
    totalInstallments: number;
  }[];
}

export interface AccountBalance {
  id: string;
  name: string;
  institution: string | null;
  type: AccountType;
  currentBalance: string;
  color: string | null;
  icon: string | null;
}

export interface ExpenseSummaryViewModel {
  realized: number;
  predicted: number;
}

export interface DashboardOverview {
  summary: DashboardSummary;
  expensesByCategory: ExpenseByCategory[];
  predictedExpensesByCategory?: ExpenseByCategory[];
  monthlyCashFlow: MonthlyCashFlow[];
  recentTransactions: RecentTransaction[];
  balancesByAccount: AccountBalance[];
  expenseSummary?: ExpenseSummaryViewModel;
  currentMonthExpense?: string | number;
  currentMonthAccountExpense?: string | number;
  openInvoiceExpense?: string | number;
  cardInvoiceExpense?: string | number;
  selectedMonth?: string;
}
