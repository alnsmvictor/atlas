"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.investmentsRepository = exports.InvestmentsRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class InvestmentsRepository {
    constructor() {
        this.investmentInclude = {
            account: true,
            contributions: {
                orderBy: {
                    referenceDate: "desc",
                },
            },
        };
    }
    async create(data, tx = prisma_1.prisma) {
        return tx.investment.create({
            data,
            include: this.investmentInclude,
        });
    }
    async findAllByWorkspace(workspaceId) {
        return prisma_1.prisma.investment.findMany({
            where: {
                workspaceId,
            },
            include: this.investmentInclude,
            orderBy: {
                createdAt: "desc",
            },
        });
    }
    async findById(id, workspaceId, tx = prisma_1.prisma) {
        return tx.investment.findFirst({
            where: {
                id,
                workspaceId,
            },
            include: this.investmentInclude,
        });
    }
    async update(id, data, tx = prisma_1.prisma) {
        return tx.investment.update({
            where: {
                id,
            },
            data,
            include: this.investmentInclude,
        });
    }
    async updateAmounts(id, data, tx = prisma_1.prisma) {
        return tx.investment.update({
            where: {
                id,
            },
            data,
            include: this.investmentInclude,
        });
    }
    async delete(id, tx = prisma_1.prisma) {
        return tx.investment.delete({
            where: {
                id,
            },
        });
    }
}
exports.InvestmentsRepository = InvestmentsRepository;
exports.investmentsRepository = new InvestmentsRepository();
//# sourceMappingURL=investments.repository.js.map