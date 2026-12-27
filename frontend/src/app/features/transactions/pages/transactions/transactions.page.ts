import { Component, DestroyRef, ElementRef, Injector, OnDestroy, OnInit, computed, inject, signal, viewChild } from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { catchError, finalize, forkJoin, map, of } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { Card, CardInvoice } from "../../../../core/models/card.model";
import { Category } from "../../../../core/models/category.model";
import { Transaction, TransactionType } from "../../../../core/models/transaction.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { CardsService } from "../../../../core/services/cards.service";
import { CategoriesService } from "../../../../core/services/categories.service";
import { CategorySpendingService } from "../../../../core/services/category-spending.service";
import { DashboardPeriodService } from "../../../../core/services/dashboard-period.service";
import { TransactionsService } from "../../../../core/services/transaction.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { flipList } from "../../../../shared/motion/flip-list";
import { MotionService } from "../../../../shared/motion/motion";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { CategoryVisual } from "../../../../shared/utils/category-visual";
import { CategoryManagerComponent } from "../../components/category-manager/category-manager.component";
import { EmptyScaleComponent, FirstTransaction } from "../../components/empty-scale/empty-scale.component";
import { TransactionDeleteComponent } from "../../components/transaction-delete/transaction-delete.component";
import { TransactionDetailComponent } from "../../components/transaction-detail/transaction-detail.component";
import { SavedTransaction, TransactionFormComponent } from "../../components/transaction-form/transaction-form.component";
import {
  FinanceContext,
  countsInTotals,
  dayMonth,
  findInvoice,
  invoiceMonth,
  money,
  monthName,
  parseDay,
  signedAmount,
  toDateInput,
  toNumber,
  transactionVisual,
  typeLabel,
} from "../../../../shared/utils/finance";

type Situation = "Pago" | "Na fatura" | "Pendente" | "Cancelada";

interface TransactionRow {
  transaction: Transaction;
  visual: CategoryVisual;
  subtitle: string;
  situation: Situation;
  amount: string;
}

interface DayGroup {
  key: string;
  day: string;
  weekday: string;
  label: string;
  isToday: boolean;
  rows: TransactionRow[];
}

const PAGE_SIZE = 12;

const normalize = (value: string): string =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const capitalize = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

