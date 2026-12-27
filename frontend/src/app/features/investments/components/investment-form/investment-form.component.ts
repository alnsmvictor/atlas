import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { finalize, map } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { CreateInvestmentRequest, Investment, InvestmentIndexType, InvestmentStatus, InvestmentType } from "../../../../core/models/investment.model";
import { InvestmentsService } from "../../../../core/services/investments.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { inkOn } from "../../../../shared/utils/color";
import { apiErrorMessage, money, toDateInput, toNumber } from "../../../../shared/utils/finance";
import { INVESTMENT_COLORS, INVESTMENT_ICONS, INVESTMENT_INDEXES, INVESTMENT_STATUSES, INVESTMENT_TYPES, NO_ACCOUNT, caliperScale, caliperTicks, investmentVisual, share, signedPercent } from "../../utils/investment";

const SHELL = 8;

/** Criar e editar: o paquímetro mede a fatia enquanto os valores são digitados. */
@Component({
  selector: "app-investment-form",
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent, MoneyInputDirective, CountUpDirective, SlidingPillDirective],
  templateUrl: "./investment-form.component.html",
  styleUrl: "./investment-form.component.scss",
})
export class InvestmentFormComponent implements OnInit, AfterViewInit {
  private readonly investmentsService = inject(InvestmentsService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>("nameInput");

  /** Preenchido quando é edição. */
  readonly investment = input<Investment | null>(null);
  readonly accounts = input<Account[]>([]);
  readonly closed = output<void>();
  readonly saved = output<void>();

  readonly isSaving = signal(false);
  readonly wasSubmitted = signal(false);
  readonly errorMessage = signal("");

  readonly types = INVESTMENT_TYPES;
  readonly indexes = INVESTMENT_INDEXES;
  readonly statuses = INVESTMENT_STATUSES;
  readonly icons = INVESTMENT_ICONS;
  readonly colors = INVESTMENT_COLORS;
  readonly asMoney = money;
  readonly asPercent = signedPercent;
  readonly inkOn = inkOn;
  readonly noAccount = NO_ACCOUNT;
  readonly asBalance = (account: Account): string => money(toNumber(account.currentBalance));

  readonly form = this.formBuilder.nonNullable.group({
    name: [""],
    type: ["FIXED_INCOME" as InvestmentType],
    status: ["ACTIVE" as InvestmentStatus],
    investedAmount: [0],
    currentAmount: [0],
    investmentDate: [toDateInput(new Date())],
    maturityDate: [""],
    liquidity: [""],
    institution: [""],
    accountId: [""],
    movementAccountId: [""],
    indexType: ["NONE" as InvestmentIndexType],
    indexPercent: [null as number | null],
    quantity: [null as number | null],
    averagePrice: [0],
    notes: [""],
    icon: [INVESTMENT_ICONS[0].value],
    color: [INVESTMENT_COLORS[0].toLowerCase()],
  });
  readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), { initialValue: this.form.getRawValue() });

  readonly isEdit = computed(() => this.investment() !== null);
  readonly nameError = computed(() => {
    const { length } = this.value().name.trim();
    return length === 0 ? "Informe o nome." : length < 2 ? "Use pelo menos 2 caracteres." : "";
  });
  readonly today = toDateInput(new Date());
  readonly dateError = computed(() => {
    const { investmentDate } = this.value();
    return !investmentDate ? "Informe a data." : !this.isEdit() && investmentDate > this.today ? "A data não pode ser futura." : "";
  });
  /** Só no cadastro: depois, o dinheiro entra e sai por aporte e resgate. */
  readonly movementError = computed(() => {
    const { investedAmount, movementAccountId } = this.value();
    if (this.isEdit() || investedAmount <= 0) return "";
    if (!movementAccountId) return "Escolha de onde saiu o dinheiro.";
    const account = this.accounts().find((item) => item.id === movementAccountId);
    return account && investedAmount > toNumber(account.currentBalance) ? `Saldo insuficiente em ${account.name}.` : "";
  });
  readonly isInvalid = computed(() => !!(this.nameError() || this.dateError() || this.movementError()));

  readonly caliper = computed(() => {
    const { currentAmount: current, investedAmount: invested, icon } = this.value();
    const scale = caliperScale(Math.max(current, invested));
    const size = scale * Math.sqrt(current);
    const gain = current - invested;
    const before = gain < 0 && current > 0 ? Math.max(size + 14, scale * Math.sqrt(invested) + 4) : 0;
    return {
      size,
      before,
      below: Math.max(size, before) / 2,
      wood: gain > 0 ? share(invested, current) : 1,
      shell: Math.min(SHELL, size / 4),
      icon: this.icons.find((option) => option.value === icon)?.icon ?? "chart-line-up-fill",
      gain,
      percentage: invested > 0 ? (gain / invested) * 100 : 0,
      showsText: size >= 200,
      showsIcon: size >= 70,
      ticks: caliperTicks(scale),
    };
  });

  constructor() {
    // Num investimento novo, o valor atual acompanha o investido até a pessoa mexer nele.
    this.form.controls.investedAmount.valueChanges.pipe(takeUntilDestroyed()).subscribe((amount) => {
      const { currentAmount } = this.form.controls;
      if (!this.isEdit() && !currentAmount.dirty) currentAmount.setValue(amount);
    });
  }

  ngOnInit(): void {
    const investment = this.investment();
    if (!investment) return;
    const visual = investmentVisual(investment);
    this.form.reset({
      name: investment.name,
      type: investment.type,
      status: investment.status,
      investedAmount: toNumber(investment.investedAmount),
      currentAmount: toNumber(investment.currentAmount),
      investmentDate: investment.investmentDate.slice(0, 10),
      maturityDate: investment.maturityDate?.slice(0, 10) ?? "",
      liquidity: investment.liquidity ?? "",
      institution: investment.institution ?? "",
      accountId: investment.accountId ?? "",
      indexType: investment.indexType,
      indexPercent: investment.indexPercent === null ? null : toNumber(investment.indexPercent),
      quantity: investment.quantity === null ? null : toNumber(investment.quantity),
      averagePrice: toNumber(investment.averagePrice),
      notes: investment.notes ?? "",
      icon: visual.iconValue,
      color: visual.color.toLowerCase(),
    });
  }

  ngAfterViewInit(): void {
    if (!this.isEdit()) this.nameInput().nativeElement.focus({ preventScroll: true });
  }

  selectIndex(index: InvestmentIndexType): void {
    const { indexType, indexPercent } = this.form.controls;
    indexType.setValue(index);
    if ((index === "CDI" || index === "SELIC") && indexPercent.value === null) indexPercent.setValue(100);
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
    const investment = this.investment();
    const positive = (amount: number | null): number | undefined => (amount !== null && amount > 0 ? amount : undefined);
    const payload: CreateInvestmentRequest = {
      name: value.name.trim(),
      type: value.type,
      investedAmount: value.investedAmount,
      currentAmount: value.currentAmount,
      investmentDate: value.investmentDate,
      maturityDate: value.maturityDate || undefined,
      liquidity: value.liquidity.trim() || undefined,
      institution: value.institution.trim() || undefined,
      accountId: value.accountId || undefined,
      indexType: value.indexType,
      indexPercent: value.indexType === "NONE" ? undefined : positive(value.indexPercent),
      quantity: positive(value.quantity),
      averagePrice: positive(value.averagePrice),
      notes: value.notes.trim() || undefined,
      icon: value.icon,
      color: value.color.toLowerCase(),
    };

    this.isSaving.set(true);
    (investment ? this.investmentsService.update(investment.id, { ...payload, status: value.status }) : this.investmentsService.create({ ...payload, movementAccountId: value.investedAmount > 0 && value.movementAccountId !== NO_ACCOUNT ? value.movementAccountId : undefined })).pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: () => {
        this.host.classList.add("is-finishing");
        this.saved.emit();
      },
      error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar o investimento. Tente de novo.")),
    });
  }
}
