"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.transactionsRoutes = void 0;
const express_1 = require("express");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const workspace_middleware_1 = require("../../middlewares/workspace.middleware");
const transactions_controller_1 = require("./transactions.controller");
const transactionsRoutes = (0, express_1.Router)();
exports.transactionsRoutes = transactionsRoutes;
transactionsRoutes.post("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, transactions_controller_1.transactionsController.create);
transactionsRoutes.get("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, transactions_controller_1.transactionsController.findAll);
transactionsRoutes.patch("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, transactions_controller_1.transactionsController.update);
transactionsRoutes.delete("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, transactions_controller_1.transactionsController.delete);
//# sourceMappingURL=transactions.routes.js.map