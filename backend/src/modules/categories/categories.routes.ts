import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { categoriesController } from "./categories.controller";

const categoriesRoutes = Router();

categoriesRoutes.post("/", authMiddleware, workspaceMiddleware, categoriesController.create);
categoriesRoutes.get("/", authMiddleware, workspaceMiddleware, categoriesController.findAll);
categoriesRoutes.put("/:id", authMiddleware, workspaceMiddleware, categoriesController.update);

export { categoriesRoutes };