@Component({
  selector: "app-transactions-page",
  standalone: true,
  imports: [
    IconComponent,
    CountUpDirective,
    SlidingPillDirective,
    CategoryManagerComponent,
    EmptyScaleComponent,
    TransactionDeleteComponent,
    TransactionDetailComponent,
    TransactionFormComponent,
  ],
  templateUrl: "./transactions.page.html",
  styleUrl: "./transactions.page.scss",
})
export class TransactionsPage implements OnInit, OnDestroy {
  private readonly transactionsService = inject(TransactionsService);
  private readonly accountsService = inject(AccountsService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly cardsService = inject(CardsService);
  private readonly spendingService = inject(CategorySpendingService);
  private readonly periodService = inject(DashboardPeriodService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly motion = inject(MotionService);
  private readonly daysList = viewChild<ElementRef<HTMLElement>>("daysList");
  private readonly scroller = viewChild<ElementRef<HTMLElement>>("scroller");
  private scaleTimer?: number;

  readonly transactions = signal<Transaction[]>([]);
  readonly accounts = signal<Account[]>([]);
  readonly cards = signal<Card[]>([]);
  readonly invoices = signal<CardInvoice[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly limits = signal(new Map<string, number>());
  readonly isLoading = signal(true);
  readonly hasLoaded = signal(false);
  readonly isCategoriesLoading = signal(false);
  readonly errorMessage = signal("");
  readonly supportError = signal(false);
  readonly categoriesErrorMessage = signal("");
  readonly notice = signal("");

  readonly month = toSignal(this.periodService.selectedMonth$, { requireSync: true });
  readonly search = signal("");
  readonly type = signal<TransactionType | "">("");
  readonly categoryId = signal("");
  /** Conta ou cartão. */
  readonly paymentId = signal("");
  readonly situation = signal<Situation | "">("");
  readonly areFiltersOpen = signal(false);
  readonly visibleLimit = signal(PAGE_SIZE);

  readonly selectedId = signal<string | null>(null);
  readonly isDetailDismissed = signal(false);
  /** Em telas menores o recibo cobre a lista, então só abre com o toque da pessoa. */
  readonly isDetailOpen = signal(false);
  readonly isFormOpen = signal(false);
  readonly transactionToEdit = signal<Transaction | null>(null);
  readonly transactionToDelete = signal<Transaction | null>(null);
  readonly isCategoryManagerOpen = signal(false);

  readonly typeOptions: { value: TransactionType | ""; label: string }[] = [
    { value: "", label: "Todas" },
    { value: "INCOME", label: "Receitas" },
    { value: "EXPENSE", label: "Despesas" },
    { value: "TRANSFER", label: "Transferências" },
  ];
  readonly situationOptions: Situation[] = ["Pago", "Na fatura", "Pendente", "Cancelada"];

  readonly context = computed<FinanceContext>(() => ({
    accounts: this.accounts(),
    cards: this.cards(),
    invoices: this.invoices(),
    categories: this.categories(),
    transactions: this.transactions(),
    limits: this.limits(),
  }));

  readonly monthTransactions = computed(() =>
    this.transactions().filter((transaction) => transaction.transactionDate.startsWith(this.month())),
  );
  readonly monthLabel = computed(() => monthName(parseDay(`${this.month()}-01`)));
  readonly income = computed(() => this.sum("INCOME"));
  readonly expense = computed(() => this.sum("EXPENSE"));
  readonly result = computed(() => this.income() - this.expense());
  readonly intro = signal(false);
  readonly asMoney = money;
  readonly asResult = (value: number): string => (value > 0 ? "+" : "") + money(value);

  /** Só o espaço sem nenhuma transação mostra a balança; mês vazio continua com a lista. */
  readonly firstTransaction = signal<FirstTransaction | null>(null);
  readonly isEmptySpace = computed(() => this.hasLoaded() && !this.errorMessage() && this.transactions().length === 0);

  readonly activeFilters = computed(
    () => [this.categoryId(), this.paymentId(), this.situation()].filter(Boolean).length,
  );
  readonly hasFilters = computed(() => !!(this.activeFilters() || this.type() || this.search().trim()));

  readonly rows = computed<TransactionRow[]>(() => {
    const search = normalize(this.search().trim());
    const paymentId = this.paymentId();

    return this.monthTransactions()
      .filter(
        (transaction) =>
          (!this.type() || transaction.type === this.type()) &&
          (!this.categoryId() || transaction.categoryId === this.categoryId()) &&
          (!paymentId ||
            [transaction.cardId, transaction.sourceAccountId, transaction.destinationAccountId].includes(paymentId)) &&
          normalize(transaction.description).includes(search),
      )
      .map((transaction) => this.toRow(transaction))
      .filter((row) => !this.situation() || row.situation === this.situation());
  });

  readonly days = computed<DayGroup[]>(() => {
    const today = toDateInput(new Date());
    const groups = new Map<string, DayGroup>();

    for (const row of this.rows().slice(0, this.visibleLimit())) {
      const key = row.transaction.transactionDate.slice(0, 10);
      const date = parseDay(key);
      const isToday = key === today;
      const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "long" }).format(date).replace("-feira", "");

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          day: String(date.getDate()).padStart(2, "0"),
          weekday: isToday ? "Hoje" : weekday.slice(0, 3),
          label: isToday ? `Hoje, ${weekday}, ${dayMonth(date)}` : `${capitalize(weekday)}, ${dayMonth(date)}`,
          isToday,
          rows: [],
        });
      }
      groups.get(key)!.rows.push(row);
    }

