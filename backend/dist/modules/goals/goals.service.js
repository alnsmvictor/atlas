"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.goalsService = exports.GoalsService = void 0;
const AppError_1 = require("../../shared/errors/AppError");
const goals_repository_1 = require("./goals.repository");
class GoalsService {
    async create(workspaceId, data) {
        return goals_repository_1.goalsRepository.create({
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
    async findAll(workspaceId) {
        const goals = await goals_repository_1.goalsRepository.findAllByWorkspace(workspaceId);
        return goals.map((goal) => ({
            ...goal,
            progress: Number(goal.targetAmount) === 0
                ? 0
                : Number(((Number(goal.currentAmount) /
                    Number(goal.targetAmount)) *
                    100).toFixed(2)),
        }));
    }
    async update(id, workspaceId, data) {
        const goal = await goals_repository_1.goalsRepository.findById(id, workspaceId);
        if (!goal) {
            throw new AppError_1.AppError("Meta não encontrada", 404);
        }
        return goals_repository_1.goalsRepository.update(id, {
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
    async delete(id, workspaceId) {
        const goal = await goals_repository_1.goalsRepository.findById(id, workspaceId);
        if (!goal) {
            throw new AppError_1.AppError("Meta não encontrada", 404);
        }
        await goals_repository_1.goalsRepository.delete(id);
        return {
            message: "Meta removida com sucesso",
        };
    }
}
exports.GoalsService = GoalsService;
exports.goalsService = new GoalsService();
//# sourceMappingURL=goals.service.js.map