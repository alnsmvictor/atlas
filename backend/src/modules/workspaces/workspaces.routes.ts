import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspacesController } from "./workspaces.controller";

const workspacesRoutes = Router();

workspacesRoutes.get("/", authMiddleware, workspacesController.findAll);

export { workspacesRoutes };