import { CommonModule } from "@angular/common";
import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { finalize, forkJoin } from "rxjs";
import { Card } from "../../../../core/models/card.model";
import { Category } from "../../../../core/models/category.model";
import {
  CategorySpendingDetails,
  CategorySpendingOverview,
  CategorySpendingPlanItem,
  CategorySpendingRequest,
  CategorySpendingStatus,
} from "../../../../core/models/category-spending.model";
import { CategoriesService } from "../../../../core/services/categories.service";
import { CardsService } from "../../../../core/services/cards.service";
import { CategorySpendingService } from "../../../../core/services/category-spending.service";

type BudgetStatus = "safe" | "attention" | "warning" | "reached" | "over";
type SortOption = "all" | "spent" | "usage" | "near-limit";
type SetupStep = "base" | "categories" | "percentages";

interface CategoryBudget {
  id: string;
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  percent: number;
  spent: number;
  limitAmount: number;
  remainingAmount: number;
  usagePercentage: number;
  status: CategorySpendingStatus;
  transactions: BudgetTransaction[];
  transactionCount: number;
  averageTransactionAmount: number;
  largestTransactionAmount: number;
}

interface BudgetTransaction {
  description: string;
  date: string;
  source: string;
  amount: number;
}

interface SetupCategoryView {
  id: string;
  name: string;
  icon: string;
  color: string;
  checked: boolean;
}

