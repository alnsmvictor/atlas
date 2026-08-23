"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.accountsRepository = exports.AccountsRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class AccountsRepository {
    async create(data, tx = prisma_1.prisma) {
        return tx.account.create({
            data,
        });
    }
    async findAllByWorkspace(workspaceId) {
        return prisma_1.prisma.account.findMany({
            where: {
                workspaceId,
                isActive: true,
            },
            orderBy: {
                createdAt: "desc",
            },
        });
    }
    async findById(id, workspaceId, tx = prisma_1.prisma) {
        return tx.account.findFirst({
            where: {
                id,
                workspaceId,
                isActive: true,
            },
        });
    }
    async update(id, data, tx = prisma_1.prisma) {
        return tx.account.update({
            where: {
                id,
            },
            data,
        });
    }
    async deactivate(id) {
        return prisma_1.prisma.account.update({
            where: {
                id,
            },
            data: {
                isActive: false,
            },
        });
    }
    async increaseBalance(accountId, amount, tx = prisma_1.prisma) {
        return tx.account.update({
            where: {
                id: accountId,
            },
            data: {
                currentBalance: {
                    increment: amount,
                },
            },
        });
    }
    async decreaseBalance(accountId, amount, tx = prisma_1.prisma) {
        return tx.account.update({
            where: {
                id: accountId,
            },
            data: {
                currentBalance: {
                    decrement: amount,
                },
            },
        });
    }
}
exports.AccountsRepository = AccountsRepository;
exports.accountsRepository = new AccountsRepository();
//# sourceMappingURL=accounts.repository.js.map