"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.usersRoutes = void 0;
const express_1 = require("express");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const users_controller_1 = require("./users.controller");
const usersRoutes = (0, express_1.Router)();
exports.usersRoutes = usersRoutes;
usersRoutes.get("/me", auth_middleware_1.authMiddleware, users_controller_1.usersController.me);
usersRoutes.put("/me", auth_middleware_1.authMiddleware, users_controller_1.usersController.updateProfile);
usersRoutes.delete("/me", auth_middleware_1.authMiddleware, users_controller_1.usersController.deleteAccount);
//# sourceMappingURL=users.routes.js.map