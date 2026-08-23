import { CommonModule } from "@angular/common";
import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { finalize } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import {
  Card,
  CardBrand,
  CardInvoice,
  CardInvoiceInstallment,
  CardInvoiceStatus,
  CardStatus,
  CreateCardRequest,
  UpdateCardRequest,
} from "../../../../core/models/card.model";
import { Transaction } from "../../../../core/models/transaction.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { CardsService } from "../../../../core/services/cards.service";
import { TransactionsService } from "../../../../core/services/transaction.service";

type CardModalMode = "create" | "edit";
type CardsTab = "invoice" | "history" | "installments";
type InvoiceFilter = "CURRENT" | "PREVIOUS" | "FUTURE" | "PAID" | "OPEN" | "OVERDUE";

@Component({
  selector: "app-cards-page",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./cards.page.html",
  styleUrl: "./cards.page.scss",
})
export class CardsPage implements OnInit {
  private readonly accountsService = inject(AccountsService);
  private readonly cardsService = inject(CardsService);
  private readonly transactionsService = inject(TransactionsService);
  private readonly formBuilder = inject(FormBuilder);

  readonly cards = signal<Card[]>([]);
  readonly accounts = signal<Account[]>([]);
  readonly transactions = signal<Transaction[]>([]);
  readonly selectedCard = signal<Card | null>(null);
  readonly selectedInvoices = signal<CardInvoice[]>([]);
  readonly cardToDelete = signal<Card | null>(null);
  readonly activeTab = signal<CardsTab>("invoice");
  readonly mode = signal<CardModalMode>("create");
  readonly cardTransactionsLimit = signal(6);
  readonly invoicesLimit = signal(6);
  readonly installmentsLimit = signal(5);
  readonly invoiceFilter = signal<InvoiceFilter>("CURRENT");
  readonly isLoading = signal(false);
  readonly isInvoicesLoading = signal(false);
  readonly isSubmitting = signal(false);
  readonly isDeleting = signal(false);
  readonly isPayingInvoice = signal(false);
  readonly isCardModalOpen = signal(false);
  readonly invoiceToPay = signal<CardInvoice | null>(null);
  readonly isCardModalClosing = signal(false);
  readonly errorMessage = signal("");
  readonly modalErrorMessage = signal("");
  readonly deleteErrorMessage = signal("");
  readonly paymentErrorMessage = signal("");

  readonly brands: CardBrand[] = ["VISA", "MASTERCARD", "ELO", "AMEX", "HIPERCARD", "OTHER"];
  readonly statuses: CardStatus[] = ["ACTIVE", "INACTIVE", "BLOCKED"];
  readonly invoiceFilters: Array<{ value: InvoiceFilter; label: string }> = [
    { value: "CURRENT", label: "Fatura atual" },
    { value: "PREVIOUS", label: "Faturas anteriores" },
    { value: "FUTURE", label: "Faturas futuras" },
    { value: "PAID", label: "Pagas" },
    { value: "OPEN", label: "Em aberto" },
    { value: "OVERDUE", label: "Atrasadas" },
  ];
  readonly colors = ["#1E293B", "#22C55E", "#006E2F", "#3B82F6", "#8B5CF6", "#F59E0B"];
  readonly icons = ["credit_card", "contactless", "finance_chip", "shield", "payments", "account_balance"];

  readonly cardForm = this.formBuilder.nonNullable.group({
    name: ["", [Validators.required, Validators.minLength(2)]],
    institution: [""],
    brand: ["VISA" as CardBrand, [Validators.required]],
    limit: [0, [Validators.required, Validators.min(0.01)]],
    closingDay: [1, [Validators.required, Validators.min(1), Validators.max(31)]],
    dueDay: [1, [Validators.required, Validators.min(1), Validators.max(31)]],
    color: ["#1E293B"],
    icon: ["credit_card"],
    status: ["ACTIVE" as CardStatus, [Validators.required]],
  });

  readonly paymentForm = this.formBuilder.nonNullable.group({
    accountId: ["", [Validators.required]],
  });

