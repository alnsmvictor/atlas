import { CommonModule } from "@angular/common";
import { Component, OnDestroy, OnInit, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Subscription, catchError, finalize, forkJoin, of } from "rxjs";
import { Card, CardInvoice } from "../../../../core/models/card.model";
import { DashboardOverview, RecentTransaction } from "../../../../core/models/dashboard-overview.model";
import { DashboardSummary } from "../../../../core/models/dashboard.model";
import { Goal } from "../../../../core/models/goal.model";
import { CardsService } from "../../../../core/services/cards.service";
import { DashboardPeriodService } from "../../../../core/services/dashboard-period.service";
import { DashboardService } from "../../../../core/services/dashboard.service";
import { GoalsService } from "../../../../core/services/goals.service";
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
  id: string | null;
  label: string;
  value: string;
  rawValue: number;
  color: string;
  icon: string;
  percentage: number;
  percentageLabel: string;
  offset: number;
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

type ExpenseSummaryView = "actual" | "invoice";

@Component({
  selector: "app-dashboard-page",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./dashboard.page.html",
  styleUrl: "./dashboard.page.scss",
})
export class DashboardPage implements OnInit, OnDestroy {
  readonly summaryCards = signal<SummaryCard[]>([]);
  readonly isLoading = signal(false);
  readonly hasLoadedOnce = signal(false);
  readonly errorMessage = signal("");
  readonly recentTransactions = signal<RecentTransaction[]>([]);
  readonly balancesByAccount = signal<AccountBalance[]>([]);
  readonly monthsRaw = signal<{ month: string; income: number; expense: number }[]>([]);
  readonly dashboardSummary = signal<DashboardSummary | null>(null);
  readonly currentMonthAccountExpense = signal(0);
  readonly openInvoiceExpense = signal(0);
  readonly cardInvoiceExpense = signal(0);
  readonly selectedMonth = signal("");
  readonly expenseSummaryView = signal<ExpenseSummaryView>("invoice");
  readonly selectedCategoryId = signal<string | null>(null);
  readonly categories = signal<CategoryItem[]>([]);
  readonly realizedCategories = signal<CategoryItem[]>([]);
  readonly predictedCategories = signal<CategoryItem[]>([]);
  readonly months = signal<MonthCashFlow[]>([]);
  readonly cards = signal<Card[]>([]);
  readonly goals = signal<Goal[]>([]);
  private periodSubscription?: Subscription;
  private currentRequestId = 0;

  constructor(
    private readonly dashboardService: DashboardService,
    private readonly dashboardPeriodService: DashboardPeriodService,
    private readonly cardsService: CardsService,
    private readonly goalsService: GoalsService,
    private readonly workspaceService: WorkspaceService
  ) {}

