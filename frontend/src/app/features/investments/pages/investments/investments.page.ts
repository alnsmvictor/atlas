import { CommonModule } from "@angular/common";
import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { finalize, forkJoin } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import {
  AddContributionRequest,
  CreateInvestmentRequest,
  Investment,
  InvestmentContribution,
  InvestmentContributionType,
  InvestmentDistributionItem,
  InvestmentIndexType,
  InvestmentStatus,
  InvestmentSummary,
  InvestmentType,
  UpdateInvestmentRequest,
} from "../../../../core/models/investment.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { InvestmentsService } from "../../../../core/services/investments.service";

type InvestmentPeriod = "1M" | "3M" | "6M" | "1A" | "ALL";
type InvestmentCategory = InvestmentType | "ALL";
type InvestmentSort = "VALUE_DESC" | "RETURN_DESC" | "RETURN_ASC" | "NAME_ASC";
type InvestmentModalMode = "create" | "edit";
type InvestmentActionMode = "CONTRIBUTION" | "WITHDRAWAL" | "VALUE";

interface AllocationViewModel {
  type: InvestmentType;
  label: string;
  amount: number;
  percentage: number;
  color: string;
}

@Component({
  selector: "app-investments-page",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./investments.page.html",
  styleUrl: "./investments.page.scss",
})
export class InvestmentsPage implements OnInit {
  private readonly accountsService = inject(AccountsService);
  private readonly investmentsService = inject(InvestmentsService);
  private readonly formBuilder = inject(FormBuilder);

  readonly investments = signal<Investment[]>([]);
  readonly accounts = signal<Account[]>([]);
  readonly summary = signal<InvestmentSummary>({
    totalInvested: 0,
    currentPortfolioValue: 0,
    totalYield: 0,
    profitability: 0,
    activeInvestments: 0,
  });
  readonly distribution = signal<InvestmentDistributionItem[]>([]);
  readonly selectedInvestment = signal<Investment | null>(null);
  readonly selectedContributions = signal<InvestmentContribution[]>([]);
  readonly investmentToDelete = signal<Investment | null>(null);
  readonly selectedPeriod = signal<InvestmentPeriod>("6M");
  readonly selectedCategory = signal<InvestmentCategory>("ALL");
  readonly selectedSort = signal<InvestmentSort>("VALUE_DESC");
  readonly mode = signal<InvestmentModalMode>("create");
  readonly actionMode = signal<InvestmentActionMode | null>(null);
  readonly listLimit = signal(6);
  readonly historyLimit = signal(5);
  readonly isLoading = signal(false);
  readonly isSubmitting = signal(false);
  readonly isDeleting = signal(false);
  readonly isActionSubmitting = signal(false);
  readonly isInvestmentModalOpen = signal(false);
  readonly errorMessage = signal("");
  readonly modalErrorMessage = signal("");
  readonly actionErrorMessage = signal("");
  readonly deleteErrorMessage = signal("");

  readonly periods: Array<{ value: InvestmentPeriod; label: string }> = [
    { value: "1M", label: "1M" },
    { value: "3M", label: "3M" },
    { value: "6M", label: "6M" },
    { value: "1A", label: "1A" },
    { value: "ALL", label: "Tudo" },
  ];

  readonly categories: Array<{ value: InvestmentCategory; label: string }> = [
    { value: "ALL", label: "Todos" },
    { value: "FIXED_INCOME", label: "Renda fixa" },
    { value: "STOCK", label: "Acoes" },
    { value: "FII", label: "FIIs" },
    { value: "FUND", label: "Fundos" },
    { value: "CRYPTO", label: "Cripto" },
    { value: "TREASURY", label: "Tesouro" },
    { value: "OTHER", label: "Outros" },
  ];

  readonly sortOptions: Array<{ value: InvestmentSort; label: string }> = [
    { value: "VALUE_DESC", label: "Maior valor" },
    { value: "RETURN_DESC", label: "Maior rentabilidade" },
    { value: "RETURN_ASC", label: "Menor rentabilidade" },
    { value: "NAME_ASC", label: "Nome" },
  ];

  readonly typeOptions: Array<{ value: InvestmentType; label: string }> = [
    { value: "FIXED_INCOME", label: "Renda fixa" },
    { value: "STOCK", label: "Acao" },
    { value: "FII", label: "FII" },
    { value: "FUND", label: "Fundo" },
    { value: "CRYPTO", label: "Cripto" },
    { value: "TREASURY", label: "Tesouro" },
    { value: "OTHER", label: "Outros" },
  ];

