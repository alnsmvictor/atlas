import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { categorySpendingController } from "./category-spending.controller";

const categorySpendingRoutes = Router();

categorySpendingRoutes.post("/", authMiddleware, workspaceMiddleware, categorySpendingController.create);
categorySpendingRoutes.get("/", authMiddleware, workspaceMiddleware, categorySpendingController.findByPeriod);
categorySpendingRoutes.put("/:id", authMiddleware, workspaceMiddleware, categorySpendingController.update);
categorySpendingRoutes.delete("/:id", authMiddleware, workspaceMiddleware, categorySpendingController.delete);
categorySpendingRoutes.get(
  "/:planId/categories/:categoryId",
  authMiddleware,
  workspaceMiddleware,
  categorySpendingController.getCategoryDetails
);

export { categorySpendingRoutes };