@Component({
  selector: "app-category-spending-page",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./category-spending.page.html",
  styleUrl: "./category-spending.page.scss",
})
export class CategorySpendingPage implements OnInit {
  private readonly categorySpendingService = inject(CategorySpendingService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly cardsService = inject(CardsService);

  readonly overview = signal<CategorySpendingOverview>({ plan: null, summary: null });
  readonly expenseCategories = signal<Category[]>([]);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal("");
  readonly setupErrorMessage = signal("");
  readonly isSetupOpen = signal(false);
  readonly setupStep = signal<SetupStep>("base");
  readonly selectedSort = signal<SortOption>("all");
  readonly selectedCategory = signal<CategoryBudget | null>(null);
  readonly selectedMonthDate = signal(this.getCurrentMonthDate());
  readonly baseAmountInput = signal(3000);
  readonly selectedCategoryIds = signal<string[]>([]);
  readonly percentages = signal<Record<string, number>>({});
  readonly currentOpenCardInvoicesTotal = signal(0);
  readonly essentialCardInvoiceAdjustment = signal(0);
  readonly categories = signal<CategoryBudget[]>([]);

  readonly hasPlan = computed(() => Boolean(this.overview().plan));
  readonly selectedMonth = computed(() => this.formatMonthLabel(this.selectedMonthDate()));
  readonly baseAmount = computed(() => this.overview().summary?.baseAmount ?? this.baseAmountInput());
  readonly configuredPercent = computed(() => this.overview().summary?.allocatedPercentage ?? this.getSetupAllocatedPercentage());
  readonly plannedAmount = computed(() => this.overview().summary?.plannedAmount ?? this.baseAmount() * (this.configuredPercent() / 100));
  readonly spentAmount = computed(() => this.categories().reduce((total, category) => total + category.spent, 0));
  readonly availableAmount = computed(() => this.plannedAmount() - this.spentAmount());
  readonly usagePercent = computed(() => this.plannedAmount() > 0 ? (this.spentAmount() / this.plannedAmount()) * 100 : 0);
  readonly unplannedAmount = computed(() => this.overview().summary?.unplannedSpentAmount ?? 0);

  readonly categoriesView = computed(() => {
    const categories = [...this.categories()];

    switch (this.selectedSort()) {
      case "spent":
        return categories.sort((first, second) => second.spent - first.spent);
      case "usage":
        return categories.sort((first, second) => this.getUsage(second) - this.getUsage(first));
      case "near-limit":
        return categories.sort((first, second) => this.getAvailable(first) - this.getAvailable(second));
      case "all":
        return categories;
    }
  });

  readonly attentionCategories = computed(() =>
    this.categories().filter((category) => this.getUsage(category) >= 70).slice(0, 2)
  );

  readonly setupCategories = computed<SetupCategoryView[]>(() =>
    this.expenseCategories().map((category) => ({
      id: category.id,
      name: category.name,
      icon: category.icon ?? "category",
      color: category.color ?? "#22C55E",
      checked: this.selectedCategoryIds().includes(category.id),
    }))
  );

  readonly setupPercentages = computed(() =>
    this.setupCategories()
      .filter((category) => category.checked)
      .map((category) => ({
        ...category,
        percent: this.percentages()[category.id] ?? 10,
      }))
  );

  ngOnInit(): void {
    this.loadInitialData();
  }

  openSetup(step: SetupStep = "base"): void {
    this.prepareSetupFromCurrentPlan();
    this.setupStep.set(step);
    this.setupErrorMessage.set("");
    this.isSetupOpen.set(true);
  }

  closeSetup(): void {
    if (this.isSaving()) {
      return;
    }

    this.isSetupOpen.set(false);
  }

  nextSetupStep(): void {
    const step = this.setupStep();

    if (step === "base") {
      this.setupStep.set("categories");
      return;
    }

    if (step === "categories") {
      if (this.selectedCategoryIds().length === 0) {
        this.setupErrorMessage.set("Selecione pelo menos uma categoria.");
        return;
      }

      this.setupErrorMessage.set("");
      this.setupStep.set("percentages");
      return;
    }

    this.submitPlan();
  }

  deletePlan(): void {
    const planId = this.overview().plan?.id;

    if (!planId || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    this.setupErrorMessage.set("");

    this.categorySpendingService.delete(planId).pipe(
      finalize(() => this.isSaving.set(false))
    ).subscribe({
      next: () => {
        this.overview.set({ plan: null, summary: null });
        this.categories.set([]);
        this.closeSetup();
      },
      error: () => this.setupErrorMessage.set("Nao foi possivel excluir o planejamento."),
    });
  }

  setBaseAmountFromEvent(event: Event): void {
    const target = event.target;

    if (target instanceof HTMLInputElement) {
      this.baseAmountInput.set(this.parseCurrencyInput(target.value));
    }
  }

  toggleSetupCategory(categoryId: string): void {
    const selected = this.selectedCategoryIds();

    if (selected.includes(categoryId)) {
      this.selectedCategoryIds.set(selected.filter((id) => id !== categoryId));
      return;
    }

    this.selectedCategoryIds.set([...selected, categoryId]);
    this.percentages.update((percentages) => ({
      ...percentages,
      [categoryId]: percentages[categoryId] ?? 10,
    }));
  }

  selectAllCategories(): void {
    const categoryIds = this.expenseCategories().map((category) => category.id);
    const currentPercentages = this.percentages();

    this.selectedCategoryIds.set(categoryIds);
    this.percentages.set(
      categoryIds.reduce<Record<string, number>>((result, categoryId) => {
        result[categoryId] = currentPercentages[categoryId] ?? 10;
        return result;
      }, {})
    );
  }

  setPercentageFromEvent(categoryId: string, event: Event): void {
    const target = event.target;

    if (target instanceof HTMLInputElement) {
      this.percentages.update((percentages) => ({
        ...percentages,
        [categoryId]: Number(target.value),
      }));
    }
  }

  setSortFromEvent(event: Event): void {
    const target = event.target;

    if (target instanceof HTMLSelectElement && this.isSortOption(target.value)) {
      this.selectedSort.set(target.value);
    }
  }

  openCategory(category: CategoryBudget): void {
    this.selectedCategory.set(category);

    const plan = this.overview().plan;

    if (!plan) {
      return;
    }

    this.categorySpendingService.getCategoryDetails(plan.id, category.categoryId).subscribe({
      next: (details) => this.selectedCategory.set(this.mapDetailsToCategory(details)),
      error: () => this.selectedCategory.set(category),
    });
  }

  closeCategory(): void {
    this.selectedCategory.set(null);
  }

  previousMonth(): void {
    const current = this.selectedMonthDate();
    this.selectedMonthDate.set(new Date(current.getFullYear(), current.getMonth() - 1, 1));
    this.loadOverview();
  }

  nextMonth(): void {
    const current = this.selectedMonthDate();
    this.selectedMonthDate.set(new Date(current.getFullYear(), current.getMonth() + 1, 1));
    this.loadOverview();
  }

  getLimit(category: CategoryBudget): number {
    return category.limitAmount;
  }

  getAvailable(category: CategoryBudget): number {
    return category.remainingAmount;
  }

  getUsage(category: CategoryBudget): number {
    return category.usagePercentage;
  }

  getStatus(category: CategoryBudget): BudgetStatus {
    if (category.status === "EXCEEDED") return "over";
    if (category.status === "REACHED") return "reached";
    if (category.status === "CRITICAL") return "warning";
    if (category.status === "WARNING") return "attention";
    return "safe";
  }

  getStatusLabel(category: CategoryBudget): string {
    const status = this.getStatus(category);

    if (status === "over") return "Estourada";
    if (status === "reached") return "Atingido";
    if (status === "warning") return "Quase no limite";
    if (status === "attention") return "Atencao";
    return "Dentro do limite";
  }

  formatCurrency(value: number): string {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 0,
    }).format(value);
  }

