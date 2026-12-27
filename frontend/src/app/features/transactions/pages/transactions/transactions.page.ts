import { CommonModule } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { Component, DestroyRef, OnInit, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from "@angular/forms";
import { finalize } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { Card } from "../../../../core/models/card.model";
import {
  Category,
  CategoryType,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from "../../../../core/models/category.model";
import {
  CreateTransactionRequest,
  Transaction,
  TransactionStatus,
  TransactionType,
  UpdateTransactionRequest,
} from "../../../../core/models/transaction.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { CategoriesService } from "../../../../core/services/categories.service";
import { CardsService } from "../../../../core/services/cards.service";
import { TransactionsService } from "../../../../core/services/transaction.service";

interface TransactionSummaryCard {
  icon: string;
  label: string;
  value: string;
  helper: string;
  tone: "income" | "expense" | "transfer";
}

interface FlowBar {
  label: string;
  height: number;
  tone: "income" | "expense" | "neutral";
}

interface CategoryIconOption {
  value: string;
  label: string;
}

interface CategoryColorOption {
  value: string;
  label: string;
}

type TransactionModalMode = "create" | "edit";
type ExpensePaymentMethod = "ACCOUNT" | "CARD";

@Component({
  selector: "app-transactions-page",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./transactions.page.html",
  styleUrl: "./transactions.page.scss",
})
export class TransactionsPage implements OnInit {
  private readonly transactionsService = inject(TransactionsService);
  private readonly accountsService = inject(AccountsService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly cardsService = inject(CardsService);
  private readonly formBuilder = inject(FormBuilder);

  readonly transactions = signal<Transaction[]>([]);
  readonly accounts = signal<Account[]>([]);
  readonly cards = signal<Card[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly isLoading = signal(false);
  readonly isAccountsLoading = signal(false);
  readonly isCardsLoading = signal(false);
  readonly isCategoriesLoading = signal(false);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly isCreateModalOpen = signal(false);
  readonly isCreateModalClosing = signal(false);
  readonly isCategoryModalOpen = signal(false);
  readonly isCategoryModalClosing = signal(false);
  readonly mode = signal<TransactionModalMode>("create");
  readonly selectedTransaction = signal<Transaction | null>(null);
  readonly transactionToDelete = signal<Transaction | null>(null);
  readonly isSubmitting = signal(false);
  readonly isDeleting = signal(false);
  readonly isCreatingCategory = signal(false);
  readonly errorMessage = signal("");
  readonly accountsErrorMessage = signal("");
  readonly cardsErrorMessage = signal("");
  readonly categoriesErrorMessage = signal("");
  readonly createErrorMessage = signal("");
  readonly transactionErrorMessage = signal("");
  readonly categoryCreateErrorMessage = signal("");
  readonly categoryMode = signal<"create" | "edit">("create");
  readonly selectedCategory = signal<Category | null>(null);
  readonly visibleTransactionsLimit = signal(12);

  readonly transactionTypes: { value: TransactionType; label: string; icon: string }[] = [
    { value: "INCOME", label: "Receita", icon: "arrow_downward" },
    { value: "EXPENSE", label: "Despesa", icon: "arrow_upward" },
    { value: "TRANSFER", label: "Transferencia", icon: "swap_horiz" },
  ];

  readonly installmentOptions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24, 36, 48];

  readonly categoryIconOptions: CategoryIconOption[] = [
    { value: "category", label: "Geral" },
    { value: "shopping_cart", label: "Compras" },
    { value: "restaurant", label: "Restaurante" },
    { value: "directions_car", label: "Transporte" },
    { value: "home", label: "Casa" },
    { value: "medical_services", label: "Saude" },
    { value: "fitness_center", label: "Fitness" },
    { value: "school", label: "Estudos" },
    { value: "payments", label: "Pagamentos" },
    { value: "redeem", label: "Presentes" },
    { value: "flight", label: "Viagem" },
    { value: "savings", label: "Reserva" },
  ];

  readonly categoryColorOptions: CategoryColorOption[] = [
    { value: "#22C55E", label: "Verde" },
    { value: "#3B82F6", label: "Azul" },
    { value: "#F59E0B", label: "Amarelo" },
    { value: "#EF4444", label: "Vermelho" },
    { value: "#8B5CF6", label: "Roxo" },
    { value: "#EC4899", label: "Rosa" },
  ];

  readonly transactionForm = this.formBuilder.nonNullable.group(
    {
      description: ["", [Validators.required, Validators.minLength(2)]],
      amount: [0, [Validators.required, Validators.min(0.01)]],
      type: ["EXPENSE" as TransactionType, [Validators.required]],
      paymentMethod: ["ACCOUNT" as ExpensePaymentMethod],
      sourceAccountId: [""],
      destinationAccountId: [""],
      cardId: [""],
      installmentsCount: [1, [Validators.required, Validators.min(1), Validators.max(48)]],
      categoryId: [""],
      notes: [""],
      transactionDate: [this.getTodayDate(), [Validators.required]],
    },
    {
      validators: this.validateTransactionRules,
    }
  );

  readonly categoryForm = this.formBuilder.nonNullable.group({
    name: ["", [Validators.required, Validators.minLength(2)]],
    type: ["INCOME" as CategoryType, [Validators.required]],
    color: ["#22C55E"],
    icon: ["category"],
  });

  readonly totalIncome = computed(() => this.sumByType("INCOME"));

  readonly totalExpense = computed(() => this.sumByType("EXPENSE"));

  readonly netBalance = computed(() => this.totalIncome() - this.totalExpense());

  readonly summaryCards = computed<TransactionSummaryCard[]>(() => [
    {
      icon: "trending_up",
      label: "Receitas",
      value: this.formatCurrency(this.totalIncome()),
      helper: "Total de entradas",
      tone: "income",
    },
    {
      icon: "trending_down",
      label: "Despesas",
      value: this.formatCurrency(this.totalExpense()),
      helper: "Total de saidas",
      tone: "expense",
    },
    {
      icon: "account_balance_wallet",
      label: "Saldo Liquido",
      value: this.formatCurrency(this.netBalance()),
      helper: `${this.transactions().length} transacao(oes)`,
      tone: "transfer",
    },
  ]);

  readonly flowBars = computed<FlowBar[]>(() => {
    const recentTransactions = this.transactions().slice(0, 8).reverse();
    const maxAmount = Math.max(
      ...recentTransactions.map((transaction) => this.toNumber(transaction.amount)),
      1
    );

    return recentTransactions.map((transaction) => ({
      label: this.formatShortDate(transaction.transactionDate),
      height: Math.max(18, Math.round((this.toNumber(transaction.amount) / maxAmount) * 100)),
      tone:
        transaction.type === "INCOME"
          ? "income"
          : transaction.type === "EXPENSE"
            ? "expense"
            : "neutral",
    }));
  });

  ngOnInit(): void {
    this.loadTransactions();
    this.loadAccounts();
    this.loadCards();
    this.loadCategories();

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (!params.has("nova")) return;

      this.openCreateModal();
      this.router.navigate([], { relativeTo: this.route, queryParams: { nova: null }, queryParamsHandling: "merge", replaceUrl: true });
    });
  }

  loadTransactions(): void {
    this.isLoading.set(true);
    this.errorMessage.set("");

    this.transactionsService.getAll().pipe(
      finalize(() => {
        this.isLoading.set(false);
      })
    ).subscribe({
      next: (transactions) => {
        this.transactions.set(transactions);
        this.visibleTransactionsLimit.set(12);
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel carregar suas transacoes.");
      },
    });
  }

  createTransaction(): void {
    this.openCreateModal();
  }

  openCreateModal(): void {
    this.mode.set("create");
    this.selectedTransaction.set(null);
    this.createErrorMessage.set("");
    this.transactionErrorMessage.set("");
    this.resetTransactionForm();
    this.isCreateModalClosing.set(false);
    this.isCreateModalOpen.set(true);

    if (this.accounts().length === 0 && !this.isAccountsLoading()) {
      this.loadAccounts();
    }

    if (this.cards().length === 0 && !this.isCardsLoading()) {
      this.loadCards();
    }

    if (this.categories().length === 0 && !this.isCategoriesLoading()) {
      this.loadCategories();
    }
  }

  openEditModal(transaction: Transaction): void {
    this.mode.set("edit");
    this.selectedTransaction.set(transaction);
    this.createErrorMessage.set("");
    this.transactionErrorMessage.set("");
    this.fillTransactionForm(transaction);
    this.isCreateModalClosing.set(false);
    this.isCreateModalOpen.set(true);

    if (this.accounts().length === 0 && !this.isAccountsLoading()) {
      this.loadAccounts();
    }

    if (this.cards().length === 0 && !this.isCardsLoading()) {
      this.loadCards();
    }

    if (this.categories().length === 0 && !this.isCategoriesLoading()) {
      this.loadCategories();
    }
  }

  openCategoryModal(): void {
    this.categoryMode.set("create");
    this.selectedCategory.set(null);
    this.resetCategoryForm();
    this.categoryCreateErrorMessage.set("");
    this.isCategoryModalClosing.set(false);
    this.isCategoryModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.closeTransactionModal();
  }

  closeTransactionModal(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.isCreateModalClosing.set(true);
    window.setTimeout(() => {
      this.isCreateModalOpen.set(false);
      this.isCreateModalClosing.set(false);
      this.createErrorMessage.set("");
      this.transactionErrorMessage.set("");
      this.mode.set("create");
      this.selectedTransaction.set(null);
      this.resetTransactionForm();
    }, 220);
  }

  closeCategoryModal(): void {
    if (this.isCreatingCategory()) {
      return;
    }

    this.isCategoryModalClosing.set(true);
    window.setTimeout(() => {
      this.isCategoryModalOpen.set(false);
      this.isCategoryModalClosing.set(false);
      this.categoryCreateErrorMessage.set("");
      this.categoryMode.set("create");
      this.selectedCategory.set(null);
      this.resetCategoryForm();
    }, 220);
  }

  submitTransaction(): void {
    this.createErrorMessage.set("");
    this.transactionErrorMessage.set("");

    if (this.transactionForm.invalid) {
      this.transactionForm.markAllAsTouched();
      this.createErrorMessage.set("Preencha os campos obrigatorios para criar a transacao.");
      return;
    }

    const payload = this.buildTransactionPayload();

    if (this.mode() === "edit") {
      this.updateTransaction(payload);
      return;
    }

    this.createNewTransaction(payload);
  }

  openDeleteConfirmation(transaction: Transaction): void {
    this.transactionErrorMessage.set("");
    this.transactionToDelete.set(transaction);
  }

  closeDeleteConfirmation(): void {
    if (this.isDeleting()) {
      return;
    }

    this.transactionToDelete.set(null);
    this.transactionErrorMessage.set("");
  }

  confirmDeleteTransaction(): void {
    const transaction = this.transactionToDelete();

    if (!transaction) {
      return;
    }

    this.isDeleting.set(true);
    this.transactionErrorMessage.set("");

    this.transactionsService.delete(transaction.id).pipe(
      finalize(() => {
        this.isDeleting.set(false);
      })
    ).subscribe({
      next: () => {
        this.transactionToDelete.set(null);
        this.loadTransactions();
      },
      error: () => {
        this.transactionErrorMessage.set("Nao foi possivel concluir a operacao.");
      },
    });
  }

  submitCategory(): void {
    this.categoryCreateErrorMessage.set("");

    if (this.categoryForm.invalid) {
      this.categoryForm.markAllAsTouched();
      this.categoryCreateErrorMessage.set("Preencha os campos obrigatorios para criar a categoria.");
      return;
    }

    const formValue = this.categoryForm.getRawValue();
    const payload: CreateCategoryRequest | UpdateCategoryRequest = {
      name: formValue.name.trim(),
      type: this.normalizeCategoryType(formValue.type),
    };
    const color = formValue.color.trim();
    const icon = formValue.icon.trim();

    if (color) {
      payload.color = color;
    }

    if (icon) {
      payload.icon = icon;
    }

    this.isCreatingCategory.set(true);

    const request = this.categoryMode() === "edit" && this.selectedCategory()
      ? this.categoriesService.update(this.selectedCategory()!.id, payload)
      : this.categoriesService.create(payload);

    request.pipe(
      finalize(() => {
        this.isCreatingCategory.set(false);
      })
    ).subscribe({
      next: () => {
        this.isCategoryModalOpen.set(false);
        this.isCategoryModalClosing.set(false);
        this.categoryMode.set("create");
        this.selectedCategory.set(null);
        this.resetCategoryForm();
        this.loadCategories();
      },
      error: (error: HttpErrorResponse) => {
        this.categoryCreateErrorMessage.set(this.getApiErrorMessage(error, "Nao foi possivel criar a categoria."));
      },
    });
  }

  selectTransactionType(type: TransactionType): void {
    this.transactionForm.controls.type.setValue(type);
    this.transactionForm.controls.categoryId.setValue("");

    if (type === "INCOME") {
      this.transactionForm.controls.sourceAccountId.setValue("");
      this.transactionForm.controls.cardId.setValue("");
      this.transactionForm.controls.installmentsCount.setValue(1);
    }

    if (type === "EXPENSE") {
      this.transactionForm.controls.destinationAccountId.setValue("");
    }

    if (type === "TRANSFER") {
      this.transactionForm.controls.cardId.setValue("");
      this.transactionForm.controls.installmentsCount.setValue(1);
    }

    this.transactionForm.updateValueAndValidity();
    this.createErrorMessage.set("");
  }

  visibleTransactions(): Transaction[] {
    return this.transactions().slice(0, this.visibleTransactionsLimit());
  }

  canShowMoreTransactions(): boolean {
    return this.transactions().length > this.visibleTransactions().length;
  }

  showMoreTransactions(): void {
    this.visibleTransactionsLimit.update((limit) => limit + 12);
  }

  selectExpensePaymentMethod(method: ExpensePaymentMethod): void {
    this.transactionForm.controls.paymentMethod.setValue(method);

    if (method === "ACCOUNT") {
      this.transactionForm.controls.cardId.setValue("");
      this.transactionForm.controls.installmentsCount.setValue(1);
    }

    if (method === "CARD") {
      this.transactionForm.controls.sourceAccountId.setValue("");
    }

    this.transactionForm.updateValueAndValidity();
    this.createErrorMessage.set("");
  }

  selectCategoryType(type: CategoryType): void {
    this.categoryForm.controls.type.setValue(this.normalizeCategoryType(type));
    this.categoryForm.controls.type.markAsDirty();
    this.categoryForm.controls.type.updateValueAndValidity();
    this.categoryCreateErrorMessage.set("");
  }

  selectCategoryIcon(icon: string): void {
    this.categoryForm.controls.icon.setValue(icon);
    this.categoryCreateErrorMessage.set("");
  }

  selectCategoryColor(color: string): void {
    this.categoryForm.controls.color.setValue(color);
    this.categoryCreateErrorMessage.set("");
  }

  editCategory(category: Category): void {
    this.categoryMode.set("edit");
    this.selectedCategory.set(category);
    this.categoryCreateErrorMessage.set("");
    this.categoryForm.reset({
      name: category.name,
      type: this.normalizeCategoryType(category.type),
      color: category.color || "#22C55E",
      icon: this.getCategoryIcon(category),
    });
  }

  categorySubmitLabel(): string {
    if (this.isCreatingCategory()) {
      return this.categoryMode() === "edit" ? "Salvando..." : "Criando...";
    }

    return this.categoryMode() === "edit" ? "Salvar categoria" : "Criar categoria";
  }

  isCustomCategoryColor(): boolean {
    return !this.categoryColorOptions.some((option) => option.value === this.categoryForm.controls.color.value);
  }

  shouldShowSourceAccount(): boolean {
    const type = this.transactionForm.controls.type.value;
    const paymentMethod = this.transactionForm.controls.paymentMethod.value;
    return type === "TRANSFER" || (type === "EXPENSE" && paymentMethod === "ACCOUNT");
  }

  shouldShowDestinationAccount(): boolean {
    const type = this.transactionForm.controls.type.value;
    return type === "INCOME" || type === "TRANSFER";
  }

  shouldShowExpensePaymentMethod(): boolean {
    return this.transactionForm.controls.type.value === "EXPENSE";
  }

  shouldShowCardPayment(): boolean {
    return this.transactionForm.controls.type.value === "EXPENSE"
      && this.transactionForm.controls.paymentMethod.value === "CARD";
  }

  shouldRequireAccountSelection(): boolean {
    return this.shouldShowSourceAccount() || this.shouldShowDestinationAccount();
  }

  isTransactionSubmitDisabled(): boolean {
    return this.isSubmitting()
      || (this.shouldRequireAccountSelection() && this.isAccountsLoading())
      || (this.shouldShowCardPayment() && this.isCardsLoading());
  }

  hasFieldError(field: keyof typeof this.transactionForm.controls, error: string): boolean {
    const control = this.transactionForm.controls[field];
    return control.hasError(error) && (control.dirty || control.touched);
  }

  hasCategoryFieldError(field: keyof typeof this.categoryForm.controls, error: string): boolean {
    const control = this.categoryForm.controls[field];
    return control.hasError(error) && (control.dirty || control.touched);
  }

  hasFormError(error: string): boolean {
    return this.transactionForm.hasError(error) && (this.transactionForm.dirty || this.transactionForm.touched);
  }

  getAccountLabel(account: Account): string {
    return account.institution ? `${account.name} - ${account.institution}` : account.name;
  }

  getCardLabel(card: Card): string {
    const institution = card.institution ? `${card.institution} - ` : "";
    return `${card.name} - ${institution}${this.getCardBrandLabel(card.brand)}`;
  }

  getCardBrandLabel(brand: Card["brand"]): string {
    const labels: Record<Card["brand"], string> = {
      VISA: "Visa",
      MASTERCARD: "Mastercard",
      ELO: "Elo",
      AMEX: "Amex",
      HIPERCARD: "Hipercard",
      OTHER: "Outro",
    };

    return labels[brand];
  }

  getInstallmentPreview(): string {
    const amount = this.toNumber(this.transactionForm.controls.amount.value);
    const installmentsCount = this.transactionForm.controls.installmentsCount.value;

    if (!this.shouldShowCardPayment() || installmentsCount <= 1 || amount <= 0) {
      return "";
    }

    return `${this.formatCurrency(amount)} em ${installmentsCount}x de ${this.formatCurrency(amount / installmentsCount)}`;
  }

  isInstallmentTransaction(transaction: Transaction): boolean {
    return Number(transaction.installmentsCount ?? 1) > 1;
  }

  getCompatibleCategories(): Category[] {
    const type = this.transactionForm.controls.type.value;
    return this.categories().filter((category) => this.normalizeCategoryType(category.type) === type);
  }

  getRecentCategories(): Category[] {
    return this.categories().slice(0, 6);
  }

  getCategoryIcon(category: Category): string {
    const icon = category.icon || "";
    const isKnownIcon = this.categoryIconOptions.some((option) => option.value === icon);
    return isKnownIcon ? icon : this.getTypeIcon(category.type);
  }

  getCategoryColor(category: Category): string {
    return category.color || this.getTypeColor(category.type);
  }

  getCategoryPreviewName(): string {
    const name = this.categoryForm.controls.name.value.trim();
    return name || "Minha Categoria";
  }

  getTypeLabel(type: TransactionType): string {
    const labels: Record<TransactionType, string> = {
      INCOME: "Receita",
      EXPENSE: "Despesa",
      TRANSFER: "Transferencia",
    };

    return labels[this.normalizeCategoryType(type)];
  }

  getStatusLabel(status: TransactionStatus): string {
    const labels: Record<TransactionStatus, string> = {
      PENDING: "Pendente",
      PAID: "Pago",
      CANCELED: "Cancelado",
    };

    return labels[status];
  }

  getTypeIcon(type: TransactionType): string {
    const icons: Record<TransactionType, string> = {
      INCOME: "arrow_downward",
      EXPENSE: "arrow_upward",
      TRANSFER: "swap_horiz",
    };

    return icons[type];
  }

  getTypeColor(type: TransactionType): string {
    const colors: Record<TransactionType, string> = {
      INCOME: "#006E2F",
      EXPENSE: "#BA1A1A",
      TRANSFER: "#475569",
    };

    return colors[type];
  }

  formatAmount(transaction: Transaction): string {
    const amount = this.toNumber(transaction.amount);
    const sign = transaction.type === "INCOME" ? "+" : transaction.type === "EXPENSE" ? "-" : "";

    return `${sign}${this.formatCurrency(Math.abs(amount))}`;
  }

  formatCurrency(value: number | string): string {
    const amount = this.toNumber(value);

    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(amount);
  }

  formatDate(date: string): string {
    const parsedDate = this.parseDateForDisplay(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "--/--/----";
    }

    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(parsedDate);
  }

  formatTime(date: string): string {
    const parsedDate = this.parseDateForDisplay(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "--:--";
    }

    return new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(parsedDate);
  }

  private loadAccounts(): void {
    this.isAccountsLoading.set(true);
    this.accountsErrorMessage.set("");

    this.accountsService.getAll().pipe(
      finalize(() => {
        this.isAccountsLoading.set(false);
      })
    ).subscribe({
      next: (accounts) => {
        this.accounts.set(accounts.filter((account) => account.isActive));
      },
      error: () => {
        this.accountsErrorMessage.set("Nao foi possivel carregar suas contas.");
      },
    });
  }

  private loadCards(): void {
    this.isCardsLoading.set(true);
    this.cardsErrorMessage.set("");

    this.cardsService.getAll().pipe(
      finalize(() => {
        this.isCardsLoading.set(false);
      })
    ).subscribe({
      next: (cards) => {
        this.cards.set(cards.filter((card) => card.status === "ACTIVE"));
      },
      error: () => {
        this.cardsErrorMessage.set("Nao foi possivel carregar seus cartoes.");
      },
    });
  }

  private loadCategories(): void {
    this.isCategoriesLoading.set(true);
    this.categoriesErrorMessage.set("");

    this.categoriesService.getAll().pipe(
      finalize(() => {
        this.isCategoriesLoading.set(false);
      })
    ).subscribe({
      next: (categories) => {
        this.categories.set(categories);
      },
      error: () => {
        this.categoriesErrorMessage.set("Nao foi possivel carregar suas categorias.");
      },
    });
  }

  private buildTransactionPayload(): CreateTransactionRequest | UpdateTransactionRequest {
    const formValue = this.transactionForm.getRawValue();
    const payload: CreateTransactionRequest | UpdateTransactionRequest = {
      type: formValue.type,
      amount: this.toNumber(formValue.amount),
      description: formValue.description.trim(),
      transactionDate: formValue.transactionDate,
    };
    const notes = formValue.notes.trim();
    const categoryId = formValue.categoryId.trim();

    if (notes) {
      payload.notes = notes;
    }

    if (categoryId) {
      payload.categoryId = categoryId;
    }

    if (formValue.type === "EXPENSE" && formValue.paymentMethod === "ACCOUNT") {
      payload.sourceAccountId = formValue.sourceAccountId;
    }

    if (formValue.type === "EXPENSE" && formValue.paymentMethod === "CARD") {
      payload.cardId = formValue.cardId;

      if (formValue.installmentsCount > 1) {
        payload.installmentsCount = formValue.installmentsCount;
      }
    }

    if (formValue.type === "TRANSFER") {
      payload.sourceAccountId = formValue.sourceAccountId;
    }

    if (formValue.type === "INCOME" || formValue.type === "TRANSFER") {
      payload.destinationAccountId = formValue.destinationAccountId;
    }

    return payload;
  }

  private createNewTransaction(payload: CreateTransactionRequest): void {
    this.isSubmitting.set(true);

    this.transactionsService.create(payload).pipe(
      finalize(() => {
        this.isSubmitting.set(false);
      })
    ).subscribe({
      next: () => {
        this.finishTransactionSubmit();
      },
      error: (error: HttpErrorResponse) => {
        this.createErrorMessage.set(this.getApiErrorMessage(error, "Nao foi possivel concluir a operacao."));
      },
    });
  }

  private updateTransaction(payload: UpdateTransactionRequest): void {
    const transaction = this.selectedTransaction();

    if (!transaction) {
      this.createErrorMessage.set("Nao foi possivel concluir a operacao.");
      return;
    }

    this.isSubmitting.set(true);

    this.transactionsService.update(transaction.id, payload).pipe(
      finalize(() => {
        this.isSubmitting.set(false);
      })
    ).subscribe({
      next: () => {
        this.finishTransactionSubmit();
      },
      error: (error: HttpErrorResponse) => {
        this.createErrorMessage.set(this.getApiErrorMessage(error, "Nao foi possivel concluir a operacao."));
      },
    });
  }

  private finishTransactionSubmit(): void {
    this.isCreateModalOpen.set(false);
    this.isCreateModalClosing.set(false);
    this.mode.set("create");
    this.selectedTransaction.set(null);
    this.resetTransactionForm();
    this.loadTransactions();
  }

  private fillTransactionForm(transaction: Transaction): void {
    const paymentMethod: ExpensePaymentMethod = transaction.cardId ? "CARD" : "ACCOUNT";

    this.transactionForm.reset({
      description: transaction.description,
      amount: this.toNumber(transaction.amount),
      type: transaction.type,
      paymentMethod,
      sourceAccountId: transaction.sourceAccountId ?? "",
      destinationAccountId: transaction.destinationAccountId ?? "",
      cardId: transaction.cardId ?? "",
      installmentsCount: Number(transaction.installmentsCount ?? 1),
      categoryId: transaction.categoryId ?? "",
      notes: transaction.notes ?? "",
      transactionDate: this.formatDateInput(transaction.transactionDate),
    });
    this.transactionForm.updateValueAndValidity();
  }

  private resetTransactionForm(): void {
    this.transactionForm.reset({
      description: "",
      amount: 0,
      type: "EXPENSE",
      paymentMethod: "ACCOUNT",
      sourceAccountId: "",
      destinationAccountId: "",
      cardId: "",
      installmentsCount: 1,
      categoryId: "",
      notes: "",
      transactionDate: this.getTodayDate(),
    });
  }

  private resetCategoryForm(): void {
    this.categoryForm.reset({
      name: "",
      type: "INCOME",
      color: "#22C55E",
      icon: "category",
    });
  }

  private normalizeCategoryType(type: string): CategoryType {
    const normalizedType = type.toUpperCase();

    if (normalizedType === "INCOME" || normalizedType === "EXPENSE" || normalizedType === "TRANSFER") {
      return normalizedType;
    }

    return "EXPENSE";
  }

  private getApiErrorMessage(error: HttpErrorResponse, fallback: string): string {
    const response = error.error as { message?: string | string[] } | null;

    if (typeof response?.message === "string") {
      return response.message;
    }

    if (Array.isArray(response?.message) && response.message.length > 0) {
      return response.message.join(" ");
    }

    return fallback;
  }

  private validateTransactionRules(control: AbstractControl): ValidationErrors | null {
    const sourceAccountId = control.get("sourceAccountId")?.value as string;
    const destinationAccountId = control.get("destinationAccountId")?.value as string;
    const cardId = control.get("cardId")?.value as string;
    const paymentMethod = control.get("paymentMethod")?.value as ExpensePaymentMethod;
    const installmentsCount = Number(control.get("installmentsCount")?.value ?? 1);
    const type = control.get("type")?.value as TransactionType;
    const errors: ValidationErrors = {};

    if (((type === "EXPENSE" && paymentMethod === "ACCOUNT") || type === "TRANSFER") && !sourceAccountId) {
      errors["sourceAccountRequired"] = true;
    }

    if (type === "EXPENSE" && paymentMethod === "CARD" && !cardId) {
      errors["cardRequired"] = true;
    }

    if ((type === "INCOME" || type === "TRANSFER") && !destinationAccountId) {
      errors["destinationAccountRequired"] = true;
    }

    if (type === "TRANSFER" && sourceAccountId && destinationAccountId && sourceAccountId === destinationAccountId) {
      errors["sameAccountTransfer"] = true;
    }

    if (installmentsCount < 1 || installmentsCount > 48) {
      errors["installmentsRange"] = true;
    }

    if (installmentsCount > 1 && (type !== "EXPENSE" || paymentMethod !== "CARD")) {
      errors["invalidInstallments"] = true;
    }

    return Object.keys(errors).length > 0 ? errors : null;
  }

  private formatShortDate(date: string): string {
    const parsedDate = this.parseDateForDisplay(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "--";
    }

    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
    }).format(parsedDate);
  }

  private sumByType(type: TransactionType): number {
    return this.transactions()
      .filter((transaction) => transaction.type === type)
      .reduce((total, transaction) => total + this.toNumber(transaction.amount), 0);
  }

  private getTodayDate(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private formatDateInput(date: string): string {
    if (!date) {
      return this.getTodayDate();
    }

    const dateOnly = date.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(dateOnly) ? dateOnly : this.getTodayDate();
  }

  private parseDateForDisplay(date: string): Date {
    const dateOnly = date.slice(0, 10);

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
      const [year, month, day] = dateOnly.split("-").map(Number);
      return new Date(year, month - 1, day);
    }

    return new Date(date);
  }

  private toNumber(value: number | string): number {
    const amount = Number(value);
    return Number.isFinite(amount) ? amount : 0;
  }
}
