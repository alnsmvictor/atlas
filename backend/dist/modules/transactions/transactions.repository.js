"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.transactionsRepository = exports.TransactionsRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class TransactionsRepository {
    async create(data, tx = prisma_1.prisma) {
        return tx.transaction.create({
            data,
        });
    }
    async findAllByWorkspace(workspaceId) {
        return prisma_1.prisma.transaction.findMany({
            where: {
                workspaceId,
            },
            orderBy: {
                transactionDate: "desc",
            },
        });
    }
    async findById(id, workspaceId) {
        return prisma_1.prisma.transaction.findFirst({
            where: {
                id,
                workspaceId,
            },
        });
    }
    async update(id, data, tx = prisma_1.prisma) {
        return tx.transaction.update({
            where: {
                id,
            },
            data,
        });
    }
    async delete(id, tx = prisma_1.prisma) {
        return tx.transaction.delete({
            where: {
                id,
            },
        });
    }
}
exports.TransactionsRepository = TransactionsRepository;
exports.transactionsRepository = new TransactionsRepository();
//# sourceMappingURL=transactions.repository.js.map