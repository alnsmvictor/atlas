import { CommonModule } from "@angular/common";
import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { catchError, finalize, forkJoin, of } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { Card } from "../../../../core/models/card.model";
import { Category } from "../../../../core/models/category.model";
import {
  CreateSubscriptionRequest,
  Subscription,
  SubscriptionBillingCycle,
  SubscriptionStatus,
  UpdateSubscriptionRequest,
} from "../../../../core/models/subscription.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { CardsService } from "../../../../core/services/cards.service";
import { CategoriesService } from "../../../../core/services/categories.service";
import { SubscriptionsService } from "../../../../core/services/subscriptions.service";

type SubscriptionModalMode = "create" | "edit";
type PaymentMethod = "ACCOUNT" | "CARD";

interface SubscriptionSummaryCard {
  icon: string;
  label: string;
  value: string;
  helper: string;
  tone: "primary" | "neutral" | "warning" | "success";
}

interface AnalysisItem {
  label: string;
  value: string;
  amount: number;
  percentage: number;
  color: string;
}

@Component({
  selector: "app-subscriptions-page",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./subscriptions.page.html",
  styleUrl: "./subscriptions.page.scss",
})
export class SubscriptionsPage implements OnInit {
  private readonly subscriptionsService = inject(SubscriptionsService);
  private readonly accountsService = inject(AccountsService);
  private readonly cardsService = inject(CardsService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly formBuilder = inject(FormBuilder);

  readonly subscriptions = signal<Subscription[]>([]);
  readonly accounts = signal<Account[]>([]);
  readonly cards = signal<Card[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly isLoading = signal(false);
  readonly isSubmitting = signal(false);
  readonly isDeleting = signal(false);
  readonly isModalOpen = signal(false);
  readonly isModalClosing = signal(false);
  readonly selectedSubscription = signal<Subscription | null>(null);
  readonly subscriptionToDelete = signal<Subscription | null>(null);
  readonly mode = signal<SubscriptionModalMode>("create");
  readonly visibleLimit = signal(8);
  readonly errorMessage = signal("");
  readonly modalErrorMessage = signal("");
  readonly deleteErrorMessage = signal("");

  readonly billingCycles: { value: SubscriptionBillingCycle; label: string; helper: string }[] = [
    { value: "MONTHLY", label: "Mensal", helper: "todo mes" },
    { value: "BIMONTHLY", label: "Bimestral", helper: "a cada 2 meses" },
    { value: "QUARTERLY", label: "Trimestral", helper: "a cada 3 meses" },
    { value: "SEMIANNUAL", label: "Semestral", helper: "a cada 6 meses" },
    { value: "ANNUAL", label: "Anual", helper: "uma vez ao ano" },
  ];

  readonly statuses: { value: SubscriptionStatus; label: string }[] = [
    { value: "ACTIVE", label: "Ativa" },
    { value: "PAUSED", label: "Pausada" },
    { value: "CANCELED", label: "Cancelada" },
  ];

  readonly iconOptions = [
    "subscriptions",
    "movie",
    "music_note",
    "cloud",
    "fitness_center",
    "wifi",
    "school",
    "sports_esports",
    "newspaper",
    "workspace_premium",
  ];

  readonly colorOptions = [
    "#22C55E",
    "#006E2F",
    "#E50914",
    "#1DB954",
    "#3B82F6",
    "#8B5CF6",
    "#F59E0B",
    "#EF4444",
  ];

  readonly subscriptionForm = this.formBuilder.nonNullable.group({
    name: ["", [Validators.required, Validators.minLength(2)]],
    description: [""],
    amount: [0, [Validators.required, Validators.min(0.01)]],
    billingCycle: ["MONTHLY" as SubscriptionBillingCycle, [Validators.required]],
    nextBillingDate: ["", [Validators.required]],
    paymentMethod: ["ACCOUNT" as PaymentMethod, [Validators.required]],
    accountId: ["", [Validators.required]],
    cardId: [""],
    categoryId: [""],
    color: ["#22C55E"],
    icon: ["subscriptions"],
    status: ["ACTIVE" as SubscriptionStatus, [Validators.required]],
  });

  readonly activeSubscriptions = computed(() =>
    this.subscriptions().filter((subscription) => subscription.status === "ACTIVE")
  );

  readonly monthlyTotal = computed(() =>
    this.activeSubscriptions().reduce((total, subscription) => total + this.getMonthlyEquivalent(subscription), 0)
  );

  readonly annualEstimatedTotal = computed(() => this.monthlyTotal() * 12);

  readonly nextSubscription = computed(() => {
    const [next] = [...this.activeSubscriptions()].sort((current, item) => {
      return this.parseDate(current.nextBillingDate).getTime() - this.parseDate(item.nextBillingDate).getTime();
    });

    return next ?? null;
  });

  readonly summaryCards = computed<SubscriptionSummaryCard[]>(() => [
    {
      icon: "payments",
      label: "Total mensal",
      value: this.formatCurrency(this.monthlyTotal()),
      helper: "Equivalente mensal ativo",
      tone: "primary",
    },
    {
      icon: "event_available",
      label: "Assinaturas ativas",
      value: String(this.activeSubscriptions().length),
      helper: `${this.subscriptions().length} cadastrada(s)`,
      tone: "success",
    },
    {
      icon: "event_repeat",
      label: "Proxima cobranca",
      value: this.nextSubscription()?.name ?? "Nenhuma",
      helper: this.nextSubscription() ? this.getDaysRemainingLabel(this.nextSubscription()!) : "Sem assinatura ativa",
      tone: "warning",
    },
    {
      icon: "calendar_month",
      label: "Total anual estimado",
      value: this.formatCurrency(this.annualEstimatedTotal()),
      helper: "Com base no total mensal",
      tone: "neutral",
    },
  ]);

  readonly subscriptionsByCategory = computed<AnalysisItem[]>(() => {
    const totals = new Map<string, { label: string; amount: number; color: string }>();

    this.activeSubscriptions().forEach((subscription) => {
      const label = subscription.category?.name ?? "Sem categoria";
      const current = totals.get(label) ?? {
        label,
        amount: 0,
        color: subscription.category?.color ?? subscription.color ?? "#22C55E",
      };
      current.amount += this.getMonthlyEquivalent(subscription);
      totals.set(label, current);
    });

    return this.toAnalysisItems(Array.from(totals.values()));
  });

  readonly subscriptionsByCycle = computed<AnalysisItem[]>(() => {
    const totals = new Map<string, { label: string; amount: number; color: string }>();

    this.activeSubscriptions().forEach((subscription) => {
      const label = this.getBillingCycleLabel(subscription.billingCycle);
      const current = totals.get(label) ?? {
        label,
        amount: 0,
        color: "#22C55E",
      };
      current.amount += this.getMonthlyEquivalent(subscription);
      totals.set(label, current);
    });

    return this.toAnalysisItems(Array.from(totals.values()));
  });

  ngOnInit(): void {
    this.loadInitialData();
  }

  loadInitialData(): void {
    this.isLoading.set(true);
    this.errorMessage.set("");

    forkJoin({
      subscriptions: this.subscriptionsService.getAll().pipe(
        catchError(() => {
          this.errorMessage.set("Nao foi possivel carregar suas assinaturas.");
          return of<Subscription[]>([]);
        })
      ),
      accounts: this.accountsService.getAll().pipe(catchError(() => of<Account[]>([]))),
      cards: this.cardsService.getAll().pipe(catchError(() => of<Card[]>([]))),
      categories: this.categoriesService.getAll().pipe(catchError(() => of<Category[]>([]))),
    }).pipe(
      finalize(() => {
        this.isLoading.set(false);
      })
    ).subscribe({
      next: ({ subscriptions, accounts, cards, categories }) => {
        this.subscriptions.set(subscriptions);
        this.accounts.set(accounts);
        this.cards.set(cards);
        this.categories.set(categories);
        this.visibleLimit.set(8);
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel carregar suas assinaturas.");
      },
    });
  }

  openCreateModal(): void {
    this.mode.set("create");
    this.selectedSubscription.set(null);
    this.modalErrorMessage.set("");
    this.resetForm();
    this.applyPaymentValidators();
    this.isModalClosing.set(false);
    this.isModalOpen.set(true);
  }

  openEditModal(subscription: Subscription): void {
    this.mode.set("edit");
    this.selectedSubscription.set(subscription);
    this.modalErrorMessage.set("");
    this.fillForm(subscription);
    this.applyPaymentValidators();
    this.isModalClosing.set(false);
    this.isModalOpen.set(true);
  }

  closeModal(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.isModalClosing.set(true);
    window.setTimeout(() => {
      this.isModalOpen.set(false);
      this.isModalClosing.set(false);
      this.mode.set("create");
      this.selectedSubscription.set(null);
      this.modalErrorMessage.set("");
      this.resetForm();
    }, 220);
  }

  submitSubscription(): void {
    this.modalErrorMessage.set("");
    this.applyPaymentValidators();

    if (this.subscriptionForm.invalid) {
      this.subscriptionForm.markAllAsTouched();
      this.modalErrorMessage.set("Preencha os campos obrigatorios para salvar a assinatura.");
      return;
    }

    if (this.mode() === "edit") {
      this.updateSubscription();
      return;
    }

    this.createSubscription();
  }

  openDeleteConfirmation(subscription: Subscription): void {
    this.deleteErrorMessage.set("");
    this.subscriptionToDelete.set(subscription);
  }

  closeDeleteConfirmation(): void {
    if (this.isDeleting()) {
      return;
    }

    this.subscriptionToDelete.set(null);
    this.deleteErrorMessage.set("");
  }

  confirmDeleteSubscription(): void {
    const subscription = this.subscriptionToDelete();

    if (!subscription) {
      return;
    }

    this.isDeleting.set(true);
    this.deleteErrorMessage.set("");

    this.subscriptionsService.delete(subscription.id).pipe(
      finalize(() => {
        this.isDeleting.set(false);
      })
    ).subscribe({
      next: () => {
        this.subscriptionToDelete.set(null);
        this.loadInitialData();
      },
      error: () => {
        this.deleteErrorMessage.set("Nao foi possivel excluir esta assinatura.");
      },
    });
  }

  onPaymentMethodChange(method: PaymentMethod): void {
    this.subscriptionForm.controls.paymentMethod.setValue(method);

    if (method === "ACCOUNT") {
      this.subscriptionForm.controls.cardId.setValue("");
    } else {
      this.subscriptionForm.controls.accountId.setValue("");
    }

    this.applyPaymentValidators();
  }

  selectIcon(icon: string): void {
    this.subscriptionForm.controls.icon.setValue(icon);
  }

  selectColor(color: string): void {
    this.subscriptionForm.controls.color.setValue(color);
  }

  isCustomColor(): boolean {
    return !this.colorOptions.includes(this.subscriptionForm.controls.color.value);
  }

  hasFieldError(field: keyof typeof this.subscriptionForm.controls, error: string): boolean {
    const control = this.subscriptionForm.controls[field];
    return control.hasError(error) && (control.dirty || control.touched);
  }

  visibleSubscriptions(): Subscription[] {
    return this.subscriptions().slice(0, this.visibleLimit());
  }

  canShowMore(): boolean {
    return this.subscriptions().length > this.visibleLimit();
  }

  showMore(): void {
    this.visibleLimit.update((limit) => limit + 8);
  }

  activeCards(): Card[] {
    return this.cards().filter((card) => card.status === "ACTIVE");
  }

  getSubscriptionIcon(subscription: Subscription): string {
    return subscription.icon || subscription.category?.icon || "subscriptions";
  }

  getSubscriptionColor(subscription: Subscription): string {
    return subscription.color || subscription.category?.color || "#22C55E";
  }

  getStatusLabel(status: SubscriptionStatus): string {
    const labels: Record<SubscriptionStatus, string> = {
      ACTIVE: "Ativa",
      PAUSED: "Pausada",
      CANCELED: "Cancelada",
    };

    return labels[status];
  }

  getBillingCycleLabel(cycle: SubscriptionBillingCycle): string {
    const labels: Record<SubscriptionBillingCycle, string> = {
      MONTHLY: "Mensal",
      BIMONTHLY: "Bimestral",
      QUARTERLY: "Trimestral",
      SEMIANNUAL: "Semestral",
      ANNUAL: "Anual",
    };

    return labels[cycle];
  }

  getPaymentMethodLabel(subscription: Subscription): string {
    if (subscription.account) {
      return `${subscription.account.name}${subscription.account.institution ? ` - ${subscription.account.institution}` : ""}`;
    }

    if (subscription.card) {
      return `${subscription.card.name} - ${subscription.card.brand}`;
    }

    return "Forma de pagamento indisponivel";
  }

  getDaysRemainingLabel(subscription: Subscription): string {
    const today = this.startOfDay(new Date());
    const billingDate = this.startOfDay(this.parseDate(subscription.nextBillingDate));
    const days = Math.round((billingDate.getTime() - today.getTime()) / 86400000);

    if (days === 0) return "Vence hoje";
    if (days === 1) return "Vence amanha";
    if (days > 1) return `Vence em ${days} dias`;
    if (days === -1) return "Vencida ha 1 dia";
    return `Vencida ha ${Math.abs(days)} dias`;
  }

  formatDate(value: string): string {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(this.parseDate(value));
  }

  formatCurrency(value: number | string): string {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(this.toNumber(value));
  }

  insightText(): string {
    const pausedOrCanceled = this.subscriptions().filter((subscription) => subscription.status !== "ACTIVE").length;

    if (pausedOrCanceled > 0) {
      return `${pausedOrCanceled} assinatura(s) pausada(s) ou cancelada(s) ainda estao no seu historico.`;
    }

    return "Revise suas assinaturas mensalmente para evitar cobrancas esquecidas.";
  }

  private createSubscription(): void {
    const payload = this.buildCreatePayload();
    this.isSubmitting.set(true);

    this.subscriptionsService.create(payload).pipe(
      finalize(() => {
        this.isSubmitting.set(false);
      })
    ).subscribe({
      next: () => {
        this.finishSubmit();
      },
      error: () => {
        this.modalErrorMessage.set("Nao foi possivel salvar esta assinatura.");
      },
    });
  }

  private updateSubscription(): void {
    const subscription = this.selectedSubscription();

    if (!subscription) {
      this.modalErrorMessage.set("Nao foi possivel salvar esta assinatura.");
      return;
    }

    const payload = this.buildUpdatePayload();
    this.isSubmitting.set(true);

    this.subscriptionsService.update(subscription.id, payload).pipe(
      finalize(() => {
        this.isSubmitting.set(false);
      })
    ).subscribe({
      next: () => {
        this.finishSubmit();
      },
      error: () => {
        this.modalErrorMessage.set("Nao foi possivel salvar esta assinatura.");
      },
    });
  }

  private finishSubmit(): void {
    this.isModalOpen.set(false);
    this.isModalClosing.set(false);
    this.mode.set("create");
    this.selectedSubscription.set(null);
    this.resetForm();
    this.loadInitialData();
  }

  private buildCreatePayload(): CreateSubscriptionRequest {
    const formValue = this.subscriptionForm.getRawValue();
    const payload: CreateSubscriptionRequest = {
      name: formValue.name.trim(),
      amount: this.toNumber(formValue.amount),
      billingCycle: formValue.billingCycle,
      nextBillingDate: formValue.nextBillingDate,
    };

    this.assignOptionalFields(payload, formValue);
    this.assignPaymentField(payload, formValue);
    return payload;
  }

  private buildUpdatePayload(): UpdateSubscriptionRequest {
    const formValue = this.subscriptionForm.getRawValue();
    const payload: UpdateSubscriptionRequest = {
      ...this.buildCreatePayload(),
      status: formValue.status,
    };

    return payload;
  }

  private assignOptionalFields(
    payload: CreateSubscriptionRequest,
    formValue: ReturnType<typeof this.subscriptionForm.getRawValue>
  ): void {
    const description = formValue.description.trim();
    const categoryId = formValue.categoryId.trim();
    const color = formValue.color.trim();
    const icon = formValue.icon.trim();

    if (description) payload.description = description;
    if (categoryId) payload.categoryId = categoryId;
    if (color) payload.color = color;
    if (icon) payload.icon = icon;
  }

  private assignPaymentField(
    payload: CreateSubscriptionRequest,
    formValue: ReturnType<typeof this.subscriptionForm.getRawValue>
  ): void {
    if (formValue.paymentMethod === "ACCOUNT") {
      payload.accountId = formValue.accountId;
      return;
    }

    payload.cardId = formValue.cardId;
  }

  private fillForm(subscription: Subscription): void {
    const paymentMethod: PaymentMethod = subscription.cardId ? "CARD" : "ACCOUNT";

    this.subscriptionForm.reset({
      name: subscription.name,
      description: subscription.description ?? "",
      amount: this.toNumber(subscription.amount),
      billingCycle: subscription.billingCycle,
      nextBillingDate: this.formatDateInput(subscription.nextBillingDate),
      paymentMethod,
      accountId: subscription.accountId ?? "",
      cardId: subscription.cardId ?? "",
      categoryId: subscription.categoryId ?? "",
      color: subscription.color ?? subscription.category?.color ?? "#22C55E",
      icon: subscription.icon ?? subscription.category?.icon ?? "subscriptions",
      status: subscription.status,
    });
  }

  private resetForm(): void {
    this.subscriptionForm.reset({
      name: "",
      description: "",
      amount: 0,
      billingCycle: "MONTHLY",
      nextBillingDate: "",
      paymentMethod: "ACCOUNT",
      accountId: "",
      cardId: "",
      categoryId: "",
      color: "#22C55E",
      icon: "subscriptions",
      status: "ACTIVE",
    });
  }

  private applyPaymentValidators(): void {
    const paymentMethod = this.subscriptionForm.controls.paymentMethod.value;
    const accountControl = this.subscriptionForm.controls.accountId;
    const cardControl = this.subscriptionForm.controls.cardId;

    if (paymentMethod === "ACCOUNT") {
      accountControl.setValidators([Validators.required]);
      cardControl.clearValidators();
    } else {
      cardControl.setValidators([Validators.required]);
      accountControl.clearValidators();
    }

    accountControl.updateValueAndValidity({ emitEvent: false });
    cardControl.updateValueAndValidity({ emitEvent: false });
  }

  private getMonthlyEquivalent(subscription: Subscription): number {
    const divisors: Record<SubscriptionBillingCycle, number> = {
      MONTHLY: 1,
      BIMONTHLY: 2,
      QUARTERLY: 3,
      SEMIANNUAL: 6,
      ANNUAL: 12,
    };

    return this.toNumber(subscription.amount) / divisors[subscription.billingCycle];
  }

  private toAnalysisItems(items: { label: string; amount: number; color: string }[]): AnalysisItem[] {
    const total = items.reduce((sum, item) => sum + item.amount, 0);

    return items
      .sort((current, next) => next.amount - current.amount)
      .map((item) => ({
        label: item.label,
        amount: item.amount,
        value: this.formatCurrency(item.amount),
        percentage: total > 0 ? Math.round((item.amount / total) * 100) : 0,
        color: item.color,
      }));
  }

  private formatDateInput(value: string): string {
    const dateOnly = value.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(dateOnly) ? dateOnly : "";
  }

  private parseDate(value: string): Date {
    const dateOnly = value.slice(0, 10);

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
      const [year, month, day] = dateOnly.split("-").map(Number);
      return new Date(year, month - 1, day);
    }

    return new Date(value);
  }

  private startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  private toNumber(value: number | string): number {
    const amount = Number(value);
    return Number.isFinite(amount) ? amount : 0;
  }
}
