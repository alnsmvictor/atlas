"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.subscriptionsRoutes = void 0;
const express_1 = require("express");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const workspace_middleware_1 = require("../../middlewares/workspace.middleware");
const subscriptions_controller_1 = require("./subscriptions.controller");
const subscriptionsRoutes = (0, express_1.Router)();
exports.subscriptionsRoutes = subscriptionsRoutes;
subscriptionsRoutes.post("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, subscriptions_controller_1.subscriptionsController.create);
subscriptionsRoutes.get("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, subscriptions_controller_1.subscriptionsController.findAll);
subscriptionsRoutes.put("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, subscriptions_controller_1.subscriptionsController.update);
subscriptionsRoutes.delete("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, subscriptions_controller_1.subscriptionsController.delete);
//# sourceMappingURL=subscriptions.routes.js.map