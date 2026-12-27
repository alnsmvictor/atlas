import { NgTemplateOutlet } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { finalize, map } from "rxjs";
import { Category } from "../../../../core/models/category.model";
import {
  CreateTransactionRequest,
  Transaction,
  TransactionType,
} from "../../../../core/models/transaction.model";
import { TransactionsService } from "../../../../core/services/transaction.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { IconName } from "../../../../shared/components/icon/icons";
import { getCategoryVisual } from "../../../../shared/utils/category-visual";
import {
  FinanceContext,
  Movement,
  accountDelta,
  apiErrorMessage,
  cardDelta,
  dayMonth,
  findInvoice,
  installmentAmount,
  installmentsOf,
  invoiceDelta,
  invoiceDueDate,
  invoiceMonth,
  isInvestment,
  joinWords,
  money,
  movementOf,
  parseDay,
  toDateInput,
  toNumber,
} from "../../../../shared/utils/finance";

type PaymentMethod = "ACCOUNT" | "CARD";
type RequiredField = "amount" | "description" | "source" | "destination" | "card" | "date";

export interface SavedTransaction {
  date: string;
  type: TransactionType;
  amount: number;
}

/** O canhoto: o que muda no dinheiro da pessoa se ela confirmar. */
interface Stub {
  value: number;
  format: (value: number) => string;
  long: boolean;
  text: string;
  rows: { label: string; value: string }[];
  more?: string;
  /** Falta saldo ou limite. Avisa, mas a pessoa decide. */
  warning?: string;
  section?: { title: string; before: string; after: number; used?: number; added?: number };
}

const FIELD_WORDS: Record<RequiredField, string> = {
  amount: "o valor",
  description: "a descrição",
  source: "a conta de origem",
  destination: "a conta de destino",
  card: "o cartão",
  date: "a data",
};

@Component({
  selector: "app-transaction-form",
  standalone: true,
  imports: [NgTemplateOutlet, ReactiveFormsModule, IconComponent, CountUpDirective, SlidingPillDirective],
  templateUrl: "./transaction-form.component.html",
  styleUrl: "./transaction-form.component.scss",
})
export class TransactionFormComponent implements OnInit, AfterViewInit {
  private readonly transactionsService = inject(TransactionsService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly amountInput = viewChild.required<ElementRef<HTMLInputElement>>("amountInput");

  readonly context = input.required<FinanceContext>();
  /** Preenchida quando é edição. */
  readonly transaction = input<Transaction | null>(null);
  readonly closed = output<void>();
  readonly saved = output<SavedTransaction>();

  readonly asMoney = money;
  readonly isSubmitting = signal(false);
  readonly wasSubmitted = signal(false);
  readonly errorMessage = signal("");

  readonly types: { value: TransactionType; label: string; icon: IconName }[] = [
    { value: "INCOME", label: "Receita", icon: "arrow-down-bold" },
    { value: "EXPENSE", label: "Despesa", icon: "arrow-up-bold" },
    { value: "TRANSFER", label: "Transferência", icon: "arrows-down-up-fill" },
  ];

  private readonly baseInstallments = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24, 36, 48];

  readonly form = this.formBuilder.nonNullable.group({
    type: ["EXPENSE" as TransactionType],
    amount: [0],
    description: [""],
    paymentMethod: ["ACCOUNT" as PaymentMethod],
    sourceAccountId: [""],
    destinationAccountId: [""],
    cardId: [""],
    installmentsCount: [1],
    categoryId: [""],
    notes: [""],
    transactionDate: [toDateInput(new Date())],
  });

  readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  readonly isEdit = computed(() => this.transaction() !== null);
  readonly amountText = computed(() =>
    new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2 }).format(this.value().amount),
  );
  readonly paysWithCard = computed(() => this.value().type === "EXPENSE" && this.value().paymentMethod === "CARD");
  readonly usesSource = computed(() => this.value().type === "TRANSFER" || (this.value().type === "EXPENSE" && !this.paysWithCard()));
  readonly usesDestination = computed(() => this.value().type !== "EXPENSE");
  readonly activeCards = computed(() =>
    this.context().cards.filter((card) => card.status === "ACTIVE" || card.id === this.transaction()?.cardId),
  );

  readonly installmentOptions = computed(() => {
    const current = Number(this.value().installmentsCount);
    return [...new Set([...this.baseInstallments, current])].sort((a, b) => a - b);
  });

  readonly compatibleCategories = computed(() =>
    this.context().categories.filter((category) => category.type.toUpperCase() === this.value().type),
  );

  /** Uma transferência só conta no planejamento quando leva uma categoria de despesa, como "Reserva". */
  readonly planningCategories = computed(() =>
    this.value().type === "TRANSFER" ? this.context().categories.filter((category) => category.type.toUpperCase() === "EXPENSE") : [],
  );

  readonly selectedCategory = computed<Category | undefined>(() =>
    this.context().categories.find((category) => category.id === this.value().categoryId),
  );

  readonly categoryVisual = computed(() => {
    const category = this.selectedCategory();
    return category ? getCategoryVisual(category, category.type) : null;
  });

  readonly missing = computed<RequiredField[]>(() => {
    const value = this.value();
    const fields: RequiredField[] = [];

    if (value.amount <= 0) fields.push("amount");
    if (value.description.trim().length < 2) fields.push("description");
    if (this.usesSource() && !value.sourceAccountId) fields.push("source");
    if (this.usesDestination() && !value.destinationAccountId) fields.push("destination");
    if (this.paysWithCard() && !value.cardId) fields.push("card");
    if (!value.transactionDate) fields.push("date");
    return fields;
  });

  readonly missingText = computed(
    () => `Informe ${joinWords(this.missing().map((field) => FIELD_WORDS[field]))} para ver o que muda.`,
  );

  readonly sameAccount = computed(
    () =>
      this.value().type === "TRANSFER" &&
      !!this.value().sourceAccountId &&
      this.value().sourceAccountId === this.value().destinationAccountId,
  );

  readonly stub = computed<Stub | null>(() => (this.missing().length || this.sameAccount() ? null : this.buildStub()));

  ngOnInit(): void {
    const transaction = this.transaction();
    if (!transaction) return;

    this.form.reset({
      type: transaction.type,
      amount: toNumber(transaction.amount),
      description: transaction.description,
      paymentMethod: transaction.cardId ? "CARD" : "ACCOUNT",
      sourceAccountId: transaction.sourceAccountId ?? "",
      destinationAccountId: transaction.destinationAccountId ?? "",
      cardId: transaction.cardId ?? "",
      installmentsCount: installmentsOf(transaction),
      categoryId: transaction.categoryId ?? "",
      notes: transaction.notes ?? "",
      transactionDate: transaction.transactionDate.slice(0, 10),
    });
  }

  ngAfterViewInit(): void {
    const field = this.amountInput().nativeElement;
    field.focus();
    this.keepCaretAtEnd(field);
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSubmitting()) this.closed.emit();
  }

  /** Só dígitos: quem digita 36000 vê 360,00. */
  typeAmount(event: Event): void {
    const field = event.target as HTMLInputElement;
    const cents = Number(field.value.replace(/\D/g, "").slice(0, 11));
    this.form.controls.amount.setValue(cents / 100);
    field.value = this.amountText();
    this.keepCaretAtEnd(field);
  }

  /** O valor cresce da direita para a esquerda, então o cursor fica sempre no fim. */
  keepCaretAtEnd(field: HTMLInputElement): void {
    if (field.selectionStart !== field.selectionEnd) return;
    field.setSelectionRange(field.value.length, field.value.length);
  }

  selectType(type: TransactionType): void {
    if (type === this.value().type) return;
    this.form.patchValue({ type, categoryId: "" });
  }

  selectPaymentMethod(paymentMethod: PaymentMethod): void {
    this.form.patchValue({ paymentMethod });
  }

  showsError(field: RequiredField): boolean {
    return this.wasSubmitted() && this.missing().includes(field);
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.missing().length || this.sameAccount() || this.isSubmitting()) return;

    const payload = this.buildPayload();
    const transaction = this.transaction();
    const request = transaction
      ? this.transactionsService.update(transaction.id, payload)
      : this.transactionsService.create(payload);

    this.isSubmitting.set(true);
    request.pipe(finalize(() => this.isSubmitting.set(false))).subscribe({
      next: () => {
        // Só depois da resposta: o canhoto destaca no picote enquanto a janela sai.
        this.host.classList.add("is-torn");
        this.saved.emit({ date: payload.transactionDate, type: payload.type, amount: payload.amount });
      },
      error: (error: HttpErrorResponse) =>
        this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar a transação. Tente de novo.")),
    });
  }

  private buildPayload(): CreateTransactionRequest {
    const value = this.value();
    const installments = Number(value.installmentsCount);

    return {
      type: value.type,
      amount: value.amount,
      description: value.description.trim(),
      transactionDate: value.transactionDate,
      ...(value.notes.trim() && { notes: value.notes.trim() }),
      ...(value.categoryId && { categoryId: value.categoryId }),
      ...(this.usesSource() && { sourceAccountId: value.sourceAccountId }),
      ...(this.usesDestination() && { destinationAccountId: value.destinationAccountId }),
      ...(this.paysWithCard() && { cardId: value.cardId }),
      ...(this.paysWithCard() && installments > 1 && { installmentsCount: installments }),
    };
  }

  private buildMovement(): Movement {
    const value = this.value();
    return {
      type: value.type,
      amount: value.amount,
      sourceAccountId: this.usesSource() ? value.sourceAccountId : null,
      destinationAccountId: this.usesDestination() ? value.destinationAccountId : null,
      cardId: this.paysWithCard() ? value.cardId : null,
      installments: this.paysWithCard() ? Number(value.installmentsCount) : 1,
      date: value.transactionDate,
      isSettled: this.paysWithCard() || value.transactionDate <= toDateInput(new Date()),
    };
  }

  private buildStub(): Stub | null {
    const next = this.buildMovement();
    const original = this.transaction();
    const previous = original ? movementOf(original) : null;
    return next.cardId ? this.cardStub(next, previous) : this.accountStub(next, previous);
  }

  private cardStub(next: Movement, previous: Movement | null): Stub | null {
    const card = this.context().cards.find((item) => item.id === next.cardId);
    if (!card) return null;

    const limit = toNumber(card.limit);
    const used = toNumber(card.usedLimit);
    const usedByOthers = used - cardDelta(previous, card.id);
    const share = (amount: number): number => (limit > 0 ? Math.min(100, Math.max(0, (amount / limit) * 100)) : 0);
    const section = {
      title: "Limite livre do cartão",
      before: money(limit - used),
      after: limit - usedByOthers - next.amount,
      used: share(usedByOthers),
      added: Math.min(share(next.amount), 100 - share(usedByOthers)),
    };
    const warning = section.after < 0 && section.after < limit - used ? `Passa ${money(-section.after)} do limite do cartão.` : undefined;
    const dueLabel = (index: number): string => dayMonth(invoiceDueDate(card, invoiceMonth(card, next.date, index)));

    if (next.installments > 1) {
      const shown = Math.min(next.installments, 3);
      const rest = next.installments - shown;
      return {
        value: installmentAmount(next.amount, next.installments, next.installments - 1),
        format: (value) => `${next.installments}x de ${money(value)}`,
        long: true,
        text: "A compra ocupa o limite inteiro agora e se divide nas próximas faturas.",
        rows: Array.from({ length: shown }, (_, index) => ({
          label: `Fatura de ${dueLabel(index)}`,
          value: money(installmentAmount(next.amount, next.installments, index)),
        })),
        more: rest ? `E mais ${rest} ${rest === 1 ? "fatura" : "faturas"}, até ${dueLabel(next.installments - 1)}` : undefined,
        section,
        warning,
      };
    }

    const month = invoiceMonth(card, next.date);
    const total = toNumber(findInvoice(this.context().invoices, card.id, month)?.totalAmount);
    const before = total - invoiceDelta(previous, card, month);
    return {
      value: before + next.amount,
      format: money,
      long: false,
      text: `É o novo valor da fatura que vence em ${dueLabel(0)}.`,
      rows: previous
        ? [
            { label: "Valor antigo", value: money(previous.amount) },
            { label: "Valor novo", value: money(next.amount) },
          ]
        : [
            { label: "Hoje", value: money(total) },
            { label: "Entra", value: `+ ${money(next.amount)}` },
          ],
      section,
      warning,
    };
  }

  private accountStub(next: Movement, previous: Movement | null): Stub | null {
    const accounts = this.context().accounts;
    const main = accounts.find((account) => account.id === (next.destinationAccountId || next.sourceAccountId));
    if (!main) return null;

    const balance = (id: string): number => toNumber(accounts.find((account) => account.id === id)?.currentBalance);
    const after = (id: string): number => balance(id) - accountDelta(previous, id) + accountDelta(next, id);
    const isTransfer = next.type === "TRANSFER";
    const isExpense = next.type === "EXPENSE";
    const source = accounts.find((account) => account.id === next.sourceAccountId);
    const short = [source].filter((account) => account && after(account.id) < 0 && after(account.id) < balance(account.id))[0];
    const warning = short ? `${short.name} fica negativa em ${money(-after(short.id))}.` : undefined;

    if (!next.isSettled) {
      const day = dayMonth(parseDay(next.date));
      const now = after(main.id);
      return {
        value: next.amount,
        format: money,
        long: false,
        text: `${isTransfer ? `Vai para ${main.name}` : isExpense ? `Sai de ${main.name}` : `Entra em ${main.name}`} em ${day}. Até lá, fica como previsto.`,
        rows: [
          { label: `${main.name} hoje`, value: money(balance(main.id)) },
          ...(now === balance(main.id) ? [] : [{ label: "Depois de salvar", value: money(now) }]),
        ],
      };
    }

    // Se a conta é de investimento, o total mostrado precisa incluir os investimentos.
    const counted = isInvestment(main) ? accounts : accounts.filter((account) => !isInvestment(account));
    const total = counted.reduce((sum, account) => sum + toNumber(account.currentBalance), 0);
    const totalAfter = counted.reduce((sum, account) => sum + after(account.id), 0);

    return {
      value: after(main.id),
      format: money,
      long: false,
      text: `É o novo saldo de ${main.name}.${isTransfer ? " O total em contas não muda." : ""}`,
      rows: previous
        ? [
            { label: "Valor antigo", value: money(previous.amount) },
            { label: "Valor novo", value: money(next.amount) },
          ]
        : [
            { label: "Hoje", value: money(balance(main.id)) },
            { label: isExpense ? "Sai" : "Entra", value: `${isExpense ? "−" : "+"} ${money(next.amount)}` },
          ],
      section:
        isTransfer && source
          ? { title: source.name, before: money(balance(source.id)), after: after(source.id) }
          : { title: isInvestment(main) ? "Total com investimentos" : "Saldo em contas", before: money(total), after: totalAfter },
      warning,
    };
  }
}
