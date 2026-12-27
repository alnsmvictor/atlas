import { Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { passwordCheckLimiter } from "../../middlewares/rate-limit.middleware";
import { usersController } from "./users.controller";

const usersRoutes = Router();

usersRoutes.get("/me", authMiddleware, usersController.me);
usersRoutes.put("/me", authMiddleware, passwordCheckLimiter, usersController.updateProfile);
usersRoutes.put("/me/password", authMiddleware, passwordCheckLimiter, usersController.changePassword);
usersRoutes.delete("/me", authMiddleware, passwordCheckLimiter, usersController.deleteAccount);

export { usersRoutes };
