export type CategorySpendingStatus = "NORMAL" | "WARNING" | "CRITICAL" | "REACHED" | "EXCEEDED";

export interface CategorySpendingPlanItem {
  id: string;
  category: {
    id: string;
    name: string;
    color: string | null;
    icon: string | null;
  };
  percentage: number;
  limitAmount: number;
  spentAmount: number;
  remainingAmount: number;
  usagePercentage: number;
  status: CategorySpendingStatus;
}

export interface CategorySpendingPlan {
  id: string;
  workspaceId: string;
  referenceMonth: number;
  referenceYear: number;
  baseAmount: number | string;
  createdAt: string;
  updatedAt: string;
  items: CategorySpendingPlanItem[];
}

export interface CategorySpendingSummary {
  baseAmount: number;
  allocatedPercentage: number;
  unallocatedPercentage: number;
  plannedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  usagePercentage: number;
  unplannedSpentAmount: number;
  normalCount: number;
  warningCount: number;
  criticalCount: number;
  reachedCount: number;
  exceededCount: number;
}

export interface CategorySpendingOverview {
  plan: CategorySpendingPlan | null;
  summary: CategorySpendingSummary | null;
}

export interface CategorySpendingRequest {
  referenceMonth: number;
  referenceYear: number;
  baseAmount: number;
  categories: Array<{
    categoryId: string;
    percentage: number;
  }>;
}

export interface CategorySpendingTransaction {
  id: string;
  categoryId: string | null;
  amount: number;
  description: string;
  transactionDate: string;
  type: string;
  status: string;
  kind: string;
  card: { id: string; name: string; institution: string | null } | null;
  sourceAccount: { id: string; name: string; institution: string | null } | null;
  destinationAccount: { id: string; name: string; institution: string | null } | null;
}

export interface CategorySpendingDetails extends CategorySpendingPlanItem {
  transactions: CategorySpendingTransaction[];
  transactionCount: number;
  averageTransactionAmount: number;
  largestTransactionAmount: number;
}
