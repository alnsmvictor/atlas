"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardInvoicesRoutes = void 0;
const express_1 = require("express");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const workspace_middleware_1 = require("../../middlewares/workspace.middleware");
const card_invoices_controller_1 = require("./card-invoices.controller");
const cardInvoicesRoutes = (0, express_1.Router)();
exports.cardInvoicesRoutes = cardInvoicesRoutes;
cardInvoicesRoutes.get("/cards/:cardId/invoices", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, card_invoices_controller_1.cardInvoicesController.findAllByCard);
cardInvoicesRoutes.post("/card-invoices/:invoiceId/pay", auth_middleware_1.authMiddleware, workspace_middleware_1.workspaceMiddleware, card_invoices_controller_1.cardInvoicesController.pay);
//# sourceMappingURL=card-invoices.routes.js.map