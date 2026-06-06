import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { accountsController } from "./accounts.controller";

const accountsRoutes = Router();

accountsRoutes.post("/", authMiddleware, workspaceMiddleware, accountsController.create);
accountsRoutes.get("/", authMiddleware, workspaceMiddleware, accountsController.findAll);
accountsRoutes.get("/:id", authMiddleware, workspaceMiddleware, accountsController.findById);

export { accountsRoutes };