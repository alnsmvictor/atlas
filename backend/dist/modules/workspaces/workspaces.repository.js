"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.workspacesRepository = exports.WorkspacesRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class WorkspacesRepository {
    async createWorkspace(data, tx = prisma_1.prisma) {
        return tx.workspace.create({
            data,
        });
    }
    async createMember(data, tx = prisma_1.prisma) {
        return tx.workspaceMember.create({
            data,
        });
    }
    async findMember(workspaceId, userId) {
        return prisma_1.prisma.workspaceMember.findFirst({
            where: {
                workspaceId,
                userId,
            },
        });
    }
    async findByUserId(userId) {
        return prisma_1.prisma.workspaceMember.findMany({
            where: {
                userId,
            },
            select: {
                role: true,
                workspace: {
                    select: {
                        id: true,
                        name: true,
                        type: true,
                        createdAt: true,
                    },
                },
            },
        });
    }
}
exports.WorkspacesRepository = WorkspacesRepository;
exports.workspacesRepository = new WorkspacesRepository();
//# sourceMappingURL=workspaces.repository.js.map