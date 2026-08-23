import { Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { usersController } from "./users.controller";

const usersRoutes = Router();

usersRoutes.get("/me", authMiddleware, usersController.me);
usersRoutes.put("/me", authMiddleware, usersController.updateProfile);
usersRoutes.delete("/me", authMiddleware, usersController.deleteAccount);

export { usersRoutes };
