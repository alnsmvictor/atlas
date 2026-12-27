import { Router } from "express";
import { accessLimiter, loginLimiter, recoveryLimiter } from "../../middlewares/rate-limit.middleware";
import { authController } from "./auth.controller";

const authRoutes = Router();

authRoutes.post("/register", accessLimiter, authController.register);

authRoutes.post("/login", accessLimiter, loginLimiter, authController.login);

authRoutes.post("/forgot-password", accessLimiter, recoveryLimiter, authController.forgotPassword);

authRoutes.post("/reset-password", accessLimiter, authController.resetPassword);

authRoutes.post("/refresh", authController.refresh);

authRoutes.post("/logout", authController.logout);

export { authRoutes };
