"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardsRoutes = void 0;
const express_1 = require("express");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const workspace_middleware_1 = require("../../middlewares/workspace.middleware");
const cards_controller_1 = require("./cards.controller");
const cardsRoutes = (0, express_1.Router)();
exports.cardsRoutes = cardsRoutes;
cardsRoutes.post("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, cards_controller_1.cardsController.create);
cardsRoutes.get("/", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, cards_controller_1.cardsController.findAll);
cardsRoutes.put("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, cards_controller_1.cardsController.update);
cardsRoutes.delete("/:id", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, cards_controller_1.cardsController.delete);
//# sourceMappingURL=cards.routes.js.map