  readonly indexerOptions: Array<{ value: InvestmentIndexType; label: string }> = [
    { value: "NONE", label: "Nenhum" },
    { value: "CDI", label: "CDI" },
    { value: "SELIC", label: "SELIC" },
    { value: "IPCA", label: "IPCA" },
    { value: "PREFIXED", label: "Prefixado" },
  ];

  readonly statusOptions: Array<{ value: InvestmentStatus; label: string }> = [
    { value: "ACTIVE", label: "Ativo" },
    { value: "REDEEMED", label: "Resgatado" },
    { value: "CLOSED", label: "Encerrado" },
  ];

  readonly colorOptions = ["#22C55E", "#006E2F", "#3B82F6", "#8B5CF6", "#F59E0B", "#0F172A"];
  readonly iconOptions = ["monitoring", "savings", "show_chart", "apartment", "currency_bitcoin", "account_balance"];

  readonly investmentForm = this.formBuilder.nonNullable.group({
    accountId: [""],
    name: ["", [Validators.required, Validators.minLength(2)]],
    type: ["FIXED_INCOME" as InvestmentType, [Validators.required]],
    institution: [""],
    investedAmount: [0, [Validators.required, Validators.min(0)]],
    currentAmount: [0, [Validators.min(0)]],
    investmentDate: ["", [Validators.required]],
    indexType: ["NONE" as InvestmentIndexType],
    indexPercent: [100, [Validators.min(0)]],
    maturityDate: [""],
    liquidity: [""],
    quantity: [0, [Validators.min(0)]],
    averagePrice: [0, [Validators.min(0)]],
    notes: [""],
    status: ["ACTIVE" as InvestmentStatus, [Validators.required]],
    color: ["#22C55E"],
    icon: ["monitoring"],
  });

