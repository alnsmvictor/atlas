export type CardBrand = "VISA" | "MASTERCARD" | "ELO" | "AMEX" | "HIPERCARD" | "OTHER";
export type CardStatus = "ACTIVE" | "INACTIVE" | "BLOCKED";
export type CardInvoiceStatus = "OPEN" | "CLOSED" | "PAID" | "OVERDUE";

export interface CardInvoiceInstallment {
  id: string;
  workspaceId: string;
  transactionId: string;
  invoiceId: string;
  installmentNumber: number;
  totalInstallments: number;
  amount: string;
  createdAt: string;
  updatedAt: string;
  transaction?: {
    id: string;
    description: string;
    amount: string;
    transactionDate: string;
    status: string;
    categoryId?: string | null;
  };
}

export interface CardInvoice {
  id: string;
  workspaceId: string;
  cardId: string;
  referenceMonth: number;
  referenceYear: number;
  openingDate: string;
  closingDate: string;
  dueDate: string;
  totalAmount: string;
  /** Quanto já foi pago. Uma fatura paga antes de fechar reabre se entrar outra compra. */
  paidAmount?: string;
  status: CardInvoiceStatus;
  paidAt: string | null;
  installments?: CardInvoiceInstallment[];
  createdAt: string;
  updatedAt: string;
}

export interface Card {
  id: string;
  workspaceId: string;
  accountId: string | null;
  name: string;
  institution: string | null;
  brand: CardBrand;
  limit: string;
  usedLimit: string;
  availableLimit?: number;
  closingDay: number;
  dueDay: number;
  status: CardStatus;
  color: string | null;
  icon: string | null;
  currentInvoice?: CardInvoice | null;
  invoices?: CardInvoice[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateCardRequest {
  accountId?: string;
  name: string;
  institution?: string;
  brand: CardBrand;
  limit: number;
  closingDay: number;
  dueDay: number;
  color?: string;
  icon?: string;
}

export interface UpdateCardRequest extends CreateCardRequest {
  status: CardStatus;
}

export interface PayCardInvoiceRequest {
  accountId: string;
}
