"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.investmentContributionsRepository = exports.InvestmentContributionsRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class InvestmentContributionsRepository {
    async create(data, tx = prisma_1.prisma) {
        return tx.investmentContribution.create({
            data,
        });
    }
    async findAllByInvestment(investmentId, workspaceId, tx = prisma_1.prisma) {
        return tx.investmentContribution.findMany({
            where: {
                investmentId,
                workspaceId,
            },
            orderBy: {
                referenceDate: "desc",
            },
        });
    }
    async deleteByInvestment(investmentId, tx = prisma_1.prisma) {
        return tx.investmentContribution.deleteMany({
            where: {
                investmentId,
            },
        });
    }
}
exports.InvestmentContributionsRepository = InvestmentContributionsRepository;
exports.investmentContributionsRepository = new InvestmentContributionsRepository();
//# sourceMappingURL=investment-contributions.repository.js.map