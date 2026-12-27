import { HttpErrorResponse } from "@angular/common/http";
import { Account } from "../../core/models/account.model";
import { Card, CardInvoice } from "../../core/models/card.model";
import { Category } from "../../core/models/category.model";
import { Transaction, TransactionType } from "../../core/models/transaction.model";
import { CategoryVisual, getCategoryVisual } from "./category-visual";

/** Tudo que as telas de transação precisam para mostrar o efeito de cada lançamento. */
export interface FinanceContext {
  accounts: Account[];
  cards: Card[];
  invoices: CardInvoice[];
  categories: Category[];
  transactions: Transaction[];
  /** Limite do mês por categoria, vindo do planejamento. */
  limits: Map<string, number>;
}

export interface Movement {
  type: TransactionType;
  amount: number;
  sourceAccountId: string | null;
  destinationAccountId: string | null;
  cardId: string | null;
  installments: number;
  date: string;
  /** Falso enquanto é só uma previsão: a data ainda não chegou e nenhum saldo mudou. */
  isSettled: boolean;
}

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const toNumber = (value: number | string | null | undefined): number => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

export const money = (value: number): string => currency.format(value).replace("-", "−");

export function parseDay(date: string): Date {
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
}

export const toDateInput = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const dayMonth = (date: Date): string =>
  `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;

export const monthName = (date: Date): string => new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(date);

export const typeLabel = (type: TransactionType): string =>
  ({ INCOME: "Receita", EXPENSE: "Despesa", TRANSFER: "Transferência" })[type];

export const signedAmount = (transaction: Transaction): string => {
  const sign = { INCOME: "+ ", EXPENSE: "− ", TRANSFER: "" }[transaction.type];
  return sign + money(Math.abs(toNumber(transaction.amount)));
};

export const installmentsOf = (transaction: Transaction): number =>
  transaction.installments?.length || Number(transaction.installmentsCount ?? 1) || 1;

/** Pagamento de fatura, movimento de investimento e ajuste de saldo não são gasto nem renda (mesma regra do Dashboard na API). */
export const countsInTotals = (transaction: Transaction): boolean =>
  transaction.status !== "CANCELED" &&
  transaction.kind !== "CARD_INVOICE_PAYMENT" &&
  transaction.kind !== "INVESTMENT" &&
  transaction.kind !== "ACCOUNT_BALANCE_ADJUSTMENT";

export const isEditable = (transaction: Transaction): boolean => (transaction.kind ?? "STANDARD") === "STANDARD";

/** Desfazer um pagamento de fatura também é excluir. Só o ajuste de saldo fica: basta ajustar de novo. */
export const isRemovable = (transaction: Transaction): boolean => transaction.kind !== "ACCOUNT_BALANCE_ADJUSTMENT";

export function transactionVisual(transaction: Transaction, category: Category | undefined): CategoryVisual {
  const visual = getCategoryVisual(category, transaction.type);
  return visual.icon === "arrows-left-right-fill" ? { ...visual, icon: "arrows-down-up-fill" } : visual;
}

/** Lançamento de conta com data futura: entra no saldo quando o dia chegar. */
export const isScheduled = (transaction: Transaction): boolean => transaction.status === "PENDING" && !transaction.cardId;

export const movementOf = (transaction: Transaction): Movement => ({
  type: transaction.type,
  amount: toNumber(transaction.amount),
  sourceAccountId: transaction.sourceAccountId,
  destinationAccountId: transaction.destinationAccountId,
  cardId: transaction.cardId,
  installments: installmentsOf(transaction),
  date: transaction.transactionDate.slice(0, 10),
  isSettled: !isScheduled(transaction),
});

export const accountDelta = (movement: Movement | null, accountId: string): number =>
  !movement?.isSettled
    ? 0
    : (movement.destinationAccountId === accountId ? movement.amount : 0) -
      (movement.sourceAccountId === accountId ? movement.amount : 0);

export const cardDelta = (movement: Movement | null, cardId: string): number =>
  movement?.cardId === cardId ? movement.amount : 0;

/** A API reparte os centavos que sobram nas primeiras parcelas. */
export function installmentAmount(amount: number, installments: number, index: number): number {
  const cents = Math.round(amount * 100);
  return (Math.floor(cents / installments) + (index < cents % installments ? 1 : 0)) / 100;
}

const lastDay = (year: number, month: number): number => new Date(year, month + 1, 0).getDate();

/** Mês da fatura em que a compra entra. Repete o cálculo da API. */
export function invoiceMonth(card: Card, date: string, offset = 0): Date {
  const purchase = parseDay(date);
  const ahead = purchase.getDate() > card.closingDay ? 1 : 0;
  return new Date(purchase.getFullYear(), purchase.getMonth() + ahead + offset, 1);
}

export function invoiceDueDate(card: Card, month: Date): Date {
  const closing = Math.min(card.closingDay, lastDay(month.getFullYear(), month.getMonth()));
  const due = new Date(month.getFullYear(), month.getMonth() + (card.dueDay <= closing ? 1 : 0), 1);
  return new Date(due.getFullYear(), due.getMonth(), Math.min(card.dueDay, lastDay(due.getFullYear(), due.getMonth())));
}

export const findInvoice = (invoices: CardInvoice[], cardId: string, month: Date): CardInvoice | undefined =>
  invoices.find(
    (invoice) =>
      invoice.cardId === cardId &&
      invoice.referenceMonth === month.getMonth() + 1 &&
      invoice.referenceYear === month.getFullYear(),
  );

/** Quanto este lançamento pesa na fatura do mês informado. */
export function invoiceDelta(movement: Movement | null, card: Card, month: Date): number {
  if (!movement || movement.cardId !== card.id) return 0;
  const first = invoiceMonth(card, movement.date);
  const index = (month.getFullYear() - first.getFullYear()) * 12 + month.getMonth() - first.getMonth();
  return index >= 0 && index < movement.installments ? installmentAmount(movement.amount, movement.installments, index) : 0;
}

export const joinWords = (words: string[]): string =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} e ${words[words.length - 1]}`;

export function apiErrorMessage(error: HttpErrorResponse, fallback: string): string {
  const message = (error.error as { message?: string | string[] } | null)?.message;
  if (Array.isArray(message)) return message.join(" ") || fallback;
  return message || fallback;
}

export const isInvestment = (account: Pick<Account, "type">): boolean => account.type === "INVESTMENT";

/** "Saldo em contas" é o dinheiro disponível: contas de investimento ficam fora dele. */
export const availableBalance = (accounts: Pick<Account, "type" | "currentBalance">[]): number =>
  accounts.filter((account) => !isInvestment(account)).reduce((sum, account) => sum + toNumber(account.currentBalance), 0);

export const invoiceTotal = (invoice: CardInvoice): number =>
  Math.max(
    toNumber(invoice.totalAmount),
    (invoice.installments ?? []).reduce((sum, installment) => sum + toNumber(installment.amount), 0),
  );

/** O que falta pagar da fatura. */
export const invoiceDue = (invoice: CardInvoice): number =>
  invoice.status === "PAID" ? 0 : Math.max(0, invoiceTotal(invoice) - toNumber(invoice.paidAmount));
