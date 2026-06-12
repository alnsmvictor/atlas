"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.goalsRoutes = void 0;
const express_1 = require("express");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const workspace_middleware_1 = require("../../middlewares/workspace.middleware");
const goals_controller_1 = require("./goals.controller");
const goalsRoutes = (0, express_1.Router)();
exports.goalsRoutes = goalsRoutes;
goalsRoutes.post("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, goals_controller_1.goalsController.create);
goalsRoutes.get("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, goals_controller_1.goalsController.findAll);
goalsRoutes.put("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, goals_controller_1.goalsController.update);
goalsRoutes.delete("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, goals_controller_1.goalsController.delete);
//# sourceMappingURL=goals.routes.js.map