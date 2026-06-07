type DashboardMoney = number | string | null;

export interface DashboardSummary {
  balance: DashboardMoney;
  accounts: number;
  income: DashboardMoney;
  expense: DashboardMoney;
  transactions: number;
}
