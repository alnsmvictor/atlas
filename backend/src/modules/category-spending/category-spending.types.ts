import { z } from "zod";
import { categorySpendingPlanSchema } from "./category-spending.schemas";

export type CategorySpendingPlanDTO = z.infer<typeof categorySpendingPlanSchema>;
export type CategorySpendingStatus = "NORMAL" | "WARNING" | "CRITICAL" | "REACHED" | "EXCEEDED";

export interface CategorySpendingItemResult {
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

export interface CategorySpendingOverview {
  plan: {
    id: string;
    workspaceId: string;
    referenceMonth: number;
    referenceYear: number;
    baseAmount: number;
    createdAt: Date;
    updatedAt: Date;
    items: CategorySpendingItemResult[];
  } | null;
  summary: {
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
  } | null;
}
