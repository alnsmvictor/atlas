import { CommonModule } from "@angular/common";
import { Component, OnInit, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { finalize } from "rxjs";
import { DashboardSummary } from "../../../../core/models/dashboard.model";
import { DashboardService } from "../../../../core/services/dashboard.service";
import { WorkspaceService } from "../../../../core/services/workspace.service";

interface SummaryCard {
  icon: string;
  label: string;
  value: string;
  trend: string;
  tone: "primary" | "tertiary" | "error" | "secondary" | "neutral";
}

interface MonthCashFlow {
  label: string;
  income: number;
  expense: number;
  active: boolean;
}

interface CategoryItem {
  label: string;
  value: string;
  rawValue: number;
  tone: "primary" | "tertiary" | "secondary" | "surface";
}

interface AccountBalance {
  id: string;
  name: string;
  institution: string | null;
  type: string;
  currentBalance: string;
  color: string | null;
  icon: string | null;
}

interface DashboardCategory {
  icon?: string | null;
  name?: string | null;
  color?: string | null;
}

interface DashboardAccountRef {
  name?: string | null;
}

interface DashboardTransaction {
  type: string;
  amount: number | string;
  description: string;
  category?: DashboardCategory | null;
  sourceAccount?: DashboardAccountRef | null;
  destinationAccount?: DashboardAccountRef | null;
}

@Component({
  selector: "app-dashboard-page",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./dashboard.page.html",
  styleUrl: "./dashboard.page.scss",
})
export class DashboardPage implements OnInit {
  readonly summaryCards = signal<SummaryCard[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal("");
  readonly recentTransactions = signal<DashboardTransaction[]>([]);
  readonly balancesByAccount = signal<AccountBalance[]>([]);
  readonly monthsRaw = signal<{ month: string; income: number; expense: number }[]>([]);
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly workspaceService: WorkspaceService
  ) { }

  readonly categories = signal<CategoryItem[]>([]);

  readonly months = signal<MonthCashFlow[]>([]);

  ngOnInit(): void {
    const workspaceId = this.workspaceService.getWorkspace();

    if (workspaceId) {
      this.loadSummary();
      return;
    }

    this.workspaceService.getAll().subscribe({
      next: (workspaces) => {
        const firstWorkspace = workspaces[0];

        if (!firstWorkspace) {
          this.errorMessage.set("Nenhum workspace encontrado para carregar o dashboard.");
          return;
        }

        this.workspaceService.saveWorkspace(firstWorkspace.id);
        this.loadSummary();
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel carregar seu workspace.");
      },
    });
  }

  private loadSummary(): void {
    this.isLoading.set(true);
    this.errorMessage.set("");

    this.dashboardService.getOverview().pipe(
      finalize(() => {
        this.isLoading.set(false);
      })
    ).subscribe({
      next: (overview) => {
        this.summaryCards.set(this.buildSummaryCards(overview.summary));
        this.categories.set(this.buildCategories(overview.expensesByCategory));
        this.months.set(this.buildMonths(overview.monthlyCashFlow));
        this.monthsRaw.set(overview.monthlyCashFlow);
        this.months.set(this.buildMonths(overview.monthlyCashFlow));
        this.recentTransactions.set(overview.recentTransactions);
        this.balancesByAccount.set(overview.balancesByAccount);
      },
      error: (error) => {
        console.error("erro dashboard:", error);
        this.errorMessage.set("Nao foi possivel carregar o resumo financeiro.");
      },
    });
  }

  private buildSummaryCards(summary: DashboardSummary): SummaryCard[] {
    return [
      { icon: "account_balance", label: "Patrimonio Liquido", value: this.formatCurrency(summary.balance), trend: "Atual", tone: "primary" },
      { icon: "wallet", label: "Saldo Disponivel", value: this.formatCurrency(summary.balance), trend: `${summary.accounts ?? 0} contas`, tone: "tertiary" },
      { icon: "trending_up", label: "Renda Mensal", value: this.formatCurrency(summary.income), trend: "Receitas", tone: "primary" },
      { icon: "trending_down", label: "Gastos Mensais", value: this.formatCurrency(summary.expense), trend: "Despesas", tone: "error" },
      { icon: "receipt_long", label: "Transacoes", value: String(summary.transactions ?? 0), trend: "Movimentacoes", tone: "secondary" },
      { icon: "account_balance_wallet", label: "Contas", value: String(summary.accounts ?? 0), trend: "Ativas", tone: "neutral" },
    ];
  }

  formatCurrency(value: number | string | null): string {
    const amount = Number(value ?? 0);

    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(Number.isFinite(amount) ? amount : 0);
  }

  private buildCategories(expensesByCategory: { categoryName: string; amount: number | string }[]): CategoryItem[] {
    return expensesByCategory.map((item, index) => ({
      label: item.categoryName,
      value: this.formatCurrency(item.amount),
      rawValue: Number(item.amount ?? 0),
      tone: index === 0 ? "primary" : index === 1 ? "tertiary" : index === 2 ? "secondary" : "surface",
    }));
  }

  totalExpensesByCategory(): string {
    const total = this.categories().reduce((sum, category) => {
      return sum + Number(category.rawValue ?? 0);
    }, 0);

    return this.formatCurrency(total);
  }

  visibleCategories(): CategoryItem[] {
    return this.categories().slice(0, 4);
  }

  visibleRecentTransactions(): DashboardTransaction[] {
    return this.recentTransactions().slice(0, 4);
  }

  visibleBalancesByAccount(): AccountBalance[] {
    return this.balancesByAccount().slice(0, 5);
  }

  hasMoreTransactions(): boolean {
    return this.recentTransactions().length > this.visibleRecentTransactions().length;
  }

  hasMoreAccounts(): boolean {
    return this.balancesByAccount().length > this.visibleBalancesByAccount().length;
  }

  private buildMonths(monthlyCashFlow: { month: string; income: number; expense: number }[]): MonthCashFlow[] {
    const maxValue = Math.max(
      ...monthlyCashFlow.map((item) => Math.max(item.income, item.expense)),
      1
    );

    return monthlyCashFlow.map((item, index) => ({
      label: this.formatMonth(item.month),
      income: (item.income / maxValue) * 100,
      expense: (item.expense / maxValue) * 100,
      active: index === monthlyCashFlow.length - 1,
    }));
  }

  private formatMonth(month: string): string {
    const [year, monthNumber] = month.split("-");
    const date = new Date(Number(year), Number(monthNumber) - 1, 1);

    return new Intl.DateTimeFormat("pt-BR", {
      month: "short",
    }).format(date).replace(".", "");
  }

  getTransactionIcon(type: string): string {
    switch (type) {
      case "INCOME":
        return "trending_up";

      case "EXPENSE":
        return "trending_down";

      case "TRANSFER":
        return "swap_horiz";

      default:
        return "payments";
    }
  }

  getTransactionIconName(transaction: DashboardTransaction): string {
    if (transaction.category?.icon === "utensils") {
      return "restaurant";
    }

    return transaction.category?.icon || this.getTransactionIcon(transaction.type);
  }

  getTransactionIconColor(transaction: DashboardTransaction): string {
    return transaction.category?.color || this.getTransactionToneColor(transaction.type);
  }

  getTransactionIconBackground(transaction: DashboardTransaction): string {
    const color = this.getTransactionIconColor(transaction);

    return `${color}20`;
  }

  getTransactionToneColor(type: string): string {
    if (type === "INCOME") return "#22C55E";
    if (type === "EXPENSE") return "#BA1A1A";
    if (type === "TRANSFER") return "#475569";

    return "#475569";
  }

  getTransactionSubtitle(transaction: DashboardTransaction): string {
    if (transaction.category?.name) {
      return transaction.category.name;
    }

    if (transaction.type === "TRANSFER") {
      return `${transaction.sourceAccount?.name} → ${transaction.destinationAccount?.name}`;
    }

    if (transaction.type === "INCOME") {
      return transaction.destinationAccount?.name ?? "Receita";
    }

    if (transaction.type === "EXPENSE") {
      return transaction.sourceAccount?.name ?? "Despesa";
    }

    return "";
  }

  getAccountTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      CHECKING: "Conta Corrente",
      SAVINGS: "Poupança",
      INVESTMENT: "Investimento",
      CASH: "Dinheiro",
    };

    return labels[type] ?? type;
  }

  netCashFlow(): string {
    const total = this.monthsRaw().reduce((sum, item) => sum + item.income - item.expense, 0);
    return this.formatCurrency(total);
  }
}
