import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { transactionsController } from "./transactions.controller";

const transactionsRoutes = Router();

transactionsRoutes.post("/", authMiddleware, workspaceMiddleware, transactionsController.create);
transactionsRoutes.get("/", authMiddleware, workspaceMiddleware, transactionsController.findAll);

export { transactionsRoutes };