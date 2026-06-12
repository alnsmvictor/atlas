"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.workspacesService = exports.WorkspacesService = void 0;
const workspaces_repository_1 = require("./workspaces.repository");
class WorkspacesService {
    async findAllByUser(userId) {
        const memberships = await workspaces_repository_1.workspacesRepository.findByUserId(userId);
        return memberships.map((membership) => ({
            id: membership.workspace.id,
            name: membership.workspace.name,
            type: membership.workspace.type,
            role: membership.role,
            createdAt: membership.workspace.createdAt,
        }));
    }
}
exports.WorkspacesService = WorkspacesService;
exports.workspacesService = new WorkspacesService();
//# sourceMappingURL=workspaces.service.js.map