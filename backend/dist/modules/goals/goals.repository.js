"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.goalsRepository = exports.GoalsRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class GoalsRepository {
    async create(data, tx = prisma_1.prisma) {
        return tx.goal.create({ data });
    }
    async findAllByWorkspace(workspaceId) {
        return prisma_1.prisma.goal.findMany({
            where: { workspaceId },
            orderBy: { createdAt: "desc" },
        });
    }
    async findById(id, workspaceId) {
        return prisma_1.prisma.goal.findFirst({
            where: { id, workspaceId },
        });
    }
    async update(id, data, tx = prisma_1.prisma) {
        return tx.goal.update({
            where: { id },
            data,
        });
    }
    async delete(id, tx = prisma_1.prisma) {
        return tx.goal.delete({
            where: { id },
        });
    }
}
exports.GoalsRepository = GoalsRepository;
exports.goalsRepository = new GoalsRepository();
//# sourceMappingURL=goals.repository.js.map