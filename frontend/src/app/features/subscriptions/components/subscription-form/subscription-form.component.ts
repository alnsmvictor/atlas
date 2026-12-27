import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { finalize, map } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { Card } from "../../../../core/models/card.model";
import { Category } from "../../../../core/models/category.model";
import { CreateSubscriptionRequest, Subscription, SubscriptionBillingCycle, SubscriptionStatus } from "../../../../core/models/subscription.model";
import { SubscriptionsService } from "../../../../core/services/subscriptions.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { inkOn } from "../../../../shared/utils/color";
import { apiErrorMessage, joinWords, money, parseDay, toNumber } from "../../../../shared/utils/finance";
import { brandLabel } from "../../../../shared/utils/wallet-visual";
import { CYCLES, INACTIVE_COLOR, STATUSES, SUBSCRIPTION_COLORS, SUBSCRIPTION_ICONS, chargeDays, chargeWindow, cycleLabel, monthlyAmount, monthlyTotal, resumeDate, subscriptionVisual, windowTitle } from "../../utils/schedule";

const plain = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Criar e editar: a perfuradora mostra, na tira, os meses em que a cobrança cai. */
@Component({
  selector: "app-subscription-form",
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent, MoneyInputDirective, CountUpDirective, SlidingPillDirective],
  templateUrl: "./subscription-form.component.html",
  styleUrl: "./subscription-form.component.scss",
})
export class SubscriptionFormComponent implements OnInit, AfterViewInit {
  private readonly subscriptionsService = inject(SubscriptionsService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>("nameInput");

  /** Preenchido quando é edição. */
  readonly subscription = input<Subscription | null>(null);
  readonly subscriptions = input<Subscription[]>([]);
  readonly accounts = input<Account[]>([]);
  readonly cards = input<Card[]>([]);
  readonly categories = input<Category[]>([]);
  readonly closed = output<void>();
  readonly saved = output<void>();
  readonly deleteRequested = output<Subscription>();

  readonly isSaving = signal(false);
  readonly wasSubmitted = signal(false);
  readonly errorMessage = signal("");

  readonly cycles = CYCLES.map((cycle) => ({ ...cycle, dots: Array.from({ length: 12 }, (_, index) => index % cycle.months === 0) }));
  readonly statuses = STATUSES;
  readonly icons = SUBSCRIPTION_ICONS;
  readonly colors = SUBSCRIPTION_COLORS;
  readonly asMoney = money;
  readonly inkOn = inkOn;

  readonly form = this.formBuilder.nonNullable.group({
    name: [""],
    description: [""],
    amount: [0],
    billingCycle: ["MONTHLY" as SubscriptionBillingCycle],
    nextBillingDate: [""],
    method: ["ACCOUNT" as "ACCOUNT" | "CARD"],
    accountId: [""],
    cardId: [""],
    categoryId: [""],
    color: [SUBSCRIPTION_COLORS[0].toLowerCase()],
    icon: ["subscriptions"],
    status: ["ACTIVE" as SubscriptionStatus],
  });
  readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), { initialValue: this.form.getRawValue() });

  readonly isEdit = computed(() => this.subscription() !== null);
  readonly isCustomColor = computed(() => !this.colors.some((color) => color.toLowerCase() === this.value().color.toLowerCase()));
  readonly expenseCategories = computed(() => this.categories().filter((category) => category.type === "EXPENSE"));
  /** A API ainda não tira a categoria de uma assinatura; por isso a opção vazia só aparece quando já não há uma. */
  readonly canHaveNoCategory = computed(() => !this.subscription()?.categoryId);
  readonly cardOptions = computed(() => {
    const current = this.subscription()?.card;
    const cards = this.cards().map((card) => ({ id: card.id, label: `${card.name}, ${brandLabel(card.brand)}` }));
    return current && !cards.some((card) => card.id === current.id) ? [...cards, { id: current.id, label: `${current.name}, inativo` }] : cards;
  });

  readonly nameError = computed(() => {
    const { length } = this.value().name.trim();
    return length === 0 ? "Informe o nome da assinatura." : length < 2 ? "Use pelo menos 2 caracteres." : "";
  });
  readonly amountError = computed(() => (this.value().amount > 0 ? "" : "O valor deve ser maior que zero."));
  readonly dateError = computed(() => (this.value().nextBillingDate ? "" : "Informe a data da próxima cobrança."));
  readonly methodError = computed(() =>
    this.value().method === "ACCOUNT" ? (this.value().accountId ? "" : "Selecione uma conta.") : this.value().cardId ? "" : "Selecione um cartão.",
  );
  readonly isInvalid = computed(() => !!(this.nameError() || this.amountError() || this.dateError() || this.methodError()));

  readonly isResuming = computed(() => this.value().status === "ACTIVE" && !!this.subscription() && this.subscription()!.status !== "ACTIVE");
  /** Sem mudar a data, vale o dia escolhido antes; com outra data, o dia dela. */
  private readonly billingDay = computed(() =>
    this.subscription()?.nextBillingDate.slice(0, 10) === this.value().nextBillingDate ? this.subscription()?.billingDay : null,
  );

  readonly strip = computed(() => {
    const value = this.value();
    const isActive = value.status === "ACTIVE";
    const isBlank = !!(this.nameError() && this.amountError());
    const hasDate = !this.dateError();
    const billingDay = this.billingDay();
    const firstDate = hasDate && this.isResuming() ? resumeDate(value.nextBillingDate, value.billingCycle, billingDay) : value.nextBillingDate;
    const months = chargeWindow(hasDate ? parseDay(firstDate) : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1));
    const days = hasDate && isActive ? chargeDays(firstDate, value.billingCycle, months, billingDay) : months.map(() => null);
    const visual = subscriptionVisual(value);
    const missing = joinWords([this.amountError() && "o valor", this.dateError() && "a data"].filter(Boolean));
    const count = missing ? 0 : days.filter(Boolean).length;

    return {
      name: value.name.trim() || "Minha assinatura",
      detail: `${money(value.amount)}, ${cycleLabel(value.billingCycle).toLowerCase()}`,
      icon: visual.icon,
      color: isBlank ? INACTIVE_COLOR : visual.color,
      months: months.map((month, index) => ({ short: month.short, day: days[index] })),
      first: days.findIndex(Boolean),
      tape: isActive ? "" : `${value.status === "PAUSED" ? "Pausada" : "Cancelada"}, nenhuma cobrança será lançada`,
      label: !isActive
        ? value.status === "PAUSED" ? "Enquanto estiver pausada" : "Depois de cancelada"
        : missing ? `Falta ${missing}` : `${count} ${count === 1 ? "cobrança" : "cobranças"} ${windowTitle(months)}`,
      total: isActive ? count * value.amount : 0,
      coins: Array.from({ length: count }, (_, index) => index),
      coin: value.amount >= 1000 ? Math.round(value.amount).toLocaleString("pt-BR") : plain.format(value.amount),
    };
  });

  readonly before = computed(() => monthlyTotal(this.subscriptions()));
  readonly after = computed(() => {
    const { amount, billingCycle, status } = this.value();
    const others = monthlyTotal(this.subscriptions().filter((item) => item.id !== this.subscription()?.id));
    return others + (status === "ACTIVE" ? monthlyAmount(amount, billingCycle) : 0);
  });
  readonly changes = computed(() => Math.abs(this.after() - this.before()) >= 0.005);

  ngOnInit(): void {
    const subscription = this.subscription();
    if (!subscription) return;

    this.form.reset({
      name: subscription.name,
      description: subscription.description ?? "",
      amount: toNumber(subscription.amount),
      billingCycle: subscription.billingCycle,
      nextBillingDate: subscription.nextBillingDate.slice(0, 10),
      method: subscription.cardId ? "CARD" : "ACCOUNT",
      // Conta excluída não serve mais: o campo volta vazio e pede outra.
      accountId: this.accounts().length && !this.accounts().some((account) => account.id === subscription.accountId) ? "" : (subscription.accountId ?? ""),
      cardId: subscription.cardId ?? "",
      categoryId: subscription.categoryId ?? "",
      color: subscriptionVisual(subscription).color,
      icon: this.icons.find((option) => option.value === subscription.icon)?.value ?? "subscriptions",
      status: subscription.status,
    });
    // A cor já escolhida volta como foi gravada, sem o ajuste de contraste.
    if (subscription.color && subscription.color !== SUBSCRIPTION_COLORS[0]) this.form.controls.color.setValue(subscription.color);
  }

  ngAfterViewInit(): void {
    if (!this.isEdit()) this.nameInput().nativeElement.focus({ preventScroll: true });
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.isSaving() || this.isInvalid()) return;

    const value = this.value();
    const subscription = this.subscription();
    const description = value.description.trim();
    const payload: CreateSubscriptionRequest = {
      name: value.name.trim(),
      amount: value.amount,
      billingCycle: value.billingCycle,
      nextBillingDate: value.nextBillingDate,
      color: value.color.toLowerCase(),
      icon: value.icon,
      ...((description || subscription?.description) && { description }),
      ...(value.categoryId && { categoryId: value.categoryId }),
      ...(value.method === "ACCOUNT" ? { accountId: value.accountId } : { cardId: value.cardId }),
    };
    const request = subscription
      ? this.subscriptionsService.update(subscription.id, { ...payload, status: value.status })
      : this.subscriptionsService.create(payload);

    this.isSaving.set(true);
    request.pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: () => {
        this.host.classList.add("is-finishing");
        this.saved.emit();
      },
      error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar a assinatura. Tente de novo.")),
    });
  }
}
