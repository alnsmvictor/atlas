"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.workspacesRoutes = void 0;
const express_1 = require("express");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const workspaces_controller_1 = require("./workspaces.controller");
const workspacesRoutes = (0, express_1.Router)();
exports.workspacesRoutes = workspacesRoutes;
workspacesRoutes.get("/", auth_middleware_1.authMiddleware, workspaces_controller_1.workspacesController.findAll);
//# sourceMappingURL=workspaces.routes.js.map