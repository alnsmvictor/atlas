"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.usersService = exports.UsersService = void 0;
const AppError_1 = require("../../shared/errors/AppError");
const users_repository_1 = require("./users.repository");
class UsersService {
    async me(userId) {
        const user = await users_repository_1.usersRepository.findById(userId);
        if (!user) {
            throw new AppError_1.AppError("Usuário não encontrado", 404);
        }
        return user;
    }
}
exports.UsersService = UsersService;
exports.usersService = new UsersService();
//# sourceMappingURL=users.service.js.map