  readonly currentInvoice = computed(() => {
    const card = this.selectedCard();
    const invoices = this.selectedInvoices().filter((invoice) => invoice.status !== "PAID");
    const today = this.startOfLocalDay(new Date());

    const nextPayableInvoice = [...invoices]
      .filter((invoice) => this.startOfLocalDay(this.parseDateForDisplay(invoice.dueDate)) >= today)
      .sort((first, second) => this.compareInvoiceDueDate(first, second))[0];

    if (nextPayableInvoice) {
      return nextPayableInvoice;
    }

    const latestOverdueInvoice = [...invoices]
      .filter((invoice) => this.startOfLocalDay(this.parseDateForDisplay(invoice.dueDate)) < today)
      .sort((first, second) => this.compareInvoiceDueDate(second, first))[0];

    return latestOverdueInvoice ?? card?.currentInvoice ?? null;
  });

  readonly selectedCardTransactions = computed(() => {
    const card = this.selectedCard();

    if (!card) {
      return [];
    }

    return this.transactions().filter((transaction) => transaction.cardId === card.id);
  });

  readonly selectedInstallmentTransactions = computed(() =>
    this.selectedCardTransactions().filter((transaction) => Number(transaction.installmentsCount ?? 1) > 1)
  );

  readonly selectedInvoiceInstallments = computed(() =>
    this.selectedInvoices().flatMap((invoice) => invoice.installments ?? [])
  );

  ngOnInit(): void {
    this.loadAccounts();
    this.loadCards();
    this.loadTransactions();
  }

  loadAccounts(): void {
    this.accountsService.getAll().subscribe({
      next: (accounts) => {
        this.accounts.set(accounts);
      },
      error: () => {
        this.accounts.set([]);
      },
    });
  }

  loadCards(selectedCardId?: string): void {
    this.isLoading.set(true);
    this.errorMessage.set("");

    this.cardsService.getAll().pipe(
      finalize(() => {
        this.isLoading.set(false);
      })
    ).subscribe({
      next: (cards) => {
        this.cards.set(cards);
        const selected = cards.find((card) => card.id === selectedCardId) ?? cards[0] ?? null;
        this.selectCard(selected);
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel carregar seus cartoes.");
      },
    });
  }

  selectCard(card: Card | null): void {
    this.selectedCard.set(card);
    this.selectedInvoices.set(card?.invoices ?? []);
    this.activeTab.set("invoice");
    this.cardTransactionsLimit.set(6);
    this.invoicesLimit.set(6);
    this.installmentsLimit.set(5);
    this.invoiceFilter.set("CURRENT");

    if (card) {
      this.loadInvoices(card.id);
    }
  }

  loadInvoices(cardId: string): void {
    this.isInvoicesLoading.set(true);

    this.cardsService.getInvoices(cardId).pipe(
      finalize(() => {
        this.isInvoicesLoading.set(false);
      })
    ).subscribe({
      next: (invoices) => {
        this.selectedInvoices.set(invoices);
      },
      error: () => {
        this.selectedInvoices.set([]);
      },
    });
  }

  openPayInvoiceModal(invoice: CardInvoice): void {
    this.paymentErrorMessage.set("");
    this.invoiceToPay.set(invoice);
    this.paymentForm.reset({
      accountId: this.accounts()[0]?.id ?? "",
    });
  }

  closePayInvoiceModal(): void {
    if (this.isPayingInvoice()) {
      return;
    }

    this.invoiceToPay.set(null);
    this.paymentErrorMessage.set("");
    this.paymentForm.reset({ accountId: "" });
  }

  submitInvoicePayment(): void {
    const invoice = this.invoiceToPay();
    const selectedCardId = this.selectedCard()?.id;

    if (!invoice || !selectedCardId) {
      return;
    }

    if (this.paymentForm.invalid) {
      this.paymentForm.markAllAsTouched();
      this.paymentErrorMessage.set("Selecione a conta para pagar a fatura.");
      return;
    }

    if (!this.canPaySelectedInvoice()) {
      this.paymentErrorMessage.set("Saldo insuficiente para pagar esta fatura.");
      return;
    }

    this.isPayingInvoice.set(true);
    this.paymentErrorMessage.set("");

    this.cardsService.payInvoice(invoice.id, this.paymentForm.getRawValue()).pipe(
      finalize(() => {
        this.isPayingInvoice.set(false);
      })
    ).subscribe({
      next: () => {
        this.invoiceToPay.set(null);
        this.paymentForm.reset({ accountId: "" });
        this.loadCards(selectedCardId);
        this.loadInvoices(selectedCardId);
      },
      error: () => {
        this.paymentErrorMessage.set("Nao foi possivel pagar esta fatura.");
      },
    });
  }

