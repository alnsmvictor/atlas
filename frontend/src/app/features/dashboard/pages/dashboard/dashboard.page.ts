import { Component, OnDestroy, OnInit, computed, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Subscription, catchError, finalize, forkJoin, of } from "rxjs";
import { Card, CardInvoice } from "../../../../core/models/card.model";
import { CategorySpendingOverview } from "../../../../core/models/category-spending.model";
import { AccountBalance, DashboardOverview, RecentTransaction } from "../../../../core/models/dashboard-overview.model";
import { Goal } from "../../../../core/models/goal.model";
import { InvestmentSummary } from "../../../../core/models/investment.model";
import { CardsService } from "../../../../core/services/cards.service";
import { CategorySpendingService } from "../../../../core/services/category-spending.service";
import { DashboardPeriodService } from "../../../../core/services/dashboard-period.service";
import { DashboardService } from "../../../../core/services/dashboard.service";
import { GoalsService } from "../../../../core/services/goals.service";
import { InvestmentsService } from "../../../../core/services/investments.service";
import { WorkspaceService } from "../../../../core/services/workspace.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { MotionService } from "../../../../shared/motion/motion";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { IconName } from "../../../../shared/components/icon/icons";
import { getCategoryVisual } from "../../../../shared/utils/category-visual";
import { availableBalance, invoiceDue } from "../../../../shared/utils/finance";
import { accountVisual } from "../../../../shared/utils/wallet-visual";
import { EmptyStartComponent } from "../../components/empty-start/empty-start.component";

type SpendingView = "realized" | "predicted";
type Amount = number | string | null | undefined;

const MONTHS_SHOWN = 6;
const DAY = 86_400_000;

@Component({
  selector: "app-dashboard-page",
  standalone: true,
  imports: [RouterLink, IconComponent, CountUpDirective, SlidingPillDirective, EmptyStartComponent],
  templateUrl: "./dashboard.page.html",
  styleUrl: "./dashboard.page.scss",
})
export class DashboardPage implements OnInit, OnDestroy {
  private readonly dashboardService = inject(DashboardService);
  private readonly periodService = inject(DashboardPeriodService);
  private readonly cardsService = inject(CardsService);
  private readonly goalsService = inject(GoalsService);
  private readonly investmentsService = inject(InvestmentsService);
  private readonly spendingService = inject(CategorySpendingService);
  private readonly workspaceService = inject(WorkspaceService);
  private readonly motion = inject(MotionService);

  readonly isLoading = signal(true);
  readonly errorMessage = signal("");
  readonly view = signal<SpendingView>("predicted");
  /** Barras, colunas e arcos só se desenham na primeira visita da sessão. */
  readonly intro = signal(false);
  readonly areDominoesFalling = signal(false);

  private readonly month = signal("");
  private readonly overview = signal<DashboardOverview | null>(null);
  private readonly cards = signal<Card[]>([]);
  private readonly allGoals = signal<Goal[]>([]);
  private readonly investments = signal<InvestmentSummary | null>(null);
  private readonly spending = signal<CategorySpendingOverview | null>(null);

  private periodSubscription?: Subscription;
  private requestId = 0;
  private dominoTimer?: number;

  readonly hasData = computed(() => this.overview() !== null);
  readonly isEmpty = computed(() => {
    const overview = this.overview();
    return !!overview && !overview.balancesByAccount.length && !overview.summary.transactions;
  });
  /** Mesma conta da tela Contas: investimento fica fora do saldo disponível. */
  readonly balance = computed(() => availableBalance(this.accounts()));
  readonly accounts = computed<AccountBalance[]>(() => this.overview()?.balancesByAccount ?? []);
  readonly topAccounts = computed(() => this.accounts().slice(0, 2));
  readonly transactions = computed<RecentTransaction[]>(() => this.overview()?.recentTransactions ?? []);
  readonly transactionCount = computed(() => this.overview()?.summary.transactions ?? 0);
  readonly goals = computed(() => this.allGoals().filter((goal) => goal.status === "ACTIVE").slice(0, 3));
  readonly invested = computed(() => this.toNumber(this.investments()?.currentPortfolioValue));
  readonly netWorth = computed(() => this.toNumber(this.overview()?.summary.balance) + this.invested() - this.cardDebt());

