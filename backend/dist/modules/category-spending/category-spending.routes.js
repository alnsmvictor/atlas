"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.categorySpendingRoutes = void 0;
const express_1 = require("express");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const workspace_middleware_1 = require("../../middlewares/workspace.middleware");
const category_spending_controller_1 = require("./category-spending.controller");
const categorySpendingRoutes = (0, express_1.Router)();
exports.categorySpendingRoutes = categorySpendingRoutes;
categorySpendingRoutes.post("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, category_spending_controller_1.categorySpendingController.create);
categorySpendingRoutes.get("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, category_spending_controller_1.categorySpendingController.findByPeriod);
categorySpendingRoutes.put("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, category_spending_controller_1.categorySpendingController.update);
categorySpendingRoutes.delete("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, category_spending_controller_1.categorySpendingController.delete);
categorySpendingRoutes.get("/:planId/categories/:categoryId", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, category_spending_controller_1.categorySpendingController.getCategoryDetails);
//# sourceMappingURL=category-spending.routes.js.map