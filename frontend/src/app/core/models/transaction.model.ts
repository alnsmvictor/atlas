export type TransactionType = "INCOME" | "EXPENSE" | "TRANSFER";
export type TransactionStatus = "PENDING" | "PAID" | "CANCELED";

export interface Transaction {
  id: string;
  workspaceId: string;
  sourceAccountId: string | null;
  destinationAccountId: string | null;
  categoryId: string | null;
  type: TransactionType;
  status: TransactionStatus;
  amount: string;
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
  categoryId?: string;
  notes?: string;
  transactionDate: string;
}
