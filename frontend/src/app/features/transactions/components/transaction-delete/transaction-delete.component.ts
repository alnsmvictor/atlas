import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnDestroy, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { finalize } from "rxjs";
import { Transaction } from "../../../../core/models/transaction.model";
import { TransactionsService } from "../../../../core/services/transaction.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { MotionService } from "../../../../shared/motion/motion";
import {
  FinanceContext,
  accountDelta,
  apiErrorMessage,
  countsInTotals,
  dayMonth,
  findInvoice,
  installmentsOf,
  invoiceDelta,
  invoiceDueDate,
  invoiceMonth,
  money,
  monthName,
  movementOf,
  parseDay,
  signedAmount,
  toNumber,
  transactionVisual,
  typeLabel,
} from "../../../../shared/utils/finance";

interface Change {
  label: string;
  before: string;
  after: string;
}

/** [inclinação, altura, topo] de cada tira, medidas do protótipo. */
const STRIPS = [
  [-1.2, 248, 204], [0.8, 240, 218], [-0.5, 232, 200], [-1.6, 224, 224], [1.3, 245, 210], [-0.9, 237, 230],
  [0.4, 229, 206], [-1.4, 221, 220], [1.6, 242, 198], [-0.6, 234, 226], [1, 226, 212], [-1.1, 247, 222],
  [0.6, 239, 202], [-1.5, 231, 216], [1.2, 223, 228], [-0.4, 244, 208],
];

@Component({
  selector: "app-transaction-delete",
  standalone: true,
  imports: [IconComponent],
  templateUrl: "./transaction-delete.component.html",
  styleUrl: "./transaction-delete.component.scss",
})
export class TransactionDeleteComponent implements AfterViewInit, OnDestroy {
  private readonly transactionsService = inject(TransactionsService);
  private readonly motion = inject(MotionService);
  private closeTimer?: number;
  private readonly cancelButton = viewChild.required<ElementRef<HTMLButtonElement>>("cancelButton");

  readonly transaction = input.required<Transaction>();
  readonly context = input.required<FinanceContext>();
  readonly closed = output<void>();
  readonly deleted = output<void>();

  readonly text = computed(() => {
    const { kind, sourceAccountId } = this.transaction();
    const undo = { action: "Desfazer", doing: "Desfazendo…", done: "Desfeito" };

    if (kind === "CARD_INVOICE_PAYMENT") {
      return { ...undo, title: "Desfazer pagamento", question: "O valor volta para a conta e a fatura fica em aberto de novo.", failure: "Não foi possível desfazer o pagamento. Tente de novo." };
    }
    if (kind === "INVESTMENT") {
      const name = sourceAccountId ? "aporte" : "resgate";
      const question = sourceAccountId ? "O valor sai do investimento e volta para a conta." : "O valor sai da conta e volta para o investimento.";
      return { ...undo, title: `Desfazer ${name}`, question, failure: `Não foi possível desfazer o ${name}. Tente de novo.` };
    }
    return { title: "Excluir transação", question: "Tem certeza que deseja excluir esta transação?", action: "Excluir", doing: "Excluindo…", done: "Excluída", failure: "Não foi possível excluir a transação. Tente de novo." };
  });

  readonly isDeleting = signal(false);
  /** O comprovante só vira tiras quando a API confirma. */
  readonly isShredded = signal(false);
  private readonly finalChanges = signal<Change[] | null>(null);
  readonly errorMessage = signal("");

  private readonly category = computed(() => this.context().categories.find((item) => item.id === this.transaction().categoryId));
  private readonly card = computed(() => this.context().cards.find((item) => item.id === this.transaction().cardId));
  readonly visual = computed(() => transactionVisual(this.transaction(), this.category()));
  readonly amount = computed(() => signedAmount(this.transaction()));
  readonly subtitle = computed(() =>
    [this.category()?.name, dayMonth(parseDay(this.transaction().transactionDate))].filter(Boolean).join(", "),
  );

  readonly strips = STRIPS.map(([angle, height, top], index) => ({
    height,
    top,
    left: 37.5 + index * 23,
    offset: 20 - index * 23,
    transform: `rotate(${angle}deg)`,
  }));

  readonly printed = computed(() => {
    const transaction = this.transaction();
    const account = this.context().accounts.find(
      (item) => item.id === (transaction.sourceAccountId ?? transaction.destinationAccountId),
    );
    return [
      { label: "Data", value: new Intl.DateTimeFormat("pt-BR").format(parseDay(transaction.transactionDate)) },
      { label: "Pagamento", value: this.card()?.name ?? account?.name ?? "" },
      transaction.cardId
        ? { label: "Parcelas", value: `${installmentsOf(transaction)}x` }
        : { label: "Tipo", value: typeLabel(transaction.type) },
    ];
  });

  readonly invoiceText = computed(() => {
    const card = this.card();
    if (!card) return "";
    const due = dayMonth(invoiceDueDate(card, invoiceMonth(card, this.transaction().transactionDate)));
    return installmentsOf(this.transaction()) > 1 ? `Primeira parcela na fatura de ${due}` : `Na fatura que vence em ${due}`;
  });

  readonly changes = computed<Change[]>(() => {
    const final = this.finalChanges();
    if (final) return final;

    const transaction = this.transaction();
    const movement = movementOf(transaction);
    const card = this.card();
    const changes: Change[] = [];
    const add = (label: string, before: number, after: number): number =>
      changes.push({ label, before: money(before), after: money(after) });

    if (card) {
      const month = invoiceMonth(card, movement.date);
      const invoice = findInvoice(this.context().invoices, card.id, month);
      const free = toNumber(card.limit) - toNumber(card.usedLimit);
      if (invoice) {
        const total = toNumber(invoice.totalAmount);
        add(`Fatura que vence em ${dayMonth(invoiceDueDate(card, month))}`, total, total - invoiceDelta(movement, card, month));
      }
      add("Limite livre do cartão", free, free + movement.amount);
    }

    for (const account of this.context().accounts) {
      const delta = accountDelta(movement, account.id);
      const balance = toNumber(account.currentBalance);
      if (delta) add(`Saldo de ${account.name}`, balance, balance - delta);
    }

    const category = this.category();
    if (category && transaction.type !== "TRANSFER" && countsInTotals(transaction)) {
      const total = this.context()
        .transactions.filter(
          (item) =>
            item.categoryId === category.id &&
            item.type === transaction.type &&
            item.transactionDate.slice(0, 7) === transaction.transactionDate.slice(0, 7) &&
            countsInTotals(item),
        )
        .reduce((sum, item) => sum + toNumber(item.amount), 0);
      add(`${category.name} em ${monthName(parseDay(transaction.transactionDate))}`, total, total - movement.amount);
    }

    return changes;
  });

  ngAfterViewInit(): void {
    this.cancelButton().nativeElement.focus();
  }

  ngOnDestroy(): void {
    window.clearTimeout(this.closeTimer);
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isDeleting()) this.closed.emit();
  }

  confirm(): void {
    this.isDeleting.set(true);
    this.errorMessage.set("");
    this.transactionsService
      .delete(this.transaction().id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => {
          // Os dados recarregam por trás; a janela guarda os valores que a pessoa confirmou.
          this.finalChanges.set(this.changes());
          this.isShredded.set(true);
          this.deleted.emit();
          if (this.motion.reduced) this.closed.emit();
          else this.closeTimer = window.setTimeout(() => this.closed.emit(), 850);
        },
        error: (error: HttpErrorResponse) =>
          this.errorMessage.set(apiErrorMessage(error, this.text().failure)),
      });
  }
}
