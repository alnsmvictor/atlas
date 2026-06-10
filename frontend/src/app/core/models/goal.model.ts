export type GoalStatus = "ACTIVE" | "COMPLETED" | "CANCELED";

export interface Goal {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  targetAmount: string;
  currentAmount: string;
  status: GoalStatus;
  dueDate: string | null;
  color: string | null;
  icon: string | null;
  createdAt: string;
  updatedAt: string;
  progress?: number;
}

export interface CreateGoalRequest {
  name: string;
  description?: string;
  targetAmount: number;
  currentAmount: number;
  dueDate?: string;
  color?: string;
  icon?: string;
}

export interface UpdateGoalRequest {
  name: string;
  description?: string;
  targetAmount: number;
  currentAmount: number;
  status: GoalStatus;
  dueDate?: string;
  color?: string;
  icon?: string;
}