  ngOnInit(): void {
    const workspaceId = this.workspaceService.getWorkspace();

    if (workspaceId) {
      this.watchDashboardPeriod();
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
        this.watchDashboardPeriod();
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel carregar seu workspace.");
      },
    });
  }

  ngOnDestroy(): void {
    this.periodSubscription?.unsubscribe();
  }

  formatCurrency(value: number | string | null | undefined): string {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(this.toNumber(value));
  }

  totalExpensesByCategory(): string {
    const total = this.categories().reduce((sum, category) => {
      return sum + category.rawValue;
    }, 0);

    return this.formatCurrency(total);
  }

  primarySummaryCard(): SummaryCard | null {
    return this.summaryCards()[0] ?? null;
  }

  secondarySummaryCards(): SummaryCard[] {
    return this.summaryCards().slice(1);
  }

  visibleCategories(): CategoryItem[] {
    return this.categories();
  }

  selectCategory(category: CategoryItem): void {
    this.selectedCategoryId.set(this.selectedCategoryId() === category.id ? null : category.id);
  }

  isCategorySelected(category: CategoryItem): boolean {
    return this.selectedCategoryId() === category.id;
  }

  isCategoryDimmed(category: CategoryItem): boolean {
    const selectedCategoryId = this.selectedCategoryId();
    return Boolean(selectedCategoryId && selectedCategoryId !== category.id);
  }

  visibleRecentTransactions(): RecentTransaction[] {
    return this.recentTransactions().slice(0, 5);
  }

  visibleBalancesByAccount(): AccountBalance[] {
    return this.balancesByAccount().slice(0, 4);
  }

  visibleCards(): Card[] {
    return this.cards().slice(0, 3);
  }

  visibleGoals(): Goal[] {
    return this.activeGoals().slice(0, 3);
  }

  hasMoreCategories(): boolean {
    return this.categories().length > this.visibleCategories().length;
  }

  hasMoreTransactions(): boolean {
    return this.recentTransactions().length > this.visibleRecentTransactions().length;
  }

  hasMoreAccounts(): boolean {
    return this.balancesByAccount().length > this.visibleBalancesByAccount().length;
  }

  hasMoreCards(): boolean {
    return this.cards().length > this.visibleCards().length;
  }

  hasMoreGoals(): boolean {
    return this.activeGoals().length > this.visibleGoals().length;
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

  getTransactionIconName(transaction: RecentTransaction): string {
    if (transaction.category?.icon === "utensils") {
      return "restaurant";
    }

    return transaction.category?.icon || this.getTransactionIcon(transaction.type);
  }

  getTransactionIconColor(transaction: RecentTransaction): string {
    return transaction.category?.color || this.getTransactionToneColor(transaction.type);
  }

  getTransactionIconBackground(transaction: RecentTransaction): string {
    const color = this.getTransactionIconColor(transaction);
    return `${color}20`;
  }

  getTransactionToneColor(type: string): string {
    if (type === "INCOME") return "#22C55E";
    if (type === "EXPENSE") return "#BA1A1A";
    if (type === "TRANSFER") return "#475569";

    return "#475569";
  }

  getTransactionSubtitle(transaction: RecentTransaction): string {
    const movementSource = this.getTransactionSource(transaction);

    if (transaction.category?.name) {
      return movementSource ? `${transaction.category.name} • ${movementSource}` : transaction.category.name;
    }

    return movementSource;
  }

  getTransactionSource(transaction: RecentTransaction): string {
    if (transaction.card?.name) {
      return transaction.card.name;
    }

    if (transaction.type === "TRANSFER") {
      const source = transaction.sourceAccount?.name ?? "Origem";
      const destination = transaction.destinationAccount?.name ?? "Destino";
      return `${source} -> ${destination}`;
    }

    if (transaction.type === "INCOME") {
      return transaction.destinationAccount?.name ?? "Receita";
    }

    if (transaction.type === "EXPENSE") {
      return transaction.sourceAccount?.name ?? "Despesa";
    }

    return "";
  }

  getTransactionTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      INCOME: "Receita",
      EXPENSE: "Despesa",
      TRANSFER: "Transferencia",
    };

    return labels[type] ?? type;
  }

  getTransactionInstallmentsCount(transaction: RecentTransaction): number {
    return transaction.installmentsCount ?? transaction.installments?.[0]?.totalInstallments ?? 1;
  }

  getAccountTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      CHECKING: "Conta Corrente",
      SAVINGS: "Poupanca",
      INVESTMENT: "Investimento",
      CASH: "Dinheiro",
    };

    return labels[type] ?? type;
  }

  netCashFlow(): string {
    const total = this.monthsRaw().reduce((sum, item) => sum + item.income - item.expense, 0);
    return this.formatCurrency(total);
  }

  formatDate(value: string | null | undefined): string {
    if (!value) {
      return "";
    }

    return new Intl.DateTimeFormat("pt-BR").format(this.parseDateForDisplay(value));
  }

  cardUsagePercentage(card: Card): number {
    const limit = this.toNumber(card.limit);
    const used = this.toNumber(card.usedLimit);

    if (limit <= 0) {
      return 0;
    }

    return Math.min((used / limit) * 100, 100);
  }

  cardUsageLabel(card: Card): string {
    return `${Math.round(this.cardUsagePercentage(card))}% usado`;
  }

  cardSpendingTotal(): string {
    const invoiceTotal = this.cardInvoiceExpense();
    const total = invoiceTotal > 0
      ? invoiceTotal
      : this.cards().reduce((sum, card) => sum + this.getCardPeriodAmount(card), 0);

    return this.formatCurrency(total);
  }

  cardSpendingChartPoints(): string {
    const cards = this.visibleCards();

    if (cards.length === 0) {
      return "";
    }

    const maxValue = Math.max(...cards.map((card) => this.getCardPeriodAmount(card)), 1);

    return cards.map((card, index) => {
      const x = cards.length === 1 ? 50 : (index / (cards.length - 1)) * 100;
      const y = 88 - (this.getCardPeriodAmount(card) / maxValue) * 72;
      return `${x},${y}`;
    }).join(" ");
  }

  cardSpendingAreaPoints(): string {
    const linePoints = this.cardSpendingChartPoints();

    if (!linePoints) {
      return "";
    }

    return `0,96 ${linePoints} 100,96`;
  }

  cardSpendingAxisLabels(): string[] {
    const cards = this.visibleCards();

    if (cards.length === 0) {
      return [];
    }

    return cards.map((card) => card.name);
  }

  setExpenseSummaryView(view: ExpenseSummaryView): void {
    this.expenseSummaryView.set(view);
    this.selectedCategoryId.set(null);
    this.categories.set(this.getCategoriesForCurrentView());
    this.refreshSummaryCards();
  }

  isExpenseSummaryView(view: ExpenseSummaryView): boolean {
    return this.expenseSummaryView() === view;
  }

  getCurrentInvoice(card: Card): CardInvoice | null {
    const [year, month] = this.selectedMonth().split("-").map(Number);
    const periodInvoice = card.invoices?.find((invoice) => {
      return invoice.referenceYear === year && invoice.referenceMonth === month;
    });

    return periodInvoice ?? card.currentInvoice ?? card.invoices?.find((invoice) => invoice.status === "OPEN") ?? null;
  }

  getInvoiceTotal(invoice: CardInvoice): number {
    const installmentsTotal = (invoice.installments ?? []).reduce((sum, installment) => {
      return sum + this.toNumber(installment.amount);
    }, 0);

    return installmentsTotal > 0 ? installmentsTotal : Math.max(0, this.toNumber(invoice.totalAmount));
  }

  getInvoiceStatusLabel(status: string | undefined): string {
    const labels: Record<string, string> = {
      OPEN: "Aberta",
      CLOSED: "Fechada",
      PAID: "Paga",
      OVERDUE: "Atrasada",
    };

    return status ? labels[status] ?? status : "Sem fatura";
  }

  goalProgress(goal: Goal): number {
    if (typeof goal.progress === "number") {
      return Math.min(Math.max(goal.progress, 0), 100);
    }

    const target = this.toNumber(goal.targetAmount);
    const current = this.toNumber(goal.currentAmount);

    if (target <= 0) {
      return 0;
    }

    return Math.min((current / target) * 100, 100);
  }

  private watchDashboardPeriod(): void {
    this.periodSubscription?.unsubscribe();
    this.periodSubscription = this.dashboardPeriodService.selectedMonth$.subscribe((month) => {
      this.loadSummary(month);
    });
  }

  private loadSummary(month: string): void {
    const requestId = ++this.currentRequestId;
    const periodRange = this.dashboardPeriodService.getSelectedPeriodRange();

    this.isLoading.set(true);
    this.errorMessage.set("");
    this.resetDashboardData();

    forkJoin({
      overview: this.dashboardService.getOverview(periodRange),
      cards: this.cardsService.getAll().pipe(catchError(() => of<Card[]>([]))),
      goals: this.goalsService.getAll().pipe(catchError(() => of<Goal[]>([]))),
    }).pipe(
      finalize(() => {
        if (requestId === this.currentRequestId) {
          this.isLoading.set(false);
        }
      })
    ).subscribe({
      next: ({ overview, cards, goals }) => {
        if (requestId !== this.currentRequestId) {
          return;
        }

        const selectedMonth = overview.selectedMonth || month;
        const expenseSummary = this.getExpenseSummary(overview, selectedMonth, cards);
        this.dashboardSummary.set(overview.summary);
        this.selectedMonth.set(selectedMonth);
        this.currentMonthAccountExpense.set(expenseSummary.realized);
        this.openInvoiceExpense.set(expenseSummary.predicted);
        this.cardInvoiceExpense.set(this.toNumber(overview.cardInvoiceExpense));
        this.summaryCards.set(this.buildSummaryCards(overview.summary, overview.monthlyCashFlow));
        this.realizedCategories.set(this.buildCategories(overview.expensesByCategory));
        this.predictedCategories.set(this.buildCategories(overview.predictedExpensesByCategory ?? overview.expensesByCategory));
        this.categories.set(this.getCategoriesForCurrentView());
        this.monthsRaw.set(overview.monthlyCashFlow);
        this.months.set(this.buildMonths(overview.monthlyCashFlow));
        this.recentTransactions.set(overview.recentTransactions);
        this.balancesByAccount.set(overview.balancesByAccount);
        this.cards.set(cards);
        this.goals.set(this.filterGoalsForPeriod(goals, periodRange.startDate, periodRange.endDate));
        this.hasLoadedOnce.set(true);
      },
      error: (error) => {
        if (requestId !== this.currentRequestId) {
          return;
        }

        this.resetDashboardData();
        console.error("erro dashboard:", error);
        this.errorMessage.set("Nao foi possivel carregar os dados do periodo.");
      },
    });
  }

  private buildSummaryCards(
    summary: DashboardSummary,
    monthlyCashFlow: { month: string; income: number; expense: number }[]
  ): SummaryCard[] {
    const currentMonth = monthlyCashFlow.find((item) => item.month === this.selectedMonth());
    const monthIncome = currentMonth?.income ?? 0;
    const selectedExpense = this.getSelectedExpenseAmount();
    const expenseLabel = this.getSelectedExpenseLabel();
    const expenseTrend = this.getSelectedExpenseTrend();

    return [
      { icon: "account_balance_wallet", label: "Saldo disponivel", value: this.formatCurrency(summary.balance), trend: `${summary.accounts ?? 0} contas`, tone: "primary" },
      { icon: "account_balance", label: "Patrimonio liquido", value: this.formatCurrency(summary.balance), trend: "Atual", tone: "tertiary" },
      { icon: "trending_up", label: "Receita do mes", value: this.formatCurrency(monthIncome), trend: "Receitas", tone: "primary" },
      { icon: "trending_down", label: expenseLabel, value: this.formatCurrency(selectedExpense), trend: expenseTrend, tone: "error" },
      { icon: "receipt_long", label: "Transacoes", value: String(summary.transactions ?? 0), trend: "Movimentacoes", tone: "secondary" },
    ];
  }

  private resetDashboardData(): void {
    this.summaryCards.set([]);
    this.categories.set([]);
    this.realizedCategories.set([]);
    this.predictedCategories.set([]);
    this.monthsRaw.set([]);
    this.months.set([]);
    this.recentTransactions.set([]);
    this.balancesByAccount.set([]);
    this.cards.set([]);
    this.goals.set([]);
    this.currentMonthAccountExpense.set(0);
    this.openInvoiceExpense.set(0);
    this.cardInvoiceExpense.set(0);
    this.selectedCategoryId.set(null);
  }

  private filterGoalsForPeriod(goals: Goal[], startDate: string, endDate: string): Goal[] {
    return goals.filter((goal) => {
      if (goal.status !== "ACTIVE") {
        return false;
      }

      return goal.dueDate ? this.isDateInPeriod(goal.dueDate, startDate, endDate) : true;
    });
  }

  private isDateInPeriod(date: string, startDate: string, endDate: string): boolean {
    const value = this.parseDateForDisplay(date).getTime();
    const start = this.parseDateForDisplay(startDate).getTime();
    const end = this.parseDateForDisplay(endDate).getTime();

    return value >= start && value < end;
  }

  private buildCategories(
    expensesByCategory: {
      categoryId: string | null;
      categoryName: string;
      amount: number | string;
      color?: string;
      icon?: string;
    }[]
  ): CategoryItem[] {
    const total = expensesByCategory.reduce((sum, item) => sum + this.toNumber(item.amount), 0);
    let offset = 0;

    return expensesByCategory
      .map((item) => ({
        ...item,
        rawValue: this.toNumber(item.amount),
      }))
      .sort((a, b) => b.rawValue - a.rawValue)
      .map((item, index) => {
        const rawValue = this.toNumber(item.amount);
        const percentage = total > 0 ? (rawValue / total) * 100 : 0;
        const categoryOffset = offset;
        offset += percentage;

        return {
          id: item.categoryId,
          label: item.categoryName,
          value: this.formatCurrency(item.amount),
          rawValue,
          color: item.color ?? "#22C55E",
          icon: item.icon ?? "category",
          percentage,
          percentageLabel: `${percentage.toLocaleString("pt-BR", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })}%`,
          offset: categoryOffset,
          tone: index === 0 ? "primary" : index === 1 ? "tertiary" : index === 2 ? "secondary" : "surface",
        };
      });
  }

  private buildMonths(monthlyCashFlow: { month: string; income: number; expense: number }[]): MonthCashFlow[] {
    if (monthlyCashFlow.length === 0) {
      return [];
    }

    const maxValue = Math.max(
      ...monthlyCashFlow.map((item) => Math.max(item.income, item.expense)),
      1
    );

    return monthlyCashFlow.map((item) => ({
      label: this.formatMonth(item.month),
      income: (item.income / maxValue) * 100,
      expense: (item.expense / maxValue) * 100,
      active: item.month === this.selectedMonth(),
    }));
  }

  private formatMonth(month: string): string {
    const [year, monthNumber] = month.split("-");
    const date = new Date(Number(year), Number(monthNumber) - 1, 1);

    return new Intl.DateTimeFormat("pt-BR", {
      month: "short",
    }).format(date).replace(".", "");
  }

  private activeGoals(): Goal[] {
    return this.goals().filter((goal) => goal.status === "ACTIVE");
  }

  private getCategoriesForCurrentView(): CategoryItem[] {
    return this.expenseSummaryView() === "invoice" ? this.predictedCategories() : this.realizedCategories();
  }

  private getCardPeriodAmount(card: Card): number {
    const invoice = this.getCurrentInvoice(card);

    if (!invoice) {
      return 0;
    }

    return this.getInvoiceTotal(invoice);
  }

  private getSelectedExpenseAmount(): number {
    const values: Record<ExpenseSummaryView, number> = {
      actual: this.currentMonthAccountExpense(),
      invoice: this.openInvoiceExpense(),
    };

    return Math.max(0, values[this.expenseSummaryView()]);
  }

  private getExpenseSummary(
    overview: DashboardOverview,
    selectedMonth: string,
    periodCards: Card[]
  ): { realized: number; predicted: number } {
    if (overview.expenseSummary) {
      return {
        realized: Math.max(0, this.toNumber(overview.expenseSummary.realized)),
        predicted: Math.max(0, this.toNumber(overview.expenseSummary.predicted)),
      };
    }

    const realized = this.getSelectedMonthExpense(overview.monthlyCashFlow, selectedMonth);
    const cardInvoiceTotal = periodCards.reduce((sum, card) => sum + this.getCardPeriodAmount(card), 0);
    const predicted = realized + cardInvoiceTotal;

    return {
      realized,
      predicted,
    };
  }

  private getSelectedMonthExpense(
    monthlyCashFlow: { month: string; income: number; expense: number }[],
    selectedMonth: string
  ): number {
    const selectedCashFlow = monthlyCashFlow.find((item) => item.month === selectedMonth);
    return Math.max(0, this.toNumber(selectedCashFlow?.expense));
  }

  private getSelectedExpenseLabel(): string {
    const labels: Record<ExpenseSummaryView, string> = {
      actual: "Gastos realizados",
      invoice: "Gastos previstos",
    };

    return labels[this.expenseSummaryView()];
  }

  private getSelectedExpenseTrend(): string {
    const labels: Record<ExpenseSummaryView, string> = {
      actual: "Todas as despesas",
      invoice: "Realizado + fatura",
    };

    return labels[this.expenseSummaryView()];
  }

  private refreshSummaryCards(): void {
    const summary = this.dashboardSummary();

    if (!summary) {
      return;
    }

    this.summaryCards.set(this.buildSummaryCards(summary, this.monthsRaw()));
  }
  private toNumber(value: number | string | null | undefined): number {
    const amount = Number(value ?? 0);
    return Number.isFinite(amount) ? amount : 0;
  }

  private parseDateForDisplay(date: string): Date {
    const dateOnly = date.slice(0, 10);

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
      const [year, month, day] = dateOnly.split("-").map(Number);
      return new Date(year, month - 1, day);
    }

    return new Date(date);
  }
}
