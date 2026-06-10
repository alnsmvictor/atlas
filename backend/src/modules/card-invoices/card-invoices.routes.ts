import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { cardInvoicesController } from "./card-invoices.controller";

const cardInvoicesRoutes = Router();

cardInvoicesRoutes.get(
  "/cards/:cardId/invoices",
  authMiddleware,
  workspaceMiddleware,
  cardInvoicesController.findAllByCard
);

export { cardInvoicesRoutes };