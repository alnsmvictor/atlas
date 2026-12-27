import { Component, ElementRef, OnInit, computed, effect, inject, signal, untracked, viewChild } from "@angular/core";
import { finalize } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { Card } from "../../../../core/models/card.model";
import { Category } from "../../../../core/models/category.model";
import { Subscription } from "../../../../core/models/subscription.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { CardsService } from "../../../../core/services/cards.service";
import { CategoriesService } from "../../../../core/services/categories.service";
import { SubscriptionsService } from "../../../../core/services/subscriptions.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { EASE_OBJECT, MotionService } from "../../../../shared/motion/motion";
import { dayMonth, money, parseDay, toNumber } from "../../../../shared/utils/finance";
import { EmptyRollComponent } from "../../components/empty-roll/empty-roll.component";
import { SubscriptionDeleteComponent } from "../../components/subscription-delete/subscription-delete.component";
import { SubscriptionFormComponent } from "../../components/subscription-form/subscription-form.component";
import { INACTIVE_COLOR, chargeDays, chargeWindow, cycleLabel, daysUntil, dueText, monthlyAmount, monthlyTotal, subscriptionVisual, windowTitle } from "../../utils/schedule";

const plain = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

@Component({
  selector: "app-subscriptions-page",
  standalone: true,
  imports: [IconComponent, CountUpDirective, EmptyRollComponent, SubscriptionDeleteComponent, SubscriptionFormComponent],
  templateUrl: "./subscriptions.page.html",
  styleUrl: "./subscriptions.page.scss",
})
export class SubscriptionsPage implements OnInit {
  private readonly subscriptionsService = inject(SubscriptionsService);
  private readonly accountsService = inject(AccountsService);
  private readonly cardsService = inject(CardsService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly motion = inject(MotionService);
  private readonly receipt = viewChild<ElementRef<HTMLElement>>("receipt");
  private printed = "";

  readonly subscriptions = signal<Subscription[]>([]);
  readonly accounts = signal<Account[]>([]);
  readonly cards = signal<Card[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly hasLoaded = signal(false);
  readonly errorMessage = signal("");
  /** Mês lido pela moldura, de 0 a 11. */
  readonly month = signal(0);

  readonly isFormOpen = signal(false);
  readonly subscriptionToEdit = signal<Subscription | null>(null);
  readonly subscriptionToDelete = signal<Subscription | null>(null);

  readonly asMoney = money;
  readonly asPlain = (value: number): string => plain.format(value);

  readonly active = computed(() => this.subscriptions().filter((subscription) => subscription.status === "ACTIVE"));
  readonly perMonth = computed(() => monthlyTotal(this.subscriptions()));
  readonly next = computed(() => {
    const [next] = [...this.active()].sort((a, b) => a.nextBillingDate.localeCompare(b.nextBillingDate));
    if (!next) return null;
    const days = daysUntil(parseDay(next.nextBillingDate));
    return { subscription: next, when: days > 1 ? `em ${days} dias` : days === 1 ? "amanhã" : "hoje" };
  });

  readonly months = computed(() => chargeWindow(this.next() ? parseDay(this.next()!.subscription.nextBillingDate) : new Date()));
  readonly title = computed(() => windowTitle(this.months()));
  readonly rows = computed(() =>
    this.subscriptions().map((subscription) => {
      const isActive = subscription.status === "ACTIVE";
      const visual = subscriptionVisual(subscription);
      const cycle = cycleLabel(subscription.billingCycle);
      return {
        subscription,
        isActive,
        icon: visual.icon,
        color: isActive ? visual.color : INACTIVE_COLOR,
        method: `${cycle}, ${subscription.cardId ? "cartão" : "conta"}`,
        situation: `${cycle}, ${isActive ? dayMonth(parseDay(subscription.nextBillingDate)) : subscription.status === "PAUSED" ? "pausada" : "cancelada"}`,
        amount: toNumber(subscription.amount),
        days: chargeDays(subscription.nextBillingDate, subscription.billingCycle, this.months(), subscription.billingDay),
      };
    }),
  );
  readonly activeRows = computed(() => this.rows().filter((row) => row.isActive));
  readonly totals = computed(() => {
    const totals = this.months().map((_, index) => this.activeRows().reduce((sum, row) => sum + (row.days[index] ? row.amount : 0), 0));
    const max = Math.max(...totals);
    const isUneven = totals.some((total) => total !== max);
    return totals.map((total) => ({ total, isHighest: isUneven && max > 0 && total === max }));
  });

  /** O recibo do mês lido. */
  readonly charges = computed(() => {
    const month = this.months()[this.month()].date;
    const next = this.next()?.subscription.id;
    return this.activeRows()
      .filter((row) => row.days[this.month()])
      .map(({ subscription, days, amount }) => {
        const date = new Date(month.getFullYear(), month.getMonth(), days[this.month()]!);
        return {
          id: subscription.id,
          date,
          day: dayMonth(date),
          name: subscription.name,
          due: dueText(date),
          method: subscription.card?.name ?? subscription.account?.name ?? "",
          amount,
          isNext: this.month() === 0 && subscription.id === next,
        };
      })
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  });

  readonly weights = computed(() => {
    const groups = new Map<string, { name: string; amount: number; color: string; largest: number }>();
    for (const { subscription, color } of this.activeRows()) {
      const amount = monthlyAmount(subscription.amount, subscription.billingCycle);
      const id = subscription.categoryId ?? "";
      const group = groups.get(id) ?? { name: subscription.category?.name ?? "Sem categoria", amount: 0, color, largest: 0 };
      group.amount += amount;
      // A barra usa a cor da assinatura que mais pesa na categoria.
      if (amount > group.largest) Object.assign(group, { color, largest: amount });
      groups.set(id, group);
    }
    const total = this.perMonth() || 1;
    return [...groups].map(([id, group]) => ({ id, ...group, share: (group.amount / total) * 100 })).sort((a, b) => b.amount - a.amount);
  });

  constructor() {
    effect(() => {
      const paper = this.receipt()?.nativeElement;
      const key = paper ? `${this.month()}|${this.charges().map((charge) => charge.id + charge.amount).join()}` : "";
      if (key && key !== this.printed) untracked(() => this.print(paper!));
      this.printed = key;
    });
  }

  ngOnInit(): void {
    this.load();
    this.accountsService.getAll().subscribe({ next: (accounts) => this.accounts.set(accounts.filter((account) => account.isActive)), error: () => undefined });
    this.cardsService.getAll().subscribe({ next: (cards) => this.cards.set(cards.filter((card) => card.status === "ACTIVE")), error: () => undefined });
    this.categoriesService.getAll().subscribe({ next: (categories) => this.categories.set(categories), error: () => undefined });
  }

  load(): void {
    this.errorMessage.set("");
    this.subscriptionsService
      .getAll()
      .pipe(finalize(() => this.hasLoaded.set(true)))
      .subscribe({
        next: (subscriptions) => this.subscriptions.set(subscriptions),
        error: () => this.errorMessage.set("Não foi possível carregar suas assinaturas."),
      });
  }

  read(month: number): void {
    this.month.set(Math.min(11, Math.max(0, month)));
  }

  openForm(subscription: Subscription | null = null): void {
    this.subscriptionToEdit.set(subscription);
    this.isFormOpen.set(true);
  }

  askToDelete(subscription: Subscription): void {
    this.isFormOpen.set(false);
    this.subscriptionToDelete.set(subscription);
  }

  onSaved(): void {
    this.isFormOpen.set(false);
    this.load();
  }

  onDeleted(): void {
    this.subscriptionToDelete.set(null);
    this.load();
  }

  private print(paper: HTMLElement): void {
    this.motion.play(paper, [{ transform: "translateY(-85%)" }, { transform: "translateY(-38%)", offset: 0.45 }, { transform: "translateY(-36%)", offset: 0.55 }, { transform: "none" }], { duration: 600, easing: EASE_OBJECT });
  }
}
