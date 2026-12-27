import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { workspaceMiddleware } from "../../middlewares/workspace.middleware";
import { shoppingListsController } from "./shopping-lists.controller";

const shoppingListsRoutes = Router();

shoppingListsRoutes.use(authMiddleware, workspaceMiddleware);

shoppingListsRoutes.get("/", shoppingListsController.findAll);
shoppingListsRoutes.post("/", shoppingListsController.create);
shoppingListsRoutes.put("/:id", shoppingListsController.update);
shoppingListsRoutes.delete("/:id", shoppingListsController.delete);
shoppingListsRoutes.post("/:id/items", shoppingListsController.addItem);
shoppingListsRoutes.patch("/:id/items/:itemId", shoppingListsController.updateItem);
shoppingListsRoutes.delete("/:id/items/:itemId", shoppingListsController.deleteItem);
shoppingListsRoutes.post("/:id/checkout", shoppingListsController.checkout);

export { shoppingListsRoutes };
