export type CategoryType = "INCOME" | "EXPENSE" | "TRANSFER";

export interface Category {
  id: string;
  workspaceId: string;
  name: string;
  type: CategoryType;
  color: string | null;
  icon: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryRequest {
  name: string;
  type: CategoryType;
  color?: string;
  icon?: string;
}

export type UpdateCategoryRequest = CreateCategoryRequest;
