import { Component, ElementRef, computed, effect, inject, input, output, viewChild } from "@angular/core";
import { Transaction } from "../../../../core/models/transaction.model";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { EASE_OBJECT, MotionService } from "../../../../shared/motion/motion";
import {
  FinanceContext,
  countsInTotals,
  dayMonth,
  findInvoice,
  installmentAmount,
  installmentsOf,
  invoiceDueDate,
  invoiceMonth,
  isEditable,
  isRemovable,
  money,
  monthName,
  parseDay,
  signedAmount,
  toNumber,
  transactionVisual,
  typeLabel,
} from "../../../../shared/utils/finance";

const VISIBLE_PURCHASES = 2;

@Component({
  selector: "app-transaction-detail",
  standalone: true,
  imports: [IconComponent],
  templateUrl: "./transaction-detail.component.html",
  styleUrl: "./transaction-detail.component.scss",
})
export class TransactionDetailComponent {
  private readonly motion = inject(MotionService);
  private readonly paper = viewChild.required<ElementRef<HTMLElement>>("paper");
  private shownId = "";

  readonly transaction = input.required<Transaction>();
  readonly context = input.required<FinanceContext>();
  readonly closed = output<void>();
  readonly edit = output<void>();
  readonly remove = output<void>();

  readonly category = computed(() => this.context().categories.find((item) => item.id === this.transaction().categoryId));
  readonly visual = computed(() => transactionVisual(this.transaction(), this.category()));
  readonly amount = computed(() => signedAmount(this.transaction()));
  readonly type = computed(() => typeLabel(this.transaction().type));
  readonly editable = computed(() => isEditable(this.transaction()));
  readonly removable = computed(() => isRemovable(this.transaction()));
  /** O que o Atlas lançou por outra tela se desfaz por aqui. */
  readonly undoLabel = computed(() => {
    const { kind, sourceAccountId } = this.transaction();
    if (kind === "CARD_INVOICE_PAYMENT") return "Desfazer pagamento";
    return kind === "INVESTMENT" ? `Desfazer ${sourceAccountId ? "aporte" : "resgate"}` : "";
  });

  readonly date = computed(() => new Intl.DateTimeFormat("pt-BR").format(parseDay(this.transaction().transactionDate)));

  readonly payment = computed(() => {
    const { cardId, sourceAccountId, destinationAccountId } = this.transaction();
    if (cardId) return this.context().cards.find((card) => card.id === cardId)?.name ?? "Cartão removido";
    if (this.transaction().kind === "INVESTMENT" && !sourceAccountId) return "Investimento";
    return this.accountName(sourceAccountId ?? destinationAccountId);
  });

  readonly destination = computed(() => {
    const { type, kind, destinationAccountId } = this.transaction();
    if (type !== "TRANSFER") return null;
    return kind === "INVESTMENT" && !destinationAccountId ? "Investimento" : this.accountName(destinationAccountId);
  });

  readonly installments = computed(() => {
    const count = installmentsOf(this.transaction());
    if (!this.transaction().cardId) return null;
    return count > 1 ? `${count}x de ${money(installmentAmount(toNumber(this.transaction().amount), count, count - 1))}` : "1x";
  });

  readonly situation = computed(() => {
    const transaction = this.transaction();
    if (transaction.status === "CANCELED") return "Cancelada";
    if (transaction.kind === "CARD_INVOICE_PAYMENT") return "Pagamento de fatura";
    if (transaction.kind === "INVESTMENT") return transaction.sourceAccountId ? "Aporte em investimento" : "Resgate de investimento";
    if (transaction.kind === "ACCOUNT_BALANCE_ADJUSTMENT") return "Ajuste de saldo";

    const card = this.context().cards.find((item) => item.id === transaction.cardId);
    if (card) {
      const month = invoiceMonth(card, transaction.transactionDate);
      const due = dayMonth(invoiceDueDate(card, month));
      const paid = transaction.status === "PAID" || findInvoice(this.context().invoices, card.id, month)?.status === "PAID";
      if (installmentsOf(transaction) > 1) return `Primeira parcela na fatura de ${due}`;
      return paid ? `Paga na fatura de ${due}` : `Na fatura que vence em ${due}`;
    }

    if (transaction.status === "PENDING") return `Previsto, ${{ INCOME: "entra no saldo", EXPENSE: "sai do saldo", TRANSFER: "muda de conta" }[transaction.type]} em ${dayMonth(parseDay(transaction.transactionDate))}`;
    return { INCOME: "Recebida na conta", EXPENSE: "Paga pela conta", TRANSFER: "Entre suas contas" }[transaction.type];
  });

  /** O peso desta transação na categoria, no mês em que ela aconteceu. */
  readonly month = computed(() => {
    const current = this.transaction();
    const category = this.category();
    if (!category || !countsInTotals(current) || current.type === "TRANSFER") return null;

    const key = current.transactionDate.slice(0, 7);
    const others = this.context().transactions.filter(
      (item) =>
        item.id !== current.id &&
        item.categoryId === category.id &&
        item.type === current.type &&
        item.transactionDate.startsWith(key) &&
        countsInTotals(item),
    );
    const amount = toNumber(current.amount);
    const othersTotal = others.reduce((sum, item) => sum + toNumber(item.amount), 0);
    const total = amount + othersTotal;
    const limit = current.type === "EXPENSE" ? this.context().limits.get(category.id) : undefined;
    const scale = Math.max(limit ?? 0, total) || 1;
    const hidden = others.slice(VISIBLE_PURCHASES);

    return {
      title: `${category.name} em ${monthName(parseDay(current.transactionDate))}`,
      total: limit ? `${money(total)} de ${money(limit)}` : `${money(total)} no mês`,
      othersShare: (othersTotal / scale) * 100,
      currentShare: (amount / scale) * 100,
      currentLabel: `${current.type === "INCOME" ? "Esta receita" : "Esta compra"}, ${dayMonth(parseDay(current.transactionDate))}`,
      currentAmount: money(amount),
      others: others.slice(0, VISIBLE_PURCHASES).map((item) => ({
        id: item.id,
        label: `${item.description}, ${dayMonth(parseDay(item.transactionDate))}`,
        amount: money(toNumber(item.amount)),
      })),
      hidden: hidden.length
        ? { label: `Outras ${hidden.length}`, amount: money(hidden.reduce((sum, item) => sum + toNumber(item.amount), 0)) }
        : null,
      left: limit ? { exceeded: total > limit, amount: money(Math.abs(limit - total)) } : null,
    };
  });

  constructor() {
    // Ao trocar de transação, o comprovante novo desce no lugar do anterior.
    effect(() => {
      const { id } = this.transaction();
      const paper = this.paper().nativeElement;
      if (this.shownId && this.shownId !== id) {
        this.motion.play(paper, [{ opacity: 0, transform: "translateY(-28px)" }, { opacity: 1, offset: 0.5 }, { opacity: 1, transform: "none" }], { duration: 420, easing: EASE_OBJECT });
      }
      this.shownId = id;
    });
  }

  private accountName(id: string | null): string {
    return this.context().accounts.find((account) => account.id === id)?.name ?? "Conta removida";
  }
}
