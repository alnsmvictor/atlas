"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = void 0;
const express_1 = require("express");
const auth_controller_1 = require("./auth.controller");
const authRoutes = (0, express_1.Router)();
exports.authRoutes = authRoutes;
authRoutes.post("/register", auth_controller_1.authController.register);
authRoutes.post("/login", auth_controller_1.authController.login);
authRoutes.post("/refresh", auth_controller_1.authController.refresh);
//# sourceMappingURL=auth.routes.js.map