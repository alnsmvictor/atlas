"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dashboardRepository = exports.DashboardRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class DashboardRepository {
    async getAccountsBalance(workspaceId) {
        return prisma_1.prisma.account.aggregate({
            where: {
                workspaceId,
                isActive: true,
            },
            _sum: {
                currentBalance: true,
            },
            _count: {
                id: true,
            },
        });
    }
    async getTransactionsSummary(workspaceId) {
        return prisma_1.prisma.transaction.groupBy({
            by: ["type"],
            where: {
                workspaceId,
                status: "PAID",
            },
            _sum: {
                amount: true,
            },
            _count: {
                id: true,
            },
        });
    }
    async getExpensesByCategory(workspaceId) {
        return prisma_1.prisma.transaction.groupBy({
            by: ["categoryId"],
            where: {
                workspaceId,
                type: "EXPENSE",
                status: "PAID",
                categoryId: {
                    not: null,
                },
            },
            _sum: {
                amount: true,
            },
            _count: {
                id: true,
            },
        });
    }
    async getCategoriesByIds(ids) {
        return prisma_1.prisma.category.findMany({
            where: {
                id: {
                    in: ids,
                },
            },
        });
    }
    async getRecentTransactions(workspaceId) {
        return prisma_1.prisma.transaction.findMany({
            where: {
                workspaceId,
                status: "PAID",
            },
            orderBy: {
                transactionDate: "desc",
            },
            take: 5,
            include: {
                category: true,
                sourceAccount: true,
                destinationAccount: true,
                card: true,
                installments: {
                    take: 1,
                    orderBy: {
                        installmentNumber: "asc",
                    },
                },
            },
        });
    }
    async getBalancesByAccount(workspaceId) {
        return prisma_1.prisma.account.findMany({
            where: {
                workspaceId,
                isActive: true,
            },
            select: {
                id: true,
                name: true,
                institution: true,
                type: true,
                currentBalance: true,
                color: true,
                icon: true,
            },
            orderBy: {
                currentBalance: "desc",
            },
        });
    }
    async getMonthlyCashFlow(workspaceId) {
        return prisma_1.prisma.transaction.findMany({
            where: {
                workspaceId,
                status: "PAID",
                type: {
                    in: ["INCOME", "EXPENSE"],
                },
            },
            select: {
                type: true,
                amount: true,
                transactionDate: true,
            },
            orderBy: {
                transactionDate: "asc",
            },
        });
    }
    async getProjectedCardExpensesByDueDate(workspaceId, startDate, endDate) {
        return prisma_1.prisma.cardInvoice.aggregate({
            where: {
                workspaceId,
                status: {
                    in: ["OPEN", "CLOSED"],
                },
                dueDate: {
                    gte: startDate,
                    lt: endDate,
                },
            },
            _sum: {
                totalAmount: true,
            },
        });
    }
}
exports.DashboardRepository = DashboardRepository;
exports.dashboardRepository = new DashboardRepository();
//# sourceMappingURL=dashboard.repository.js.map