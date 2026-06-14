"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.accountsRoutes = void 0;
const express_1 = require("express");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const workspace_middleware_1 = require("../../middlewares/workspace.middleware");
const accounts_controller_1 = require("./accounts.controller");
const accountsRoutes = (0, express_1.Router)();
exports.accountsRoutes = accountsRoutes;
accountsRoutes.post("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, accounts_controller_1.accountsController.create);
accountsRoutes.get("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, accounts_controller_1.accountsController.findAll);
accountsRoutes.get("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, accounts_controller_1.accountsController.findById);
accountsRoutes.put("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, accounts_controller_1.accountsController.update);
accountsRoutes.delete("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, accounts_controller_1.accountsController.delete);
//# sourceMappingURL=accounts.routes.js.map