  formatCurrencyExact(value: number): string {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  }

  formatPercent(value: number): string {
    return `${Math.round(value)}%`;
  }

  getCorrespondingAmount(percent: number): string {
    return this.formatCurrencyExact(this.baseAmountInput() * (percent / 100));
  }

  getAverageTransaction(category: CategoryBudget): string {
    return this.formatCurrencyExact(category.averageTransactionAmount);
  }

  getBiggestTransaction(category: CategoryBudget): string {
    return this.formatCurrencyExact(category.largestTransactionAmount);
  }

  getSetupAvailablePercentage(): number {
    return 100 - this.getSetupAllocatedPercentage();
  }

  private loadInitialData(): void {
    this.isLoading.set(true);
    this.errorMessage.set("");

    forkJoin({
      categories: this.categoriesService.getAll(),
      overview: this.getCurrentOverviewRequest(),
      cards: this.cardsService.getAll(),
    }).pipe(
      finalize(() => this.isLoading.set(false))
    ).subscribe({
      next: ({ categories, overview, cards }) => {
        this.expenseCategories.set(categories.filter((category) => category.type === "EXPENSE"));
        this.overview.set(overview);
        this.applyCardInvoiceAdjustment(cards);
        this.refreshCategoryBudgets("loadInitialData");
        this.prepareSetupFromCurrentPlan();
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel carregar os gastos por categoria.");
        this.overview.set({ plan: null, summary: null });
        this.categories.set([]);
      },
    });
  }

  private loadOverview(): void {
    this.isLoading.set(true);
    this.errorMessage.set("");

    forkJoin({
      overview: this.getCurrentOverviewRequest(),
      cards: this.cardsService.getAll(),
    }).pipe(
      finalize(() => this.isLoading.set(false))
    ).subscribe({
      next: ({ overview, cards }) => {
        this.overview.set(overview);
        this.applyCardInvoiceAdjustment(cards);
        this.refreshCategoryBudgets("loadOverview");
        this.prepareSetupFromCurrentPlan();
      },
      error: () => this.errorMessage.set("Nao foi possivel carregar este mes."),
    });
  }

  private submitPlan(): void {
    const totalPercentage = this.getSetupAllocatedPercentage();

    if (totalPercentage > 100) {
      this.setupErrorMessage.set("A soma dos percentuais nao pode ultrapassar 100%.");
      return;
    }

    const request = this.buildRequest();
    const planId = this.overview().plan?.id;
    const saveRequest = planId
      ? this.categorySpendingService.update(planId, request)
      : this.categorySpendingService.create(request);

    this.isSaving.set(true);
    this.setupErrorMessage.set("");

    saveRequest.pipe(
      finalize(() => this.isSaving.set(false))
    ).subscribe({
      next: (overview) => {
        this.overview.set(overview);
        this.refreshCategoryBudgets("submitPlan");
        this.closeSetup();
      },
      error: () => this.setupErrorMessage.set("Nao foi possivel salvar o planejamento."),
    });
  }

  private buildRequest(): CategorySpendingRequest {
    const date = this.selectedMonthDate();
    const percentages = this.percentages();

    return {
      referenceMonth: date.getMonth() + 1,
      referenceYear: date.getFullYear(),
      baseAmount: this.baseAmountInput(),
      categories: this.selectedCategoryIds().map((categoryId) => ({
        categoryId,
        percentage: percentages[categoryId] ?? 10,
      })),
    };
  }

  private prepareSetupFromCurrentPlan(): void {
    const plan = this.overview().plan;

    if (!plan) {
      this.selectedCategoryIds.set([]);
      this.percentages.set({});
      return;
    }

    this.baseAmountInput.set(Number(plan.baseAmount));
    this.selectedCategoryIds.set(plan.items.map((item) => item.category.id));
    this.percentages.set(
      plan.items.reduce<Record<string, number>>((result, item) => {
        result[item.category.id] = item.percentage;
        return result;
      }, {})
    );
  }

