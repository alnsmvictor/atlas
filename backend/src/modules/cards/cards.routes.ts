import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { cardsController } from "./cards.controller";

const cardsRoutes = Router();

cardsRoutes.post("/", authMiddleware, workspaceMiddleware, cardsController.create);
cardsRoutes.get("/", authMiddleware, workspaceMiddleware, cardsController.findAll);
cardsRoutes.put("/:id", authMiddleware, workspaceMiddleware, cardsController.update);
cardsRoutes.delete("/:id", authMiddleware, workspaceMiddleware, cardsController.delete);

export { cardsRoutes };