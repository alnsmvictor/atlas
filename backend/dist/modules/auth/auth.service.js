"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authService = exports.AuthService = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const AppError_1 = require("../../shared/errors/AppError");
const auth_repository_1 = require("./auth.repository");
class AuthService {
    async register(data) {
        const userAlreadyExists = await auth_repository_1.authRepository.findByEmail(data.email);
        if (userAlreadyExists) {
            throw new AppError_1.AppError("Email já cadastrado", 400);
        }
        const passwordHash = await bcrypt_1.default.hash(data.password, 10);
        const user = await auth_repository_1.authRepository.createUser({
            name: data.name,
            email: data.email,
            passwordHash,
        });
        return user;
    }
}
exports.AuthService = AuthService;
exports.authService = new AuthService();
//# sourceMappingURL=auth.service.js.map