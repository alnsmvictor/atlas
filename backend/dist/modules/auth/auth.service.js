"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authService = exports.AuthService = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const AppError_1 = require("../../shared/errors/AppError");
const auth_repository_1 = require("./auth.repository");
const jwt_1 = require("../../shared/utils/jwt");
const workspaces_repository_1 = require("../workspaces/workspaces.repository");
const prisma_1 = require("../../shared/database/prisma");
class AuthService {
    async register(data) {
        const userAlreadyExists = await auth_repository_1.authRepository.findByEmail(data.email);
        if (userAlreadyExists) {
            throw new AppError_1.AppError("Email já cadastrado", 409);
        }
        const passwordHash = await bcrypt_1.default.hash(data.password, 10);
        const user = await prisma_1.prisma.$transaction(async (tx) => {
            const user = await auth_repository_1.authRepository.createUser({
                name: data.name,
                email: data.email,
                passwordHash,
            }, tx);
            const workspace = await workspaces_repository_1.workspacesRepository.createWorkspace({
                ownerId: user.id,
                name: "Meu Financeiro",
                type: "PERSONAL",
            }, tx);
            await workspaces_repository_1.workspacesRepository.createMember({
                workspaceId: workspace.id,
                userId: user.id,
                role: "OWNER",
            }, tx);
            return user;
        });
        return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
    }
    async login(data) {
        const user = await auth_repository_1.authRepository.findByEmail(data.email);
        if (!user) {
            throw new AppError_1.AppError("Email ou senha inválidos", 401);
        }
        const passwordMatches = await bcrypt_1.default.compare(data.password, user.passwordHash);
        if (!passwordMatches) {
            throw new AppError_1.AppError("Email ou senha inválidos", 401);
        }
        const accessToken = (0, jwt_1.generateAccessToken)(user.id);
        const refreshToken = (0, jwt_1.generateRefreshToken)(user.id);
        return {
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
            },
            accessToken,
            refreshToken,
        };
    }
    async refresh(data) {
        try {
            const decoded = (0, jwt_1.verifyRefreshToken)(data.refreshToken);
            return {
                accessToken: (0, jwt_1.generateAccessToken)(decoded.sub),
                refreshToken: (0, jwt_1.generateRefreshToken)(decoded.sub),
            };
        }
        catch {
            throw new AppError_1.AppError("Sessao expirada", 401);
        }
    }
}
exports.AuthService = AuthService;
exports.authService = new AuthService();
//# sourceMappingURL=auth.service.js.map