  loadTransactions(): void {
    this.transactionsService.getAll().subscribe({
      next: (transactions) => {
        this.transactions.set(transactions.filter((transaction) => transaction.type === "EXPENSE" && !!transaction.cardId));
        this.cardTransactionsLimit.set(6);
        this.installmentsLimit.set(5);
      },
      error: () => {
        this.transactions.set([]);
      },
    });
  }

  openCreateModal(): void {
    this.mode.set("create");
    this.modalErrorMessage.set("");
    this.resetCardForm();
    this.isCardModalClosing.set(false);
    this.isCardModalOpen.set(true);
  }

  openEditModal(card: Card): void {
    this.mode.set("edit");
    this.modalErrorMessage.set("");
    this.fillCardForm(card);
    this.selectedCard.set(card);
    this.isCardModalClosing.set(false);
    this.isCardModalOpen.set(true);
  }

  closeCardModal(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.isCardModalClosing.set(true);
    window.setTimeout(() => {
      this.isCardModalOpen.set(false);
      this.isCardModalClosing.set(false);
      this.modalErrorMessage.set("");
      this.resetCardForm();
    }, 220);
  }

  submitCard(): void {
    this.modalErrorMessage.set("");

    if (this.cardForm.invalid) {
      this.cardForm.markAllAsTouched();
      this.modalErrorMessage.set("Preencha os campos obrigatorios para salvar o cartao.");
      return;
    }

    if (this.mode() === "edit") {
      this.updateCard();
      return;
    }

    this.createCard();
  }

  openDeleteConfirmation(card: Card): void {
    this.deleteErrorMessage.set("");
    this.cardToDelete.set(card);
  }

  closeDeleteConfirmation(): void {
    if (this.isDeleting()) {
      return;
    }

    this.cardToDelete.set(null);
    this.deleteErrorMessage.set("");
  }

  confirmDeleteCard(): void {
    const card = this.cardToDelete();

    if (!card) {
      return;
    }

    this.isDeleting.set(true);
    this.deleteErrorMessage.set("");

    this.cardsService.delete(card.id).pipe(
      finalize(() => {
        this.isDeleting.set(false);
      })
    ).subscribe({
      next: () => {
        this.cardToDelete.set(null);
        this.loadCards();
      },
      error: () => {
        this.deleteErrorMessage.set("Nao foi possivel excluir este cartao.");
      },
    });
  }

  setTab(tab: CardsTab): void {
    this.activeTab.set(tab);
  }

  setInvoiceFilter(filter: InvoiceFilter): void {
    this.invoiceFilter.set(filter);
    this.invoicesLimit.set(6);
  }

  selectColor(color: string): void {
    this.cardForm.controls.color.setValue(color);
  }

  isCustomCardColor(): boolean {
    return !this.colors.includes(this.cardForm.controls.color.value);
  }

  selectIcon(icon: string): void {
    this.cardForm.controls.icon.setValue(icon);
  }

  hasFieldError(field: keyof typeof this.cardForm.controls, error: string): boolean {
    const control = this.cardForm.controls[field];
    return control.hasError(error) && (control.dirty || control.touched);
  }

  getUsed(card: Card): number {
    return this.toNumber(card.usedLimit);
  }

  getLimit(card: Card): number {
    return this.toNumber(card.limit);
  }

  getAvailable(card: Card): number {
    return typeof card.availableLimit === "number"
      ? card.availableLimit
      : this.getLimit(card) - this.getUsed(card);
  }

  getUsagePercentage(card: Card): number {
    const limit = this.getLimit(card);
    return limit > 0 ? Math.round((this.getUsed(card) / limit) * 100) : 0;
  }

  getLimitedPercentage(card: Card): number {
    return Math.min(Math.max(this.getUsagePercentage(card), 0), 100);
  }

  getUsageBadge(card: Card): string {
    const percentage = this.getUsagePercentage(card);

    if (percentage > 80) {
      return "Alto uso";
    }

    if (percentage > 50) {
      return "Atencao";
    }

    return "Saudavel";
  }

  getUsageTone(card: Card): "healthy" | "warning" | "danger" {
    const percentage = this.getUsagePercentage(card);
    return percentage > 80 ? "danger" : percentage > 50 ? "warning" : "healthy";
  }