    return [...groups.values()];
  });

  readonly nextPageCount = computed(() => Math.min(PAGE_SIZE, Math.max(0, this.rows().length - this.visibleLimit())));

  readonly selected = computed<Transaction | null>(() => {
    if (this.isDetailDismissed()) return null;
    const rows = this.rows();
    return (rows.find((row) => row.transaction.id === this.selectedId()) ?? rows[0])?.transaction ?? null;
  });

  ngOnInit(): void {
    this.loadTransactions();
    this.loadSupportData();
    this.loadCategories();

    this.periodService.selectedMonth$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((month) => {
      this.visibleLimit.set(PAGE_SIZE);
      this.scroller()?.nativeElement.scrollTo(0, 0);
      this.selectedId.set(null);
      this.isDetailOpen.set(false);
      this.notice.set("");
      this.loadLimits(month);
    });

    // "Ver todas" em Contas chega aqui já filtrado.
    this.paymentId.set(this.route.snapshot.queryParamMap.get("conta") ?? "");

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (!params.has("nova")) return;

      this.openForm();
      this.router.navigate([], { relativeTo: this.route, queryParams: { nova: null }, queryParamsHandling: "merge", replaceUrl: true });
    });
  }

  loadTransactions(): void {
    this.isLoading.set(this.transactions().length === 0);
    this.errorMessage.set("");

    this.transactionsService.getAll().pipe(finalize(() => this.isLoading.set(false))).subscribe({
      next: (transactions) => {
        if (!this.hasLoaded()) this.intro.set(this.motion.firstVisit("transacoes"));
        this.changeList(() => {
          this.transactions.set(transactions);
          this.hasLoaded.set(true);
        });
      },
      error: () => this.errorMessage.set("Não foi possível carregar suas transações."),
    });
  }

  loadCategories(): void {
    this.isCategoriesLoading.set(true);
    this.categoriesErrorMessage.set("");

    this.categoriesService.getAll().pipe(finalize(() => this.isCategoriesLoading.set(false))).subscribe({
      next: (categories) => this.categories.set(categories),
      error: () => this.categoriesErrorMessage.set("Não foi possível carregar suas categorias."),
    });
  }

  /** Contas, cartões e faturas mudam a cada lançamento, por isso recarregam junto. */
  loadSupportData(): void {
    this.supportError.set(false);

    this.accountsService.getAll().subscribe({
      next: (accounts) => this.accounts.set(accounts.filter((account) => account.isActive)),
      error: () => this.supportError.set(true),
    });

    this.cardsService.getAll().subscribe({
      next: (cards) => {
        this.cards.set(cards);
        if (!cards.length) return;

        const requests = cards.map((card) =>
          this.cardsService.getInvoices(card.id).pipe(catchError(() => of(card.invoices ?? []))),
        );
        forkJoin(requests).pipe(map((lists) => lists.flat())).subscribe((invoices) => this.invoices.set(invoices));
      },
      error: () => this.supportError.set(true),
    });
  }

  setSearch(event: Event): void {
    const { value } = event.target as HTMLInputElement;
    this.changeList(() => this.search.set(value), true);
  }

  setType(type: TransactionType | ""): void {
    this.changeList(() => this.type.set(type), true);
  }

  setFilter(filter: "categoryId" | "paymentId" | "situation", event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.changeList(() => {
      if (filter === "situation") this.situation.set(value as Situation | "");
      else this[filter].set(value);
    }, true);
  }

  clearFilters(): void {
    this.changeList(() => {
      this.search.set("");
      this.type.set("");
      this.categoryId.set("");
      this.paymentId.set("");
      this.situation.set("");
    }, true);
  }

  showMore(): void {
    this.changeList(() => this.visibleLimit.update((limit) => limit + PAGE_SIZE));
  }

  select(transaction: Transaction): void {
    this.selectedId.set(transaction.id);
    this.isDetailDismissed.set(false);
    this.isDetailOpen.set(true);
  }

  closeDetail(): void {
    // No celular, voltar só esconde o recibo; no computador, a pessoa pediu a lista inteira.
    if (this.isDetailOpen() && window.innerWidth <= 1180) this.isDetailOpen.set(false);
    else this.isDetailDismissed.set(true);
  }

  openForm(transaction: Transaction | null = null): void {
    this.notice.set("");
    this.transactionToEdit.set(transaction);
    this.isFormOpen.set(true);
  }

  onSaved({ date, type, amount }: SavedTransaction): void {
    this.isFormOpen.set(false);
    if (this.isEmptySpace() && !this.motion.reduced) {
      this.firstTransaction.set({ type, amount });
      this.scaleTimer = window.setTimeout(() => this.endScale(), 1700);
    }
    if (!date.startsWith(this.month())) {
      const saved = parseDay(date);
      this.notice.set(`Transação salva em ${monthName(saved)} de ${saved.getFullYear()}. Troque o mês no topo para vê-la.`);
    }
    this.reload();
  }

  endScale(): void {
    window.clearTimeout(this.scaleTimer);
    this.firstTransaction.set(null);
  }

  ngOnDestroy(): void {
    window.clearTimeout(this.scaleTimer);
  }

  onDeleted(): void {
    this.isDetailOpen.set(false);
    this.selectedId.set(null);
    this.reload();
  }

  /** Baixa o que está na lista, com os filtros aplicados. */
  exportCsv(): void {
    const cell = (value: string): string => {
      // Evita que uma descrição como "=1+1" vire fórmula na planilha.
      const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines = this.rows().map(({ transaction, situation }) =>
      [
        cell(new Intl.DateTimeFormat("pt-BR").format(parseDay(transaction.transactionDate))),
        cell(transaction.description),
        cell(typeLabel(transaction.type)),
        cell(this.categoryName(transaction)),
        cell(this.paymentName(transaction)),
        cell(situation),
        (toNumber(transaction.amount) * (transaction.type === "EXPENSE" ? -1 : 1)).toFixed(2).replace(".", ","),
        cell(transaction.notes ?? ""),
      ].join(";"),
    );
    const header = "Data;Descrição;Tipo;Categoria;Conta ou cartão;Situação;Valor;Notas";
    const url = URL.createObjectURL(new Blob([`\ufeff${[header, ...lines].join("\r\n")}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `atlas-transacoes-${this.month()}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url));
  }

  private reload(): void {
    this.loadTransactions();
    this.loadSupportData();
  }

  /** Toda mudança na lista passa por aqui, para as linhas se reorganizarem em vez de pular. */
  private changeList(change: () => void, restart = false): void {
    flipList(this.daysList()?.nativeElement, this.motion, this.injector, () => {
      change();
      if (!restart) return;
      this.scroller()?.nativeElement.scrollTo(0, 0);
      this.visibleLimit.set(PAGE_SIZE);
      this.selectedId.set(null);
    });
  }

  private loadLimits(period: string): void {
    const [year, month] = period.split("-").map(Number);
    this.limits.set(new Map());

    this.spendingService.getByPeriod(month, year).subscribe({
      next: ({ plan }) => {
        if (period === this.month()) {
          this.limits.set(new Map(plan?.items.map((item) => [item.category.id, toNumber(item.limitAmount)])));
        }
      },
      // Sem o planejamento o recibo mostra só o total do mês.
      error: () => undefined,
    });
  }

  private toRow(transaction: Transaction): TransactionRow {
    const category = this.categories().find((item) => item.id === transaction.categoryId);
    const payment = this.paymentName(transaction);

    return {
      transaction,
      visual: transactionVisual(transaction, category),
      subtitle: transaction.type === "TRANSFER" || !category ? payment : `${category.name}, ${payment}`,
      situation: this.situationOf(transaction),
      amount: signedAmount(transaction),
    };
  }

  private situationOf(transaction: Transaction): Situation {
    if (transaction.status === "CANCELED") return "Cancelada";
    if (transaction.status === "PAID") return "Pago";

    const card = this.cards().find((item) => item.id === transaction.cardId);
    if (!card) return transaction.cardId ? "Na fatura" : "Pendente";

    // A parcelada só está paga depois da última parcela, e isso quem diz é a API.
    if (Number(transaction.installmentsCount ?? 1) > 1) return "Na fatura";

    const invoice = findInvoice(this.invoices(), card.id, invoiceMonth(card, transaction.transactionDate));
    return invoice?.status === "PAID" ? "Pago" : "Na fatura";
  }

  private categoryName(transaction: Transaction): string {
    return this.categories().find((category) => category.id === transaction.categoryId)?.name ?? "";
  }

  private paymentName(transaction: Transaction): string {
    const account = (id: string | null): string => this.accounts().find((item) => item.id === id)?.name ?? "Conta";

    if (transaction.cardId) return this.cards().find((card) => card.id === transaction.cardId)?.name ?? "Cartão";
    if (transaction.kind === "INVESTMENT") {
      return transaction.sourceAccountId ? `${account(transaction.sourceAccountId)} para investimento` : `Investimento para ${account(transaction.destinationAccountId)}`;
    }
    if (transaction.type === "TRANSFER") {
      return `${account(transaction.sourceAccountId)} para ${account(transaction.destinationAccountId)}`;
    }
    return account(transaction.sourceAccountId ?? transaction.destinationAccountId);
  }

  private sum(type: TransactionType): number {
    return this.monthTransactions()
      .filter((transaction) => transaction.type === type && countsInTotals(transaction))
      .reduce((total, transaction) => total + toNumber(transaction.amount), 0);
  }
}
