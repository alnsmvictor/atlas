import { Goal, GoalStatus } from "@prisma/client";
import { AppError } from "../../shared/errors/AppError";
import { goalsRepository } from "./goals.repository";
import { CreateGoalDTO, UpdateGoalDTO } from "./goals.types";

export class GoalsService {
    async create(workspaceId: string, data: CreateGoalDTO) {
        const goal = await goalsRepository.create({
            workspaceId,
            name: data.name,
            description: data.description,
            targetAmount: data.targetAmount,
            currentAmount: data.currentAmount,
            status: this.statusOf(data, "ACTIVE"),
            dueDate: data.dueDate,
            color: data.color,
            icon: data.icon,
        });

        return this.toViewModel(goal);
    }

    async findAll(workspaceId: string) {
        const goals = await goalsRepository.findAllByWorkspace(workspaceId);

        return goals.map((goal) => this.toViewModel(goal));
    }

    async update(id: string, workspaceId: string, data: UpdateGoalDTO) {
        const goal = await goalsRepository.findById(id, workspaceId);

        if (!goal) {
            throw new AppError("Meta não encontrada", 404);
        }

        const updatedGoal = await goalsRepository.update(id, {
            name: data.name,
            description: data.description ?? null,
            targetAmount: data.targetAmount,
            currentAmount: data.currentAmount,
            status: this.statusOf(data, data.status),
            dueDate: data.dueDate ?? null,
            color: data.color,
            icon: data.icon,
        });

        return this.toViewModel(updatedGoal);
    }

    async delete(id: string, workspaceId: string) {
        const goal = await goalsRepository.findById(id, workspaceId);

        if (!goal) {
            throw new AppError("Meta não encontrada", 404);
        }

        await goalsRepository.delete(id);

        return {
            message: "Meta removida com sucesso",
        };
    }

    /** Chegou ao valor, está concluída. Cancelar continua sendo escolha da pessoa. */
    private statusOf(data: { targetAmount: number; currentAmount: number }, status: GoalStatus): GoalStatus {
        return status === "ACTIVE" && data.currentAmount >= data.targetAmount ? "COMPLETED" : status;
    }

    private toViewModel(goal: Goal) {
        const target = Number(goal.targetAmount);

        return {
            ...goal,
            progress: target === 0 ? 0 : Number(((Number(goal.currentAmount) / target) * 100).toFixed(2)),
        };
    }
}

export const goalsService = new GoalsService();