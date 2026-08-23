import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { investmentsController } from "./investments.controller";

const investmentsRoutes = Router();

investmentsRoutes.post("/", authMiddleware, workspaceMiddleware, investmentsController.create);
investmentsRoutes.get("/", authMiddleware, workspaceMiddleware, investmentsController.findAll);
investmentsRoutes.get("/summary", authMiddleware, workspaceMiddleware, investmentsController.getSummary);
investmentsRoutes.get("/distribution", authMiddleware, workspaceMiddleware, investmentsController.getDistribution);
investmentsRoutes.get("/:id", authMiddleware, workspaceMiddleware, investmentsController.findById);
investmentsRoutes.put("/:id", authMiddleware, workspaceMiddleware, investmentsController.update);
investmentsRoutes.delete("/:id", authMiddleware, workspaceMiddleware, investmentsController.delete);
investmentsRoutes.post("/:id/contributions", authMiddleware, workspaceMiddleware, investmentsController.addContribution);
investmentsRoutes.get("/:id/contributions", authMiddleware, workspaceMiddleware, investmentsController.getContributions);
investmentsRoutes.post("/:id/withdrawals", authMiddleware, workspaceMiddleware, investmentsController.withdraw);
investmentsRoutes.patch("/:id/value", authMiddleware, workspaceMiddleware, investmentsController.updateValue);

export { investmentsRoutes };
