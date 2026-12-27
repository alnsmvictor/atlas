import { Component, DestroyRef, ElementRef, OnInit, computed, inject, signal, viewChild } from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { finalize } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { Category } from "../../../../core/models/category.model";
import { Transaction } from "../../../../core/models/transaction.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { CategoriesService } from "../../../../core/services/categories.service";
import { DashboardPeriodService } from "../../../../core/services/dashboard-period.service";
import { TransactionsService } from "../../../../core/services/transaction.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { PocketComponent } from "../../../../shared/components/pocket/pocket.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { EASE_OBJECT, MotionService } from "../../../../shared/motion/motion";
import {
  accountDelta,
  availableBalance,
  dayMonth,
  money,
  monthName,
  movementOf,
  parseDay,
  toNumber,
  transactionVisual,
} from "../../../../shared/utils/finance";
import { accountTypeLabel, accountVisual } from "../../../../shared/utils/wallet-visual";
import { AccountDeleteComponent } from "../../components/account-delete/account-delete.component";
import { AccountFormComponent } from "../../components/account-form/account-form.component";
import { EmptyWalletComponent } from "../../components/empty-wallet/empty-wallet.component";

const LATEST = 4;

@Component({
  selector: "app-accounts-page",
  standalone: true,
  imports: [RouterLink, IconComponent, PocketComponent, CountUpDirective, AccountDeleteComponent, AccountFormComponent, EmptyWalletComponent],
  templateUrl: "./accounts.page.html",
  styleUrl: "./accounts.page.scss",
})
export class AccountsPage implements OnInit {
  private readonly accountsService = inject(AccountsService);
  private readonly transactionsService = inject(TransactionsService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly periodService = inject(DashboardPeriodService);
  private readonly motion = inject(MotionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly wallet = viewChild<ElementRef<HTMLElement>>("wallet");

  readonly accounts = signal<Account[]>([]);
  readonly transactions = signal<Transaction[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly hasLoaded = signal(false);
  readonly intro = signal(false);
  readonly errorMessage = signal("");
  readonly movementsError = signal(false);
  readonly selectedId = signal("");
  readonly isFormOpen = signal(false);
  readonly accountToEdit = signal<Account | null>(null);
  readonly accountToDelete = signal<Account | null>(null);

  readonly month = toSignal(this.periodService.selectedMonth$, { requireSync: true });
  readonly monthLabel = computed(() => monthName(parseDay(`${this.month()}-01`)));
  readonly asMoney = money;

  readonly selected = computed(() => this.accounts().find((account) => account.id === this.selectedId()) ?? this.accounts()[0] ?? null);
  readonly available = computed(() => availableBalance(this.accounts()));
  readonly total = computed(() => this.accounts().reduce((sum, account) => sum + toNumber(account.currentBalance), 0));

  readonly cards = computed(() => {
    const accounts = this.accounts();
    const selected = this.selected();
    // A escolhida fica na frente, encostada no bolso; as outras mantêm a ordem atrás dela.
    const stack = [...accounts.filter((account) => account.id !== selected?.id).reverse(), ...(selected ? [selected] : [])];

    return accounts.map((account) => ({
      account,
      visual: accountVisual(account),
      subtitle: [accountTypeLabel(account.type), account.institution].filter(Boolean).join(", "),
      position: stack.indexOf(account),
      isSelected: account === selected,
    }));
  });

  /** Quanto cada conta pesa no total. Conta no vermelho não ocupa a barra. */
  readonly shares = computed(() => {
    const positives = this.accounts().filter((account) => toNumber(account.currentBalance) > 0);
    const sum = positives.reduce((total, account) => total + toNumber(account.currentBalance), 0);
    return positives.map((account) => {
      const percentage = (toNumber(account.currentBalance) / sum) * 100;
      return {
        id: account.id,
        name: account.name,
        color: accountVisual(account).light,
        percentage,
        label: `${new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(percentage)}%`,
      };
    });
  });

  readonly statement = computed(() => {
    const account = this.selected();
    if (!account) return null;

    const start = `${this.month()}-01`;
    const movements = this.transactions()
      .filter((transaction) => transaction.status !== "CANCELED")
      .map((transaction) => ({ transaction, date: transaction.transactionDate.slice(0, 10), delta: accountDelta(movementOf(transaction), account.id) }))
      .filter((item) => item.delta !== 0);
    const inMonth = movements.filter((item) => item.date.startsWith(this.month()));
    const balance = toNumber(account.currentBalance);
    const income = inMonth.reduce((sum, item) => sum + Math.max(0, item.delta), 0);
    const expense = inMonth.reduce((sum, item) => sum + Math.max(0, -item.delta), 0);
    // O saldo de hoje menos tudo que aconteceu do começo do mês para cá.
    const opening = balance - movements.filter((item) => item.date >= start).reduce((sum, item) => sum + item.delta, 0);
    const scale = Math.max(Math.abs(opening), income, expense) || 1;

    return {
      account,
      visual: accountVisual(account),
      balance,
      subtitle: [account.institution, account.description].filter(Boolean).join(", ") || accountTypeLabel(account.type),
      lines: [
        { label: `Começou ${this.monthLabel()} com`, text: money(opening), share: (Math.abs(opening) / scale) * 100, color: accountVisual(account).light, tone: "" },
        { label: "Entrou", text: `${income ? "+ " : ""}${money(income)}`, share: (income / scale) * 100, color: "var(--atlas-income)", tone: income ? "positive" : "" },
        { label: "Saiu", text: `${expense ? "− " : ""}${money(expense)}`, share: (expense / scale) * 100, color: "var(--atlas-expense)", tone: "" },
      ],
      latest: inMonth.slice(0, LATEST).map(({ transaction, date, delta }) => ({
        id: transaction.id,
        title: this.titleOf(transaction, delta),
        visual: transactionVisual(transaction, this.categories().find((category) => category.id === transaction.categoryId)),
        day: dayMonth(parseDay(date)),
        amount: `${delta > 0 ? "+" : "−"} ${money(Math.abs(delta))}`,
        isIncome: delta > 0,
      })),
    };
  });

  ngOnInit(): void {
    this.load();
    this.categoriesService.getAll().subscribe({ next: (categories) => this.categories.set(categories), error: () => undefined });

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (!params.has("nova")) return;

      this.openForm();
      this.router.navigate([], { relativeTo: this.route, queryParams: { nova: null }, queryParamsHandling: "merge", replaceUrl: true });
    });
  }

  load(): void {
    this.errorMessage.set("");
    this.accountsService.getAll().pipe(finalize(() => this.hasLoaded.set(true))).subscribe({
      next: (accounts) => {
        if (!this.hasLoaded()) this.intro.set(this.motion.firstVisit("contas"));
        this.accounts.set(accounts);
      },
      error: () => this.errorMessage.set("Não foi possível carregar suas contas."),
    });
    this.loadMovements();
  }

  loadMovements(): void {
    this.movementsError.set(false);
    this.transactionsService.getAll().subscribe({
      next: (transactions) => this.transactions.set(transactions),
      error: () => this.movementsError.set(true),
    });
  }

  /** A conta sobe do bolso e desce na frente das outras. */
  select(account: Account): void {
    if (account.id === this.selected()?.id) return;

    const card = this.wallet()?.nativeElement.querySelector<HTMLElement>(`[data-account="${account.id}"]`);
    const from = card?.offsetTop ?? 0;
    this.selectedId.set(account.id);
    if (!card || this.motion.reduced) return;

    requestAnimationFrame(() => {
      const distance = from - card.offsetTop;
      card.animate(
        [
          { transform: `translateY(${distance}px)` },
          { transform: `translateY(${distance - 72}px)`, offset: 0.4 },
          { transform: "none" },
        ],
        { duration: 600, easing: EASE_OBJECT },
      );
    });
  }

  openForm(account: Account | null = null): void {
    this.accountToEdit.set(account);
    this.isFormOpen.set(true);
  }

  onSaved(id: string): void {
    this.isFormOpen.set(false);
    if (id) this.selectedId.set(id);
    this.load();
  }

  onDeleted(): void {
    this.accountToDelete.set(null);
    this.selectedId.set("");
    this.load();
  }

  private titleOf(transaction: Transaction, delta: number): string {
    if (transaction.type !== "TRANSFER") return transaction.description;
    const otherId = delta > 0 ? transaction.sourceAccountId : transaction.destinationAccountId;
    const other = this.accounts().find((account) => account.id === otherId)?.name;
    return other ? `${delta > 0 ? "De" : "Para"} ${other}` : transaction.description;
  }
}