  getCardColor(card: Card): string {
    return card.color || "#1E293B";
  }

  getCardIcon(card: Card): string {
    return card.icon || "credit_card";
  }

  getBrandLabel(brand: CardBrand): string {
    return brand === "OTHER" ? "OUTRA" : brand;
  }

  getInvoiceStatusLabel(status: CardInvoiceStatus): string {
    const labels: Record<CardInvoiceStatus, string> = {
      OPEN: "Aberta",
      CLOSED: "Fechada",
      PAID: "Paga",
      OVERDUE: "Atrasada",
    };

    return labels[status];
  }

  getStatusLabel(status: CardStatus): string {
    const labels: Record<CardStatus, string> = {
      ACTIVE: "Ativo",
      INACTIVE: "Inativo",
      BLOCKED: "Bloqueado",
    };

    return labels[status];
  }

  formatCurrency(value: number | string): string {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(this.toNumber(value));
  }

  formatDate(date: string | null): string {
    if (!date) {
      return "--";
    }

    const parsedDate = this.parseDateForDisplay(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "--";
    }

    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(parsedDate);
  }

  formatInvoicePeriod(invoice: CardInvoice): string {
    return `${String(invoice.referenceMonth).padStart(2, "0")}/${invoice.referenceYear}`;
  }

  formatInvoiceOpeningDate(invoice: CardInvoice): string {
    return this.formatDate(invoice.openingDate);
  }

  getInvoiceTotal(invoice: CardInvoice): number {
    const installmentsTotal = invoice.installments?.reduce(
      (total, installment) => total + this.toNumber(installment.amount),
      0
    ) ?? 0;

    return Math.max(this.toNumber(invoice.totalAmount), installmentsTotal);
  }

  visibleCardTransactions(): Transaction[] {
    return this.selectedCardTransactions().slice(0, this.cardTransactionsLimit());
  }

  visibleInvoices(): CardInvoice[] {
    return this.filteredInvoices().slice(0, this.invoicesLimit());
  }

  visibleInstallmentTransactions(): Transaction[] {
    return this.selectedInstallmentTransactions().slice(0, this.installmentsLimit());
  }

  visibleInvoiceInstallments(): CardInvoiceInstallment[] {
    return this.selectedInvoiceInstallments().slice(0, this.installmentsLimit());
  }

  canShowMoreCardTransactions(): boolean {
    return this.selectedCardTransactions().length > this.cardTransactionsLimit();
  }

  canShowMoreInvoices(): boolean {
    return this.filteredInvoices().length > this.invoicesLimit();
  }

  canShowMoreInstallments(): boolean {
    return this.selectedInvoiceInstallments().length > this.installmentsLimit();
  }

  showMoreCardTransactions(): void {
    this.cardTransactionsLimit.update((limit) => limit + 6);
  }

  showMoreInvoices(): void {
    this.invoicesLimit.update((limit) => limit + 6);
  }

  showMoreInstallments(): void {
    this.installmentsLimit.update((limit) => limit + 5);
  }

  getInstallmentsLabel(transaction: Transaction): string {
    const installmentsCount = Number(transaction.installmentsCount ?? 1);
    return installmentsCount > 1 ? `${installmentsCount}x` : "A vista";
  }

  getInstallmentTitle(installment: CardInvoiceInstallment): string {
    return installment.transaction?.description || "Compra parcelada";
  }

  getInstallmentSubtitle(installment: CardInvoiceInstallment): string {
    return `${installment.installmentNumber}/${installment.totalInstallments} · Fatura ${this.getInvoicePeriodById(installment.invoiceId)}`;
  }

  getInvoicePeriodById(invoiceId: string): string {
    const invoice = this.selectedInvoices().find((item) => item.id === invoiceId);
    return invoice ? this.formatInvoicePeriod(invoice) : "--";
  }

  selectedPaymentAccount(): Account | null {
    const accountId = this.paymentForm.controls.accountId.value;
    return this.accounts().find((account) => account.id === accountId) ?? null;
  }

  canPaySelectedInvoice(): boolean {
    const invoice = this.invoiceToPay();
    const account = this.selectedPaymentAccount();

    if (!invoice || !account) {
      return false;
    }

    return this.toNumber(account.currentBalance) >= this.getInvoiceTotal(invoice);
  }

