import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { goalsController } from "./goals.controller";

const goalsRoutes = Router();

goalsRoutes.post("/", authMiddleware, workspaceMiddleware, goalsController.create);
goalsRoutes.get("/", authMiddleware, workspaceMiddleware, goalsController.findAll);
goalsRoutes.put("/:id", authMiddleware, workspaceMiddleware, goalsController.update);
goalsRoutes.delete("/:id", authMiddleware, workspaceMiddleware, goalsController.delete);

export { goalsRoutes };