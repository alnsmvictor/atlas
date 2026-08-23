export type AccountType = "CHECKING" | "SAVINGS" | "INVESTMENT" | "CASH";

export interface Account {
  id: string;
  workspaceId: string;
  name: string;
  institution: string | null;
  type: AccountType;
  currency: string;
  description: string | null;
  initialBalance: string;
  currentBalance: string;
  isActive: boolean;
  color: string | null;
  icon: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAccountRequest {
  name: string;
  institution?: string;
  type: AccountType;
  currency: string;
  description?: string;
  initialBalance: number;
  color?: string;
  icon?: string;
}

export interface UpdateAccountRequest extends CreateAccountRequest {
  currentBalance?: number;
  isActive?: boolean;
}
