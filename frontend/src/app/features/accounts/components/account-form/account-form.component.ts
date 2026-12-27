import { NgTemplateOutlet } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { finalize, map } from "rxjs";
import { Account, AccountType, CreateAccountRequest } from "../../../../core/models/account.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { PocketComponent } from "../../../../shared/components/pocket/pocket.component";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { apiErrorMessage, availableBalance, isInvestment, money, toNumber } from "../../../../shared/utils/finance";
import { ACCOUNT_COLORS, ACCOUNT_ICONS, ACCOUNT_TYPES, accountTypeLabel, accountVisual } from "../../../../shared/utils/wallet-visual";

@Component({
  selector: "app-account-form",
  standalone: true,
  imports: [NgTemplateOutlet, ReactiveFormsModule, IconComponent, PocketComponent, MoneyInputDirective, CountUpDirective],
  templateUrl: "./account-form.component.html",
  styleUrl: "./account-form.component.scss",
})
export class AccountFormComponent implements OnInit, AfterViewInit {
  private readonly accountsService = inject(AccountsService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>("nameInput");

  readonly accounts = input.required<Account[]>();
  /** Preenchida quando é edição. */
  readonly account = input<Account | null>(null);
  readonly closed = output<void>();
  readonly saved = output<string>();

  readonly isSaving = signal(false);
  readonly wasSubmitted = signal(false);
  readonly errorMessage = signal("");

  readonly types = ACCOUNT_TYPES;
  readonly icons = ACCOUNT_ICONS;
  readonly colors = ACCOUNT_COLORS;
  readonly institutions = ["Nubank", "Itaú", "Inter"];
  readonly asMoney = money;

  readonly form = this.formBuilder.nonNullable.group({
    name: [""],
    institution: [""],
    type: ["CHECKING" as AccountType],
    currency: ["BRL"],
    description: [""],
    initialBalance: [0],
    currentBalance: [0],
    color: [ACCOUNT_TYPES[0].color],
    icon: [ACCOUNT_TYPES[0].iconValue],
  });
  readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  readonly isEdit = computed(() => this.account() !== null);
  readonly visual = computed(() => accountVisual(this.value()));
  readonly isCustomColor = computed(() => !this.colors.some((color) => color.toLowerCase() === this.value().color.toLowerCase()));
  readonly nameError = computed(() => {
    const { length } = this.value().name.trim();
    return length === 0 ? "Informe o nome da conta" : length < 2 ? "Use pelo menos 2 caracteres" : "";
  });
  readonly institutionError = computed(() => (this.value().institution.trim() ? "" : "Informe a instituição"));
  readonly isBlank = computed(() => !this.value().name.trim() && !this.value().institution.trim());
  readonly balance = computed(() => (this.isEdit() ? this.value().currentBalance : this.value().initialBalance));
  readonly subtitle = computed(() =>
    [accountTypeLabel(this.value().type), this.value().institution.trim()].filter(Boolean).join(", "),
  );

  /** As outras contas aparecem atrás, como na carteira. */
  readonly behind = computed(() =>
    this.accounts()
      .filter((account) => account.id !== this.account()?.id)
      .slice(0, 3)
      .reverse()
      .map((account) => ({ id: account.id, color: accountVisual(account).color })),
  );

  readonly total = computed(() => {
    const others = this.accounts().filter((account) => account.id !== this.account()?.id);
    const next = [...others, { type: this.value().type, currentBalance: String(this.balance()) }];
    // Investimento não entra no saldo em contas; nesse caso o bolso mostra o total com ele.
    const withInvestments = isInvestment(this.value());
    const sum = (list: Pick<Account, "type" | "currentBalance">[]): number =>
      withInvestments ? list.reduce((total, account) => total + toNumber(account.currentBalance), 0) : availableBalance(list);
    const today = sum(this.accounts());
    const after = sum(next);

    return { label: withInvestments ? "Total com investimentos" : "Saldo em contas", today, after, difference: after - today };
  });

  ngOnInit(): void {
    const account = this.account();
    if (!account) return;

    const current = accountVisual(account);
    this.form.reset({
      name: account.name,
      institution: account.institution ?? "",
      type: account.type,
      currency: account.currency,
      description: account.description ?? "",
      initialBalance: toNumber(account.initialBalance),
      currentBalance: toNumber(account.currentBalance),
      color: current.color,
      icon: this.icons.find((option) => option.icon === current.icon)?.value ?? "account_balance",
    });
  }

  ngAfterViewInit(): void {
    this.nameInput().nativeElement.focus({ preventScroll: true });
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  signedMoney(value: number): string {
    return `${value < 0 ? "−" : "+"} ${money(Math.abs(value))}`;
  }

  /** Trocar o tipo sugere ícone e cor, sem apagar o que a pessoa já escolheu. */
  selectType(type: AccountType): void {
    const previous = this.types.find((item) => item.value === this.value().type)!;
    const next = this.types.find((item) => item.value === type)!;
    this.form.patchValue({
      type,
      ...(this.value().icon === previous.iconValue && { icon: next.iconValue }),
      ...(this.value().color === previous.color && { color: next.color }),
    });
  }

  selectInstitution(institution: string): void {
    this.form.patchValue({ institution, ...(!this.value().name.trim() && { name: institution }) });
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.nameError() || this.institutionError() || this.isSaving()) return;

    const value = this.value();
    const payload: CreateAccountRequest = {
      name: value.name.trim(),
      institution: value.institution.trim(),
      type: value.type,
      currency: value.currency.trim() || "BRL",
      description: value.description.trim() || undefined,
      initialBalance: value.initialBalance,
      color: value.color.toLowerCase(),
      icon: value.icon,
    };
    const account = this.account();
    const request = account
      ? this.accountsService.update(account.id, { ...payload, currentBalance: value.currentBalance, isActive: true })
      : this.accountsService.create(payload);

    this.isSaving.set(true);
    request.pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: (saved) => {
        this.host.classList.add("is-finishing");
        this.saved.emit(saved?.id ?? account?.id ?? "");
      },
      error: (error: HttpErrorResponse) =>
        this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar a conta. Tente de novo.")),
    });
  }
}