  filteredInvoices(): CardInvoice[] {
    const today = this.startOfLocalDay(new Date());

    return this.selectedInvoices().filter((invoice) => {
      const openingDate = this.startOfLocalDay(this.parseDateForDisplay(invoice.openingDate));
      const closingDate = this.startOfLocalDay(this.parseDateForDisplay(invoice.closingDate));

      switch (this.invoiceFilter()) {
        case "CURRENT":
          return invoice.status === "OPEN" && openingDate <= today && today <= closingDate;
        case "PREVIOUS":
          return closingDate < today;
        case "FUTURE":
          return openingDate > today;
        case "PAID":
          return invoice.status === "PAID";
        case "OPEN":
          return invoice.status === "OPEN";
        case "OVERDUE":
          return invoice.status === "OVERDUE";
      }
    });
  }

  private createCard(): void {
    this.isSubmitting.set(true);

    this.cardsService.create(this.buildCreatePayload()).pipe(
      finalize(() => {
        this.isSubmitting.set(false);
      })
    ).subscribe({
      next: (card) => {
        this.finishSubmit(card.id);
      },
      error: () => {
        this.modalErrorMessage.set("Nao foi possivel salvar este cartao.");
      },
    });
  }

  private updateCard(): void {
    const card = this.selectedCard();

    if (!card) {
      this.modalErrorMessage.set("Nao foi possivel salvar este cartao.");
      return;
    }

    this.isSubmitting.set(true);

    this.cardsService.update(card.id, this.buildUpdatePayload()).pipe(
      finalize(() => {
        this.isSubmitting.set(false);
      })
    ).subscribe({
      next: (updatedCard) => {
        this.finishSubmit(updatedCard.id);
      },
      error: () => {
        this.modalErrorMessage.set("Nao foi possivel salvar este cartao.");
      },
    });
  }

  private finishSubmit(selectedCardId: string): void {
    this.isCardModalOpen.set(false);
    this.isCardModalClosing.set(false);
    this.resetCardForm();
    this.loadCards(selectedCardId);
    this.loadTransactions();
  }

  private buildCreatePayload(): CreateCardRequest {
    const formValue = this.cardForm.getRawValue();
    const payload: CreateCardRequest = {
      name: formValue.name.trim(),
      brand: formValue.brand,
      limit: this.toNumber(formValue.limit),
      closingDay: this.toNumber(formValue.closingDay),
      dueDay: this.toNumber(formValue.dueDay),
    };

    this.assignOptionalFields(payload, formValue);
    return payload;
  }

  private buildUpdatePayload(): UpdateCardRequest {
    const formValue = this.cardForm.getRawValue();
    const payload: UpdateCardRequest = {
      ...this.buildCreatePayload(),
      status: formValue.status,
    };

    return payload;
  }

  private assignOptionalFields(
    payload: CreateCardRequest,
    formValue: ReturnType<typeof this.cardForm.getRawValue>
  ): void {
    const institution = formValue.institution.trim();
    const color = formValue.color.trim();
    const icon = formValue.icon.trim();

    if (institution) {
      payload.institution = institution;
    }

    if (color) {
      payload.color = color;
    }

    if (icon) {
      payload.icon = icon;
    }
  }

  private fillCardForm(card: Card): void {
    this.cardForm.reset({
      name: card.name,
      institution: card.institution ?? "",
      brand: card.brand,
      limit: this.toNumber(card.limit),
      closingDay: card.closingDay,
      dueDay: card.dueDay,
      color: card.color || "#1E293B",
      icon: card.icon || "credit_card",
      status: card.status,
    });
  }

  private resetCardForm(): void {
    this.mode.set("create");
    this.cardForm.reset({
      name: "",
      institution: "",
      brand: "VISA",
      limit: 0,
      closingDay: 1,
      dueDay: 1,
      color: "#1E293B",
      icon: "credit_card",
      status: "ACTIVE",
    });
  }

  private toNumber(value: number | string): number {
    const amount = Number(value);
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

  private startOfLocalDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  private compareInvoiceDueDate(first: CardInvoice, second: CardInvoice): number {
    return this.startOfLocalDay(this.parseDateForDisplay(first.dueDate)).getTime()
      - this.startOfLocalDay(this.parseDateForDisplay(second.dueDate)).getTime();
  }
}
