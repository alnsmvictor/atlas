import { Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { subscriptionsController } from "./subscriptions.controller";

const subscriptionsRoutes = Router();

subscriptionsRoutes.post("/", authMiddleware, workspaceMiddleware, subscriptionsController.create);
subscriptionsRoutes.get("/", authMiddleware, workspaceMiddleware, subscriptionsController.findAll);
subscriptionsRoutes.put("/:id", authMiddleware, workspaceMiddleware, subscriptionsController.update);
subscriptionsRoutes.delete("/:id", authMiddleware, workspaceMiddleware, subscriptionsController.delete);

export { subscriptionsRoutes };
