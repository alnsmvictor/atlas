import { CommonModule } from "@angular/common";
import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { finalize } from "rxjs";
import { Account, AccountType, CreateAccountRequest, UpdateAccountRequest } from "../../../../core/models/account.model";
import { AccountsService } from "../../../../core/services/accounts.service";

interface SummaryCard {
  icon: string;
  label: string;
  value: string;
  helper: string;
  tone: "primary" | "neutral";
}

@Component({
  selector: "app-accounts-page",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./accounts.page.html",
  styleUrl: "./accounts.page.scss",
})
export class AccountsPage implements OnInit {
  private readonly accountsService = inject(AccountsService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly accounts = signal<Account[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal("");
  readonly isCreateModalOpen = signal(false);
  readonly isCreateModalClosing = signal(false);
  readonly isCreating = signal(false);
  readonly isDeleting = signal(false);
  readonly visibleAccountsLimit = signal(9);
  readonly createErrorMessage = signal("");
  readonly mode = signal<"create" | "edit">("create");
  readonly selectedAccount = signal<Account | null>(null);
  readonly accountPendingDelete = signal<Account | null>(null);
  readonly deleteErrorMessage = signal("");

  readonly accountTypes: Array<{ value: AccountType; label: string; helper: string; icon: string }> = [
    { value: "CHECKING", label: "Corrente", helper: "Uso diario", icon: "account_balance" },
    { value: "SAVINGS", label: "Poupanca", helper: "Reserva", icon: "savings" },
    { value: "INVESTMENT", label: "Investimento", helper: "Carteira", icon: "monitoring" },
    { value: "CASH", label: "Dinheiro", helper: "Fisico", icon: "payments" },
  ];

  readonly quickInstitutions = ["Nubank", "Itau", "Inter"];
  readonly colorOptions = ["#22C55E", "#006E2F", "#117ACA", "#CC9900", "#7C3AED", "#BA1A1A"];
  readonly iconOptions = [
    { value: "account_balance", label: "Banco" },
    { value: "savings", label: "Poupanca" },
    { value: "monitoring", label: "Investimento" },
    { value: "payments", label: "Dinheiro" },
    { value: "wallet", label: "Carteira" },
  ];

  readonly accountForm = this.formBuilder.nonNullable.group({
    name: ["", [Validators.required, Validators.minLength(2)]],
    institution: ["", [Validators.required]],
    type: ["CHECKING" as AccountType, [Validators.required]],
    currency: ["BRL", [Validators.required]],
    description: [""],
    initialBalance: [0, [Validators.required]],
    currentBalance: [0, [Validators.required]],
    color: ["#22C55E"],
    icon: ["account_balance"],
  });

  readonly totalBalance = computed(() =>
    this.accounts().reduce((total, account) => total + this.toNumber(account.currentBalance), 0)
  );

  readonly mainAccount = computed(() => {
    const [firstAccount] = this.accounts();

    if (!firstAccount) {
      return null;
    }

    return this.accounts().reduce((largest, account) =>
      this.toNumber(account.currentBalance) > this.toNumber(largest.currentBalance) ? account : largest
    );
  });

  readonly summaryCards = computed<SummaryCard[]>(() => [
    {
      icon: "account_balance_wallet",
      label: "Saldo Total",
      value: this.formatCurrency(this.totalBalance()),
      helper: "Soma das contas retornadas",
      tone: "primary",
    },
    {
      icon: "account_balance",
      label: "Total de Contas",
      value: String(this.accounts().length),
      helper: "Contas retornadas pela API",
      tone: "neutral",
    },
    {
      icon: "workspace_premium",
      label: "Conta Principal",
      value: this.mainAccount()?.name ?? "Nenhuma",
      helper: this.mainAccount() ? this.formatCurrency(this.mainAccount()?.currentBalance ?? "0") : "R$ 0,00",
      tone: "primary",
    },
  ]);

  ngOnInit(): void {
    this.loadAccounts();

    // O Início vazio manda para cá já com o formulário aberto.
    if (this.route.snapshot.queryParamMap.has("nova")) {
      this.openCreateModal();
      this.router.navigate([], { relativeTo: this.route, queryParams: { nova: null }, queryParamsHandling: "merge", replaceUrl: true });
    }
  }

  loadAccounts(): void {
    this.isLoading.set(true);
    this.errorMessage.set("");

    this.accountsService.getAll().pipe(
      finalize(() => {
        this.isLoading.set(false);
      })
    ).subscribe({
      next: (accounts) => {
        this.accounts.set(accounts);
        this.visibleAccountsLimit.set(9);
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel carregar suas contas.");
      },
    });
  }

  openCreateModal(): void {
    this.mode.set("create");
    this.selectedAccount.set(null);
    this.createErrorMessage.set("");
    this.isCreateModalClosing.set(false);
    this.resetAccountForm();
    this.isCreateModalOpen.set(true);
  }

  openEditModal(account: Account): void {
    this.mode.set("edit");
    this.selectedAccount.set(account);
    this.createErrorMessage.set("");
    this.isCreateModalClosing.set(false);
    this.accountForm.reset({
      name: account.name,
      institution: account.institution ?? "",
      type: account.type,
      currency: account.currency,
      description: account.description ?? "",
      initialBalance: this.toNumber(account.initialBalance),
      currentBalance: this.toNumber(account.currentBalance),
      color: account.color ?? "#22C55E",
      icon: this.getAccountIcon(account),
    });
    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    if (this.isCreating() || this.isCreateModalClosing()) {
      return;
    }

    this.createErrorMessage.set("");
    this.isCreateModalClosing.set(true);

    window.setTimeout(() => {
      this.isCreateModalOpen.set(false);
      this.isCreateModalClosing.set(false);
      this.mode.set("create");
      this.selectedAccount.set(null);
      this.resetAccountForm();
    }, 240);
  }

  selectType(type: AccountType): void {
    this.accountForm.controls.type.setValue(type);
    this.accountForm.controls.icon.setValue(this.getDefaultIconByType(type));
  }

  selectInstitution(institution: string): void {
    this.accountForm.controls.institution.setValue(institution);
    this.accountForm.controls.name.setValue(institution);
  }

  selectColor(color: string): void {
    this.accountForm.controls.color.setValue(color);
  }

  submitAccount(): void {
    if (this.accountForm.invalid) {
      this.accountForm.markAllAsTouched();
      this.createErrorMessage.set("Preencha os campos obrigatorios para salvar a conta.");
      return;
    }

    this.isCreating.set(true);
    this.createErrorMessage.set("");

    const request = this.mode() === "edit" && this.selectedAccount()
      ? this.accountsService.update(this.selectedAccount()!.id, this.buildUpdatePayload())
      : this.accountsService.create(this.buildCreatePayload());

    request.pipe(
      finalize(() => {
        this.isCreating.set(false);
      })
    ).subscribe({
      next: () => {
        this.isCreateModalOpen.set(false);
        this.resetAccountForm();
        this.loadAccounts();
      },
      error: () => {
        this.createErrorMessage.set("Nao foi possivel concluir a operacao.");
      },
    });
  }

  openDeleteConfirmation(account: Account): void {
    this.deleteErrorMessage.set("");
    this.accountPendingDelete.set(account);
  }

  closeDeleteConfirmation(): void {
    if (this.isDeleting()) {
      return;
    }

    this.deleteErrorMessage.set("");
    this.accountPendingDelete.set(null);
  }

  confirmDeleteAccount(): void {
    const account = this.accountPendingDelete();

    if (!account) {
      return;
    }

    this.isDeleting.set(true);
    this.deleteErrorMessage.set("");

    this.accountsService.delete(account.id).pipe(
      finalize(() => {
        this.isDeleting.set(false);
      })
    ).subscribe({
      next: () => {
        this.accountPendingDelete.set(null);
        this.loadAccounts();
      },
      error: () => {
        this.deleteErrorMessage.set("Nao foi possivel excluir a conta.");
      },
    });
  }

  hasCreateError(controlName: keyof typeof this.accountForm.controls, errorName: string): boolean {
    const control = this.accountForm.controls[controlName];
    return control.hasError(errorName) && (control.dirty || control.touched);
  }

  getTypeLabel(type: AccountType): string {
    const labels: Record<AccountType, string> = {
      CHECKING: "Conta Corrente",
      SAVINGS: "Poupanca",
      INVESTMENT: "Investimento",
      CASH: "Dinheiro",
    };

    return labels[type];
  }

  getSelectedType(): AccountType {
    return this.accountForm.controls.type.value;
  }

  modalTitle(): string {
    return this.mode() === "edit" ? "Editar conta" : "Nova conta";
  }

  modalSubtitle(): string {
    return this.mode() === "edit"
      ? "Atualize os dados cadastrais da conta."
      : "Cadastre uma conta, carteira ou investimento.";
  }

  submitButtonLabel(): string {
    if (this.isCreating()) {
      return this.mode() === "edit" ? "Salvando..." : "Criando...";
    }

    return this.mode() === "edit" ? "Salvar alteracoes" : "Criar conta";
  }

  getAccountIcon(account: Account): string {
    const icon = account.icon?.trim();

    if (icon && icon !== "bank") {
      return icon;
    }

    const icons: Record<AccountType, string> = {
      CHECKING: "account_balance",
      SAVINGS: "savings",
      INVESTMENT: "monitoring",
      CASH: "payments",
    };

    return icons[account.type];
  }

  getAccountColor(account: Account): string {
    return account.color || "#22C55E";
  }

  formatCurrency(value: number | string): string {
    const amount = this.toNumber(value);

    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(amount);
  }

  visibleAccounts(): Account[] {
    return this.accounts().slice(0, this.visibleAccountsLimit());
  }

  canShowMoreAccounts(): boolean {
    return this.accounts().length > this.visibleAccountsLimit();
  }

  showMoreAccounts(): void {
    this.visibleAccountsLimit.update((limit) => limit + 6);
  }

  private toNumber(value: number | string): number {
    const amount = Number(value);
    return Number.isFinite(amount) ? amount : 0;
  }

  private buildCreatePayload(): CreateAccountRequest {
    const formValue = this.accountForm.getRawValue();

    return {
      name: formValue.name.trim(),
      institution: this.optionalText(formValue.institution),
      type: formValue.type,
      currency: formValue.currency.trim() || "BRL",
      description: this.optionalText(formValue.description),
      initialBalance: this.toNumber(formValue.initialBalance),
      color: this.optionalText(formValue.color),
      icon: this.optionalText(formValue.icon),
    };
  }

  private buildUpdatePayload(): UpdateAccountRequest {
    return {
      ...this.buildCreatePayload(),
      currentBalance: this.toNumber(this.accountForm.controls.currentBalance.value),
      isActive: true,
    };
  }

  private optionalText(value: string): string | undefined {
    const trimmedValue = value.trim();
    return trimmedValue ? trimmedValue : undefined;
  }

  private resetAccountForm(): void {
    this.accountForm.reset({
      name: "",
      institution: "",
      type: "CHECKING",
      currency: "BRL",
      description: "",
      initialBalance: 0,
      currentBalance: 0,
      color: "#22C55E",
      icon: "account_balance",
    });
  }

  private getDefaultIconByType(type: AccountType): string {
    const icons: Record<AccountType, string> = {
      CHECKING: "account_balance",
      SAVINGS: "savings",
      INVESTMENT: "monitoring",
      CASH: "payments",
    };

    return icons[type];
  }
}
