import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { transactionsController } from "./transactions.controller";

const transactionsRoutes = Router();

transactionsRoutes.post("/", authMiddleware, workspaceMiddleware, transactionsController.create);
transactionsRoutes.get("/", authMiddleware, workspaceMiddleware, transactionsController.findAll);
transactionsRoutes.patch("/:id", authMiddleware, workspaceMiddleware, transactionsController.update);
transactionsRoutes.delete("/:id", authMiddleware, workspaceMiddleware, transactionsController.delete);

export { transactionsRoutes };
