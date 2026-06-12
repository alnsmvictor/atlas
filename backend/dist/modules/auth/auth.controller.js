"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authController = exports.AuthController = void 0;
const auth_schemas_1 = require("./auth.schemas");
const auth_service_1 = require("./auth.service");
class AuthController {
    async register(req, res) {
        const data = auth_schemas_1.registerSchema.parse(req.body);
        const user = await auth_service_1.authService.register(data);
        return res.status(201).json(user);
    }
    async login(req, res) {
        const data = auth_schemas_1.loginSchema.parse(req.body);
        const result = await auth_service_1.authService.login(data);
        return res.status(200).json(result);
    }
    async refresh(req, res) {
        const data = auth_schemas_1.refreshTokenSchema.parse(req.body);
        const result = await auth_service_1.authService.refresh(data);
        return res.status(200).json(result);
    }
}
exports.AuthController = AuthController;
exports.authController = new AuthController();
//# sourceMappingURL=auth.controller.js.map