  /** Tudo que falta pagar nos cartões, inclusive as parcelas das próximas faturas. */
  readonly cardDebt = computed(() => this.cards().reduce((sum, card) => sum + Math.max(0, this.toNumber(card.usedLimit)), 0));

  readonly invoice = computed(() => {
    const open = this.cards().flatMap((card) => this.getPeriodInvoices(card));
    const due = open.map((invoice) => this.parseDate(invoice.dueDate)).sort((a, b) => a.getTime() - b.getTime())[0];

    return {
      total: open.reduce((sum, invoice) => sum + invoiceDue(invoice), 0),
      due: due ? this.formatDay(due) : "Sem fatura",
      deadline: due ? this.formatDeadline(due) : "—",
    };
  });

  readonly cardLimit = computed(() => {
    const active = this.cards().filter((card) => card.status === "ACTIVE");
    const limit = active.reduce((sum, card) => sum + this.toNumber(card.limit), 0);
    const used = active.reduce((sum, card) => sum + this.toNumber(card.usedLimit), 0);

    return {
      count: active.length,
      limit,
      percentage: limit > 0 ? Math.min(100, Math.max(0, Math.round((used / limit) * 100))) : 0,
    };
  });

  readonly categories = computed(() => {
    const overview = this.overview();
    if (!overview) return [];

    const spent = this.view() === "realized"
      ? overview.expensesByCategory
      : overview.predictedExpensesByCategory ?? overview.expensesByCategory;
    const total = spent.reduce((sum, item) => sum + this.toNumber(item.amount), 0);
    const plan = this.spending()?.plan?.items ?? [];
    const planOnly = plan.filter((item) => !spent.some((expense) => expense.categoryId === item.category.id));

    return [
      ...spent.map((item) => ({ id: item.categoryId, name: item.categoryName, icon: item.icon, color: item.color as string | null, amount: this.toNumber(item.amount) })),
      ...planOnly.map((item) => ({ id: item.category.id, name: item.category.name, icon: item.category.icon, color: item.category.color, amount: 0 })),
    ]
      .sort((a, b) => b.amount - a.amount)
      .map((item) => {
        const limit = plan.find((planned) => planned.category.id === item.id)?.limitAmount ?? 0;
        const ratio = limit > 0 ? item.amount / limit : 0;

        return {
          ...item,
          limit,
          visual: getCategoryVisual(item),
          share: total > 0 ? (item.amount / total) * 100 : 0,
          fill: limit > 0 ? Math.min(100, ratio * 100) : total > 0 ? (item.amount / total) * 100 : 0,
          exceeded: limit > 0 && item.amount > limit,
          excess: Math.min(14, (ratio - 1) * 100),
          difference: Math.abs(limit - item.amount),
        };
      });
  });

  readonly visibleCategories = computed(() => this.categories().slice(0, 7));
  readonly spentTotal = computed(() => this.categories().reduce((sum, item) => sum + item.amount, 0));
  readonly plannedTotal = computed(() => this.categories().reduce((sum, item) => sum + item.limit, 0));
  readonly exceeded = computed(() =>
    this.categories().filter((item) => item.exceeded).sort((a, b) => b.difference - a.difference)[0] ?? null,
  );

