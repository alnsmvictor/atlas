"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.workspaceMiddleware = workspaceMiddleware;
const AppError_1 = require("../shared/errors/AppError");
const workspaces_repository_1 = require("../modules/workspaces/workspaces.repository");
async function workspaceMiddleware(req, _res, next) {
    const workspaceId = req.headers["x-workspace-id"];
    if (!workspaceId || typeof workspaceId !== "string") {
        throw new AppError_1.AppError("Workspace não informado", 400);
    }
    const { userId } = req;
    const member = await workspaces_repository_1.workspacesRepository.findMember(workspaceId, userId);
    if (!member) {
        throw new AppError_1.AppError("Acesso negado ao workspace", 403);
    }
    req.workspaceId = workspaceId;
    return next();
}
//# sourceMappingURL=workspace.middleware.js.map