"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dashboardRoutes = void 0;
const express_1 = require("express");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const workspace_middleware_1 = require("../../middlewares/workspace.middleware");
const dashboard_controller_1 = require("./dashboard.controller");
const dashboardRoutes = (0, express_1.Router)();
exports.dashboardRoutes = dashboardRoutes;
dashboardRoutes.get("/summary", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, dashboard_controller_1.dashboardController.summary);
dashboardRoutes.get("/overview", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, dashboard_controller_1.dashboardController.overview);
//# sourceMappingURL=dashboard.routes.js.map