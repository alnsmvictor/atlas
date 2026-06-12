"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.installmentsRepository = exports.InstallmentsRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class InstallmentsRepository {
    async createMany(data, tx = prisma_1.prisma) {
        return tx.installment.createMany({
            data,
        });
    }
    async findByTransaction(transactionId, workspaceId, tx = prisma_1.prisma) {
        return tx.installment.findMany({
            where: {
                transactionId,
                workspaceId,
            },
            orderBy: {
                installmentNumber: "asc",
            },
        });
    }
    async deleteByTransaction(transactionId, workspaceId, tx = prisma_1.prisma) {
        return tx.installment.deleteMany({
            where: {
                transactionId,
                workspaceId,
            },
        });
    }
}
exports.InstallmentsRepository = InstallmentsRepository;
exports.installmentsRepository = new InstallmentsRepository();
//# sourceMappingURL=installments.repository.js.map