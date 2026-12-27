export type TransactionType = "INCOME" | "EXPENSE" | "TRANSFER";
export type TransactionStatus = "PENDING" | "PAID" | "CANCELED";

export interface Transaction {
  id: string;
  workspaceId: string;
  sourceAccountId: string | null;
  destinationAccountId: string | null;
  cardId: string | null;
  categoryId: string | null;
  type: TransactionType;
  status: TransactionStatus;
  /** Lançamentos que não são STANDARD são gerados pelo sistema e não podem ser editados. */
  kind?: "STANDARD" | "ACCOUNT_BALANCE_ADJUSTMENT" | "CARD_INVOICE_PAYMENT" | "SUBSCRIPTION_CHARGE" | "INVESTMENT";
  amount: string;
  installmentsCount?: number | null;
  installments?: { id: string; installmentNumber: number; amount: string; invoiceId: string }[];
  description: string;
  notes: string | null;
  transactionDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTransactionRequest {
  type: TransactionType;
  amount: number;
  description: string;
  sourceAccountId?: string;
  destinationAccountId?: string;
  cardId?: string;
  installmentsCount?: number;
  categoryId?: string;
  notes?: string;
  transactionDate: string;
}

export interface UpdateTransactionRequest {
  type: TransactionType;
  amount: number;
  description: string;
  sourceAccountId?: string;
  destinationAccountId?: string;
  cardId?: string;
  installmentsCount?: number;
  categoryId?: string;
  notes?: string;
  transactionDate: string;
}