  readonly months = computed(() => {
    if (!this.month()) return [];

    const [year, month] = this.month().split("-").map(Number);
    const flow = this.overview()?.monthlyCashFlow ?? [];
    const items = Array.from({ length: MONTHS_SHOWN }, (_, index) => {
      const date = new Date(year, month - MONTHS_SHOWN + index, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const entry = flow.find((item) => item.month === key);
      const income = this.toNumber(entry?.income);
      const expense = this.toNumber(entry?.expense);

      return {
        key,
        label: new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(date).replace(".", ""),
        name: new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(date),
        income,
        expense,
        result: income - expense,
        active: index === MONTHS_SHOWN - 1,
      };
    });
    const max = Math.max(1, ...items.flatMap((item) => [item.income, item.expense]));

    return items.map((item) => ({ ...item, incomeRatio: item.income / max, expenseRatio: item.expense / max }));
  });
  readonly currentMonth = computed(() => this.months().at(-1) ?? null);
  readonly netIncome = computed(() => this.months().reduce((sum, item) => sum + item.result, 0));

  ngOnInit(): void {
    if (this.workspaceService.getWorkspace()) {
      this.watchPeriod();
      return;
    }

    this.workspaceService.getAll().subscribe({
      next: ([workspace]) => {
        if (!workspace) {
          this.fail("Nenhum espaço encontrado para carregar o dashboard.");
          return;
        }

        this.workspaceService.saveWorkspace(workspace.id);
        this.watchPeriod();
      },
      error: () => this.fail("Não foi possível carregar seu espaço."),
    });
  }

  ngOnDestroy(): void {
    this.periodSubscription?.unsubscribe();
    window.clearTimeout(this.dominoTimer);
  }

  endDominoes(): void {
    window.clearTimeout(this.dominoTimer);
    this.areDominoesFalling.set(false);
  }

  reload(): void {
    this.load(this.periodService.getSelectedMonth());
  }

  readonly asMoney = (value: number): string => this.money(value);
  readonly asResult = (value: number): string => (value > 0 ? "+" : "") + this.money(value);
  readonly asPercentage = (value: number): string => `${Math.round(value)}%`;

  money(value: Amount): string {
    return this.format(Math.abs(this.toNumber(value)), 2, this.toNumber(value) < 0 ? "− R$ " : "R$ ");
  }

  plain(value: number): string {
    return this.format(value, 2);
  }

  short(value: number): string {
    return this.format(value, Number.isInteger(value) ? 0 : 2);
  }

  percent(value: number): string {
    return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value) + "%";
  }

  signed(value: number): string {
    return this.format(Math.abs(value), 0, value > 0 ? "+" : value < 0 ? "−" : "");
  }

  transactionValue(transaction: RecentTransaction): string {
    const sign = transaction.type === "INCOME" ? "+ " : transaction.type === "EXPENSE" ? "− " : "";
    return sign + this.money(transaction.amount);
  }

  transactionVisual(transaction: RecentTransaction) {
    return getCategoryVisual(transaction.category, transaction.type);
  }

  transactionCategory(transaction: RecentTransaction): string {
    if (transaction.type === "TRANSFER") return "Transferência";
    return transaction.category?.name ?? "Sem categoria";
  }

  transactionSource(transaction: RecentTransaction): string {
    return transaction.card?.name ?? transaction.sourceAccount?.name ?? transaction.destinationAccount?.name ?? "";
  }

  transactionDay(transaction: RecentTransaction): string {
    return this.formatDay(this.parseDate(transaction.transactionDate));
  }

  accountIcon(account: AccountBalance): IconName {
    return accountVisual(account).icon;
  }

  accountType(account: AccountBalance): string {
    const labels: Record<string, string> = { SAVINGS: "Poupança", INVESTMENT: "Investimento", CASH: "Dinheiro" };
    return labels[account.type] ?? account.institution ?? "";
  }

  goalProgress(goal: Goal): number {
    const target = this.toNumber(goal.targetAmount);
    const progress = goal.progress ?? (target > 0 ? (this.toNumber(goal.currentAmount) / target) * 100 : 0);
    return Math.min(100, Math.max(0, Math.round(progress)));
  }

