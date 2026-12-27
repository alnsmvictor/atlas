import { Card, CardInvoice, CardInvoiceStatus } from "../../../core/models/card.model";
import { brandLabel } from "../../../shared/utils/wallet-visual";
import { monthName, parseDay } from "../../../shared/utils/finance";

export const startOfToday = (): Date => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

export const dueTime = (invoice: CardInvoice): number => parseDay(invoice.dueDate).getTime();

/** A próxima fatura a vencer; sem nenhuma, a atrasada mais recente. */
export function currentInvoice(invoices: CardInvoice[]): CardInvoice | null {
  const today = startOfToday().getTime();
  const unpaid = invoices.filter((invoice) => invoice.status !== "PAID");
  const next = unpaid.filter((invoice) => dueTime(invoice) >= today).sort((a, b) => dueTime(a) - dueTime(b))[0];
  const overdue = unpaid.filter((invoice) => dueTime(invoice) < today).sort((a, b) => dueTime(b) - dueTime(a))[0];
  return next ?? overdue ?? null;
}

export const invoiceName = (invoice: CardInvoice): string =>
  monthName(new Date(invoice.referenceYear, invoice.referenceMonth - 1, 1));

export const invoiceTitle = (status: CardInvoiceStatus): string =>
  ({ OPEN: "Fatura em aberto", CLOSED: "Fatura fechada", OVERDUE: "Fatura atrasada", PAID: "Fatura paga" })[status];

export const cardSubtitle = (card: Pick<Card, "institution" | "brand">): string =>
  [card.institution?.trim(), brandLabel(card.brand)].filter(Boolean).join(", ");