  private getCurrentOverviewRequest() {
    const date = this.selectedMonthDate();
    return this.categorySpendingService.getByPeriod(date.getMonth() + 1, date.getFullYear());
  }

  private refreshCategoryBudgets(source: string): void {
    const plan = this.overview().plan;

    console.log("[CategorySpending] refreshCategoryBudgets iniciado", {
      source,
      hasPlan: Boolean(plan),
      itemCount: plan?.items.length ?? 0,
      essentialCardInvoiceAdjustment: this.essentialCardInvoiceAdjustment(),
      rawItems: plan?.items.map((item) => ({
        name: item.category.name,
        normalizedName: this.normalizeCategoryName(item.category.name),
        spentAmount: item.spentAmount,
        limitAmount: item.limitAmount,
        isEssential: this.isEssentialCategoryName(item.category.name),
      })) ?? [],
    });

    if (!plan) {
      this.categories.set([]);
      return;
    }

    const categoryBudgets = plan.items.map((item) => this.mapPlanItemToCategoryBudget(item));

    this.categories.set(categoryBudgets);

    console.log("[CategorySpending] categories aplicadas no front", {
      source,
      categories: categoryBudgets.map((category) => ({
        name: category.name,
        spent: category.spent,
        limitAmount: category.limitAmount,
        remainingAmount: category.remainingAmount,
        usagePercentage: category.usagePercentage,
        status: category.status,
      })),
    });
  }

  private mapPlanItemToCategoryBudget(item: CategorySpendingPlanItem): CategoryBudget {
    const normalizedName = this.normalizeCategoryName(item.category.name);
    const isEssential = this.isEssentialCategoryName(item.category.name);
    const itemSpentAmount = this.toNumber(item.spentAmount);
    const itemLimitAmount = this.toNumber(item.limitAmount);
    const invoiceAdjustment = isEssential ? this.essentialCardInvoiceAdjustment() : 0;
    const spent = itemSpentAmount + invoiceAdjustment;
    const remainingAmount = itemLimitAmount - spent;
    const usagePercentage = itemLimitAmount > 0 ? (spent / itemLimitAmount) * 100 : 0;

    console.log("[CategorySpending] categoria mapeada", {
      categoryName: item.category.name,
      normalizedName,
      isEssential,
      originalSpentAmount: itemSpentAmount,
      invoiceAdjustment,
      sumExpression: `${itemSpentAmount} + ${invoiceAdjustment}`,
      finalSpentAmount: spent,
      limitAmount: itemLimitAmount,
      remainingAmount,
      usagePercentage,
    });

    return {
      id: item.id,
      categoryId: item.category.id,
      name: item.category.name,
      icon: item.category.icon ?? "category",
      color: item.category.color ?? "#22C55E",
      percent: this.toNumber(item.percentage),
      spent,
      limitAmount: itemLimitAmount,
      remainingAmount,
      usagePercentage,
      status: this.resolveStatus(usagePercentage),
      transactions: [],
      transactionCount: 0,
      averageTransactionAmount: 0,
      largestTransactionAmount: 0,
    };
  }

  getSetupAllocatedPercentage(): number {
    const percentages = this.percentages();

    return this.selectedCategoryIds().reduce((total, categoryId) => total + (percentages[categoryId] ?? 0), 0);
  }

  private mapDetailsToCategory(details: CategorySpendingDetails): CategoryBudget {
    const normalizedName = this.normalizeCategoryName(details.category.name);
    const isEssential = this.isEssentialCategoryName(details.category.name);
    const detailsSpentAmount = this.toNumber(details.spentAmount);
    const detailsLimitAmount = this.toNumber(details.limitAmount);
    const invoiceAdjustment = isEssential ? this.essentialCardInvoiceAdjustment() : 0;
    const spent = detailsSpentAmount + invoiceAdjustment;
    const remainingAmount = detailsLimitAmount - spent;
    const usagePercentage = detailsLimitAmount > 0 ? (spent / detailsLimitAmount) * 100 : 0;

    console.log("[CategorySpending] detalhe categoria mapeado", {
      categoryName: details.category.name,
      normalizedName,
      isEssential,
      originalSpentAmount: detailsSpentAmount,
      invoiceAdjustment,
      sumExpression: `${detailsSpentAmount} + ${invoiceAdjustment}`,
      finalSpentAmount: spent,
      limitAmount: detailsLimitAmount,
      remainingAmount,
      usagePercentage,
    });

    return {
      id: details.id,
      categoryId: details.category.id,
      name: details.category.name,
      icon: details.category.icon ?? "category",
      color: details.category.color ?? "#22C55E",
      percent: this.toNumber(details.percentage),
      spent,
      limitAmount: detailsLimitAmount,
      remainingAmount,
      usagePercentage,
      status: this.resolveStatus(usagePercentage),
      transactions: details.transactions.map((transaction) => ({
        description: transaction.description,
        date: this.formatDate(transaction.transactionDate),
        source: transaction.card?.name ?? transaction.sourceAccount?.name ?? "Conta",
        amount: Number(transaction.amount),
      })),
      transactionCount: details.transactionCount,
      averageTransactionAmount: details.averageTransactionAmount,
      largestTransactionAmount: details.largestTransactionAmount,
    };
  }