  goalImage(goal: Goal): string {
    if (/viag|férias|ferias|passagem|intercâmbio/i.test(goal.name)) return "/images/meta-viagem.webp";
    if (/notebook|laptop|computador|macbook|\bpc\b/i.test(goal.name)) return "/images/meta-notebook.webp";
    return "/images/meta-cofre.webp";
  }

  private watchPeriod(): void {
    this.periodSubscription?.unsubscribe();
    this.periodSubscription = this.periodService.selectedMonth$.subscribe((month) => this.load(month));
  }

  private load(month: string): void {
    const requestId = ++this.requestId;
    const [year, monthNumber] = month.split("-").map(Number);

    this.isLoading.set(true);
    this.errorMessage.set("");

    forkJoin({
      overview: this.dashboardService.getOverview(this.periodService.getSelectedPeriodRange()),
      cards: this.cardsService.getAll().pipe(catchError(() => of<Card[]>([]))),
      goals: this.goalsService.getAll().pipe(catchError(() => of<Goal[]>([]))),
      investments: this.investmentsService.getSummary().pipe(catchError(() => of(null))),
      spending: this.spendingService.getByPeriod(monthNumber, year).pipe(catchError(() => of(null))),
    }).pipe(
      finalize(() => {
        if (requestId === this.requestId) this.isLoading.set(false);
      }),
    ).subscribe({
      next: ({ overview, cards, goals, investments, spending }) => {
        if (requestId !== this.requestId) return;

        this.month.set(month);
        this.cards.set(cards);
        this.allGoals.set(goals);
        this.investments.set(investments);
        this.spending.set(spending);
        if (!this.hasData()) this.intro.set(this.motion.firstVisit("inicio"));
        this.overview.set(overview);
        this.checkFirstAccount();
      },
      error: () => {
        if (requestId === this.requestId) this.errorMessage.set("Não foi possível carregar os dados do período.");
      },
    });
  }

  /** Quem viu a tela vazia e voltou com a primeira conta vê os dominós caírem uma vez. */
  private checkFirstAccount(): void {
    const key = `atlas_inicio_vazio_${this.workspaceService.getWorkspace() ?? ""}`;

    if (this.isEmpty()) {
      this.motion.write(key, "1");
    } else if (this.motion.read(key)) {
      this.motion.write(key, null);
      if (this.motion.reduced) return;
      this.areDominoesFalling.set(true);
      this.dominoTimer = window.setTimeout(() => this.endDominoes(), 1250);
    }
  }

  private fail(message: string): void {
    this.isLoading.set(false);
    this.errorMessage.set(message);
  }

  /** O que falta pagar e vence no mês escolhido; se nada vence nele, a próxima fatura do cartão. */
  private getPeriodInvoices(card: Card): CardInvoice[] {
    const unpaid = (card.invoices ?? []).filter((invoice) => invoiceDue(invoice) > 0 && invoice.dueDate.startsWith(this.month()));
    if (unpaid.length) return unpaid;
    return card.currentInvoice && card.currentInvoice.status !== "PAID" ? [card.currentInvoice] : [];
  }

  private formatDeadline(due: Date): string {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.round((due.getTime() - today.getTime()) / DAY);

    if (days === 0) return "Vence hoje";
    if (days === 1) return "Amanhã";
    if (days === -1) return "Venceu ontem";
    return days > 0 ? `Daqui a ${days} dias` : `Venceu há ${-days} dias`;
  }

  private format(value: number, digits: number, prefix = ""): string {
    return prefix + new Intl.NumberFormat("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  }

  private formatDay(date: Date): string {
    return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
  }

  private parseDate(value: string): Date {
    const [year, month, day] = value.slice(0, 10).split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  private toNumber(value: Amount): number {
    const amount = Number(value ?? 0);
    return Number.isFinite(amount) ? amount : 0;
  }
}
