"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRepository = exports.AuthRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class AuthRepository {
    async findByEmail(email) {
        return prisma_1.prisma.user.findUnique({
            where: {
                email,
            },
        });
    }
    async createUser(data, tx = prisma_1.prisma) {
        return tx.user.create({
            data,
        });
    }
}
exports.AuthRepository = AuthRepository;
exports.authRepository = new AuthRepository();
//# sourceMappingURL=auth.repository.js.map