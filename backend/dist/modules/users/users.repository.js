"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.usersRepository = exports.UsersRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class UsersRepository {
    async findById(id, tx = prisma_1.prisma) {
        return tx.user.findUnique({
            where: {
                id,
            },
            select: {
                id: true,
                name: true,
                email: true,
                createdAt: true,
            },
        });
    }
    async findByEmail(email, tx = prisma_1.prisma) {
        return tx.user.findUnique({
            where: {
                email,
            },
            select: {
                id: true,
                email: true,
            },
        });
    }
    async update(id, data, tx = prisma_1.prisma) {
        return tx.user.update({
            where: {
                id,
            },
            data,
            select: {
                id: true,
                name: true,
                email: true,
                createdAt: true,
            },
        });
    }
    async delete(id, tx = prisma_1.prisma) {
        return tx.user.delete({
            where: {
                id,
            },
        });
    }
}
exports.UsersRepository = UsersRepository;
exports.usersRepository = new UsersRepository();
//# sourceMappingURL=users.repository.js.map