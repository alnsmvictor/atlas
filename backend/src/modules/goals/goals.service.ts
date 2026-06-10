import { AppError } from "../../shared/errors/AppError";
import { goalsRepository } from "./goals.repository";
import { CreateGoalDTO, UpdateGoalDTO } from "./goals.types";

export class GoalsService {
    async create(workspaceId: string, data: CreateGoalDTO) {
        return goalsRepository.create({
            workspaceId,
            name: data.name,
            description: data.description,
            targetAmount: data.targetAmount,
            currentAmount: data.currentAmount,
            dueDate: data.dueDate,
            color: data.color,
            icon: data.icon,
        });
    }

    async findAll(workspaceId: string) {
        const goals = await goalsRepository.findAllByWorkspace(workspaceId);

        return goals.map((goal) => ({
            ...goal,

            progress:
                Number(goal.targetAmount) === 0
                    ? 0
                    : Number(
                        (
                            (Number(goal.currentAmount) /
                                Number(goal.targetAmount)) *
                            100
                        ).toFixed(2)
                    ),
        }));
    }

    async update(id: string, workspaceId: string, data: UpdateGoalDTO) {
        const goal = await goalsRepository.findById(id, workspaceId);

        if (!goal) {
            throw new AppError("Meta não encontrada", 404);
        }

        return goalsRepository.update(id, {
            name: data.name,
            description: data.description,
            targetAmount: data.targetAmount,
            currentAmount: data.currentAmount,
            status: data.status,
            dueDate: data.dueDate,
            color: data.color,
            icon: data.icon,
        });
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
}

export const goalsService = new GoalsService();