  readonly actionForm = this.formBuilder.nonNullable.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
    referenceDate: [this.toDateInput(new Date()), [Validators.required]],
    notes: [""],
  });

  readonly valueForm = this.formBuilder.nonNullable.group({
    currentAmount: [0, [Validators.required, Validators.min(0)]],
  });

  readonly allocation = computed<AllocationViewModel[]>(() =>
    this.distribution()
      .map((item) => ({
        ...item,
        label: this.getTypeLabel(item.type),
        color: this.getTypeColor(item.type),
      }))
      .sort((first, second) => second.percentage - first.percentage)
  );

  readonly filteredInvestments = computed(() => {
    const category = this.selectedCategory();
    const investments = category === "ALL"
      ? [...this.investments()]
      : this.investments().filter((investment) => investment.type === category);

    return investments.sort((first, second) => {
      switch (this.selectedSort()) {
        case "RETURN_DESC":
          return second.profitability - first.profitability;
        case "RETURN_ASC":
          return first.profitability - second.profitability;
        case "NAME_ASC":
          return first.name.localeCompare(second.name);
        case "VALUE_DESC":
          return this.toNumber(second.currentAmount) - this.toNumber(first.currentAmount);
      }
    });
  });

  readonly visibleInvestments = computed(() => this.filteredInvestments().slice(0, this.listLimit()));
  readonly visibleContributions = computed(() => this.selectedContributions().slice(0, this.historyLimit()));

  ngOnInit(): void {
    this.loadAccounts();
    this.loadPageData();
  }

  loadPageData(selectedInvestmentId?: string): void {
    this.isLoading.set(true);
    this.errorMessage.set("");

    forkJoin({
      investments: this.investmentsService.getAll(),
      summary: this.investmentsService.getSummary(),
      distribution: this.investmentsService.getDistribution(),
    }).pipe(
      finalize(() => {
        this.isLoading.set(false);
      })
    ).subscribe({
      next: ({ investments, summary, distribution }) => {
        this.investments.set(investments);
        this.summary.set(summary);
        this.distribution.set(distribution);
        this.listLimit.set(6);

        const selectedId = selectedInvestmentId ?? this.selectedInvestment()?.id;
        const selected = selectedId ? investments.find((investment) => investment.id === selectedId) ?? null : null;
        this.selectedInvestment.set(selected);

        if (selected) {
          this.loadContributions(selected.id);
        } else {
          this.selectedContributions.set([]);
        }
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel carregar seus investimentos.");
        this.investments.set([]);
        this.distribution.set([]);
      },
    });
  }

  loadAccounts(): void {
    this.accountsService.getAll().subscribe({
      next: (accounts) => this.accounts.set(accounts),
      error: () => this.accounts.set([]),
    });
  }

  loadContributions(id: string): void {
    this.investmentsService.getContributions(id).subscribe({
      next: (contributions) => {
        this.selectedContributions.set(contributions);
        this.historyLimit.set(5);
      },
      error: () => this.selectedContributions.set([]),
    });
  }

  setPeriod(period: InvestmentPeriod): void {
    this.selectedPeriod.set(period);
  }

  setCategory(category: InvestmentCategory): void {
    this.selectedCategory.set(category);
    this.listLimit.set(6);
  }

  setSort(value: string): void {
    if (this.isInvestmentSort(value)) {
      this.selectedSort.set(value);
    }
  }

  setSortFromEvent(event: Event): void {
    const target = event.target;

    if (target instanceof HTMLSelectElement) {
      this.setSort(target.value);
    }
  }

  showMoreInvestments(): void {
    this.listLimit.update((limit) => limit + 6);
  }

  showMoreHistory(): void {
    this.historyLimit.update((limit) => limit + 5);
  }

  canShowMoreInvestments(): boolean {
    return this.filteredInvestments().length > this.listLimit();
  }

  canShowMoreHistory(): boolean {
    return this.selectedContributions().length > this.historyLimit();
  }

  openCreateModal(): void {
    this.mode.set("create");
    this.modalErrorMessage.set("");
    this.resetInvestmentForm();
    this.isInvestmentModalOpen.set(true);
  }

  openEditModal(investment: Investment): void {
    this.mode.set("edit");
    this.modalErrorMessage.set("");
    this.selectedInvestment.set(investment);
    this.fillInvestmentForm(investment);
    this.isInvestmentModalOpen.set(true);
  }

  closeInvestmentModal(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.isInvestmentModalOpen.set(false);
    this.modalErrorMessage.set("");
    this.resetInvestmentForm();
  }

  submitInvestment(): void {
    if (this.investmentForm.invalid) {
      this.investmentForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.modalErrorMessage.set("");

    const selected = this.selectedInvestment();

    if (this.mode() === "edit" && !selected) {
      this.isSubmitting.set(false);
      this.modalErrorMessage.set("Nao foi possivel identificar este investimento.");
      return;
    }

    const request = this.mode() === "edit" && selected
      ? this.investmentsService.update(selected.id, this.buildUpdatePayload())
      : this.investmentsService.create(this.buildCreatePayload());

    request.pipe(
      finalize(() => {
        this.isSubmitting.set(false);
      })
    ).subscribe({
      next: (investment) => {
        this.isInvestmentModalOpen.set(false);
        this.resetInvestmentForm();
        this.loadPageData(investment.id);
      },
      error: () => {
        this.modalErrorMessage.set("Nao foi possivel salvar este investimento.");
      },
    });
  }

  openInvestmentDetails(investment: Investment): void {
    this.selectedInvestment.set(investment);
    this.loadContributions(investment.id);
  }

  closeInvestmentDetails(): void {
    this.selectedInvestment.set(null);
    this.selectedContributions.set([]);
  }

  openActionModal(mode: InvestmentActionMode, investment: Investment): void {
    this.selectedInvestment.set(investment);
    this.actionMode.set(mode);
    this.actionErrorMessage.set("");
    this.actionForm.reset({
      amount: 0,
      referenceDate: this.toDateInput(new Date()),
      notes: "",
    });
    this.valueForm.reset({
      currentAmount: this.toNumber(investment.currentAmount),
    });
  }

  closeActionModal(): void {
    if (this.isActionSubmitting()) {
      return;
    }

    this.actionMode.set(null);
    this.actionErrorMessage.set("");
  }

  submitInvestmentAction(): void {
    const investment = this.selectedInvestment();
    const mode = this.actionMode();

    if (!investment || !mode) {
      return;
    }

    if (mode === "VALUE") {
      this.submitValueUpdate(investment);
      return;
    }

    if (this.actionForm.invalid) {
      this.actionForm.markAllAsTouched();
      return;
    }

    const payload = this.buildActionPayload();

    if (mode === "WITHDRAWAL" && payload.amount > this.toNumber(investment.currentAmount)) {
      this.actionErrorMessage.set("Valor do resgate excede o valor atual disponivel.");
      return;
    }

    this.isActionSubmitting.set(true);
    this.actionErrorMessage.set("");

    const request = mode === "CONTRIBUTION"
      ? this.investmentsService.addContribution(investment.id, payload)
      : this.investmentsService.withdraw(investment.id, payload);

    request.pipe(
      finalize(() => {
        this.isActionSubmitting.set(false);
      })
    ).subscribe({
      next: (updatedInvestment) => {
        this.actionMode.set(null);
        this.loadPageData(updatedInvestment.id);
      },
      error: () => {
        this.actionErrorMessage.set("Nao foi possivel concluir esta operacao.");
      },
    });
  }

  openDeleteConfirmation(investment: Investment): void {
    this.deleteErrorMessage.set("");
    this.investmentToDelete.set(investment);
  }

  closeDeleteConfirmation(): void {
    if (this.isDeleting()) {
      return;
    }

    this.investmentToDelete.set(null);
    this.deleteErrorMessage.set("");
  }

  confirmDelete(): void {
    const investment = this.investmentToDelete();

    if (!investment) {
      return;
    }

    this.isDeleting.set(true);
    this.deleteErrorMessage.set("");

    this.investmentsService.delete(investment.id).pipe(
      finalize(() => {
        this.isDeleting.set(false);
      })
    ).subscribe({
      next: () => {
        this.investmentToDelete.set(null);
        if (this.selectedInvestment()?.id === investment.id) {
          this.closeInvestmentDetails();
        }
        this.loadPageData();
      },
      error: () => {
        this.deleteErrorMessage.set("Nao foi possivel excluir este investimento.");
      },
    });
  }

  selectColor(color: string): void {
    this.investmentForm.controls.color.setValue(color);
  }

  selectIcon(icon: string): void {
    this.investmentForm.controls.icon.setValue(icon);
  }

  hasFieldError(field: keyof typeof this.investmentForm.controls, error: string): boolean {
    const control = this.investmentForm.controls[field];
    return control.hasError(error) && (control.dirty || control.touched);
  }

  hasActionFieldError(field: keyof typeof this.actionForm.controls, error: string): boolean {
    const control = this.actionForm.controls[field];
    return control.hasError(error) && (control.dirty || control.touched);
  }

  formatCurrency(value: number | string | null): string {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(this.toNumber(value));
  }

  formatPercent(value: number): string {
    const sign = value > 0 ? "+" : "";
    return `${sign}${new Intl.NumberFormat("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)}%`;
  }

  formatDate(date: string | null | undefined): string {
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

  getTypeLabel(type: InvestmentType): string {
    const labels: Record<InvestmentType, string> = {
      FIXED_INCOME: "Renda fixa",
      STOCK: "Acoes",
      FII: "FIIs",
      FUND: "Fundos",
      CRYPTO: "Cripto",
      TREASURY: "Tesouro",
      OTHER: "Outros",
    };

    return labels[type];
  }

  getStatusLabel(status: InvestmentStatus): string {
    const labels: Record<InvestmentStatus, string> = {
      ACTIVE: "Ativo",
      REDEEMED: "Resgatado",
      CLOSED: "Encerrado",
    };

    return labels[status];
  }

  getContributionLabel(type: InvestmentContributionType): string {
    const labels: Record<InvestmentContributionType, string> = {
      CONTRIBUTION: "Aporte",
      WITHDRAWAL: "Resgate",
      YIELD: "Rendimento",
    };

    return labels[type];
  }

  getIndexBadge(investment: Investment): string | null {
    if (investment.indexType === "NONE") {
      return null;
    }

    const percent = investment.indexPercent ? this.toNumber(investment.indexPercent) : null;

    if (investment.indexType === "IPCA") {
      return percent !== null ? `IPCA + ${this.formatPlainPercent(percent)}` : "IPCA";
    }

    if (investment.indexType === "PREFIXED") {
      return percent !== null ? `${this.formatPlainPercent(percent)} a.a.` : "Prefixado";
    }

    return percent !== null ? `${this.formatPlainPercent(percent)} ${investment.indexType}` : investment.indexType;
  }

  getTypeColor(type: InvestmentType): string {
    const colors: Record<InvestmentType, string> = {
      FIXED_INCOME: "#22C55E",
      STOCK: "#3B82F6",
      FII: "#14B8A6",
      FUND: "#8B5CF6",
      CRYPTO: "#F59E0B",
      TREASURY: "#006E2F",
      OTHER: "#64748B",
    };

    return colors[type];
  }

  getInvestmentColor(investment: Investment): string {
    return investment.color || this.getTypeColor(investment.type);
  }

  getInvestmentIcon(investment: Investment): string {
    return investment.icon || "monitoring";
  }

  getQuantityLabel(investment: Investment): string | null {
    if (!investment.quantity) {
      return null;
    }

    const suffix = investment.type === "STOCK" ? "acoes" : "un.";
    return `${this.toNumber(investment.quantity)} ${suffix}`;
  }

  getAllocationGradient(): string {
    if (this.allocation().length === 0) {
      return "conic-gradient(#e2e8f0 0% 100%)";
    }

    let cursor = 0;
    const parts = this.allocation().map((item) => {
      const start = cursor;
      cursor += item.percentage;
      return `${item.color} ${start}% ${cursor}%`;
    });

    return `conic-gradient(${parts.join(", ")})`;
  }

  private submitValueUpdate(investment: Investment): void {
    if (this.valueForm.invalid) {
      this.valueForm.markAllAsTouched();
      return;
    }

    this.isActionSubmitting.set(true);
    this.actionErrorMessage.set("");

    this.investmentsService.updateCurrentValue(investment.id, this.valueForm.getRawValue()).pipe(
      finalize(() => {
        this.isActionSubmitting.set(false);
      })
    ).subscribe({
      next: (updatedInvestment) => {
        this.actionMode.set(null);
        this.loadPageData(updatedInvestment.id);
      },
      error: () => {
        this.actionErrorMessage.set("Nao foi possivel atualizar o valor atual.");
      },
    });
  }

  private buildCreatePayload(): CreateInvestmentRequest {
    const raw = this.investmentForm.getRawValue();
    const currentAmount = raw.currentAmount > 0 ? raw.currentAmount : raw.investedAmount;

    return {
      accountId: raw.accountId || undefined,
      name: raw.name,
      institution: raw.institution || undefined,
      type: raw.type,
      investedAmount: raw.investedAmount,
      currentAmount,
      indexType: raw.indexType,
      indexPercent: raw.indexType === "NONE" ? undefined : raw.indexPercent,
      investmentDate: raw.investmentDate,
      maturityDate: raw.maturityDate || undefined,
      liquidity: raw.liquidity || undefined,
      quantity: raw.quantity > 0 ? raw.quantity : undefined,
      averagePrice: raw.averagePrice > 0 ? raw.averagePrice : undefined,
      notes: raw.notes || undefined,
      color: raw.color || undefined,
      icon: raw.icon || undefined,
    };
  }

  private buildUpdatePayload(): UpdateInvestmentRequest {
    const raw = this.investmentForm.getRawValue();
    return {
      ...this.buildCreatePayload(),
      currentAmount: raw.currentAmount > 0 ? raw.currentAmount : raw.investedAmount,
      status: raw.status,
    };
  }

  private buildActionPayload(): AddContributionRequest {
    const raw = this.actionForm.getRawValue();
    return {
      amount: raw.amount,
      referenceDate: raw.referenceDate,
      notes: raw.notes || undefined,
    };
  }

  private fillInvestmentForm(investment: Investment): void {
    this.investmentForm.reset({
      accountId: investment.accountId ?? "",
      name: investment.name,
      type: investment.type,
      institution: investment.institution ?? "",
      investedAmount: this.toNumber(investment.investedAmount),
      currentAmount: this.toNumber(investment.currentAmount),
      investmentDate: this.toDateInput(investment.investmentDate),
      indexType: investment.indexType,
      indexPercent: investment.indexPercent ? this.toNumber(investment.indexPercent) : 100,
      maturityDate: investment.maturityDate ? this.toDateInput(investment.maturityDate) : "",
      liquidity: investment.liquidity ?? "",
      quantity: investment.quantity ? this.toNumber(investment.quantity) : 0,
      averagePrice: investment.averagePrice ? this.toNumber(investment.averagePrice) : 0,
      notes: investment.notes ?? "",
      status: investment.status,
      color: investment.color || "#22C55E",
      icon: investment.icon || "monitoring",
    });
  }

  private resetInvestmentForm(): void {
    this.mode.set("create");
    this.investmentForm.reset({
      accountId: "",
      name: "",
      type: "FIXED_INCOME",
      institution: "",
      investedAmount: 0,
      currentAmount: 0,
      investmentDate: this.toDateInput(new Date()),
      indexType: "NONE",
      indexPercent: 100,
      maturityDate: "",
      liquidity: "",
      quantity: 0,
      averagePrice: 0,
      notes: "",
      status: "ACTIVE",
      color: "#22C55E",
      icon: "monitoring",
    });
  }

  private isInvestmentSort(value: string): value is InvestmentSort {
    return this.sortOptions.some((option) => option.value === value);
  }

  private formatPlainPercent(value: number): string {
    return new Intl.NumberFormat("pt-BR", {
      maximumFractionDigits: 2,
    }).format(value) + "%";
  }

  private toNumber(value: number | string | null | undefined): number {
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

  private toDateInput(date: Date | string): string {
    const parsedDate = typeof date === "string" ? this.parseDateForDisplay(date) : date;
    const year = parsedDate.getFullYear();
    const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
    const day = String(parsedDate.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }
}
