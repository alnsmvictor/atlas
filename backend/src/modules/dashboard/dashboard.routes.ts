import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { dashboardController } from "./dashboard.controller";

const dashboardRoutes = Router();

dashboardRoutes.get("/summary", authMiddleware, workspaceMiddleware, dashboardController.summary);
dashboardRoutes.get("/overview", authMiddleware, workspaceMiddleware, dashboardController.overview);

export { dashboardRoutes };