  private formatDate(value: string): string {
    return new Intl.DateTimeFormat("pt-BR").format(this.parseDateForDisplay(value));
  }

  private parseDateForDisplay(value: string): Date {
    const dateOnly = value.slice(0, 10);

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
      const [year, month, day] = dateOnly.split("-").map(Number);
      return new Date(year, month - 1, day);
    }

    return new Date(value);
  }

  private formatMonthLabel(date: Date): string {
    return new Intl.DateTimeFormat("pt-BR", {
      month: "long",
      year: "numeric",
    }).format(date);
  }

  private getCurrentMonthDate(): Date {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  }

  private parseCurrencyInput(value: string): number {
    const cleanValue = value.replace(/[^\d,.-]/g, "");
    const normalizedValue = cleanValue.includes(",")
      ? cleanValue.replace(/\./g, "").replace(",", ".")
      : cleanValue;
    const amount = Number(normalizedValue);

    return Number.isFinite(amount) ? amount : 0;
  }

  private isSortOption(value: string): value is SortOption {
    return ["all", "spent", "usage", "near-limit"].includes(value);
  }

  private getOpenCurrentInvoicesTotal(cards: Card[]): number {
    return cards.reduce((total, card) => {
      const openInvoice = card.currentInvoice?.status === "OPEN"
        ? card.currentInvoice
        : card.invoices?.find((invoice) => invoice.status === "OPEN");

      if (!openInvoice) {
        return total;
      }

      return total + this.toNumber(openInvoice.totalAmount);
    }, 0);
  }

  private applyCardInvoiceAdjustment(cards: Card[]): void {
    const cardInvoiceTotal = this.getOpenCurrentInvoicesTotal(cards);

    this.currentOpenCardInvoicesTotal.set(cardInvoiceTotal);
    this.essentialCardInvoiceAdjustment.set(cardInvoiceTotal);

    console.log("[CategorySpending] Ajuste fatura cartao -> Gastos Essenciais", {
      cards: cards.map((card) => ({
        cardName: card.name,
        currentInvoiceStatus: card.currentInvoice?.status ?? null,
        currentInvoiceTotalAmount: card.currentInvoice?.totalAmount ?? null,
        openInvoiceFromList: card.invoices?.find((invoice) => invoice.status === "OPEN")?.totalAmount ?? null,
      })),
      currentOpenCardInvoicesTotal: cardInvoiceTotal,
      essentialCardInvoiceAdjustment: this.essentialCardInvoiceAdjustment(),
    });
  }

  private isEssentialCategoryName(name: string): boolean {
    const normalizedName = this.normalizeCategoryName(name);

    return normalizedName.includes("essencial") || normalizedName.includes("essencia");
  }

  private normalizeCategoryName(name: string): string {
    return name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  private toNumber(value: number | string): number {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : 0;
    }

    const cleanValue = value.replace(/[^\d,.-]/g, "");
    const normalizedValue = cleanValue.includes(",")
      ? cleanValue.replace(/\./g, "").replace(",", ".")
      : cleanValue;
    const amount = Number(normalizedValue);

    return Number.isFinite(amount) ? amount : 0;
  }

  private resolveStatus(usagePercentage: number): CategorySpendingStatus {
    if (usagePercentage > 100) return "EXCEEDED";
    if (Math.abs(usagePercentage - 100) < 0.000001) return "REACHED";
    if (usagePercentage >= 90) return "CRITICAL";
    if (usagePercentage >= 70) return "WARNING";
    return "NORMAL";
  }
}
