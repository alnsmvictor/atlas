"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.workspacesController = exports.WorkspacesController = void 0;
const workspaces_service_1 = require("./workspaces.service");
class WorkspacesController {
    async findAll(req, res) {
        const { userId } = req;
        const workspaces = await workspaces_service_1.workspacesService.findAllByUser(userId);
        return res.status(200).json(workspaces);
    }
}
exports.WorkspacesController = WorkspacesController;
exports.workspacesController = new WorkspacesController();
//# sourceMappingURL=workspaces.controller.js.map