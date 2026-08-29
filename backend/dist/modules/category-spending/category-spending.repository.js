"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.categorySpendingRepository = exports.CategorySpendingRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class CategorySpendingRepository {
    constructor() {
        this.planInclude = {
            items: {
                include: {
                    category: true,
                },
                orderBy: {
                    createdAt: "asc",
                },
            },
        };
    }
    async create(data, tx = prisma_1.prisma) {
        return tx.categorySpendingPlan.create({
            data,
            include: this.planInclude,
        });
    }
    async findByPeriod(workspaceId, referenceMonth, referenceYear) {
        return prisma_1.prisma.categorySpendingPlan.findFirst({
            where: {
                workspaceId,
                referenceMonth,
                referenceYear,
            },
            include: this.planInclude,
        });
    }
    async findById(id, workspaceId, tx = prisma_1.prisma) {
        return tx.categorySpendingPlan.findFirst({
            where: {
                id,
                workspaceId,
            },
            include: this.planInclude,
        });
    }
    async update(id, data, tx = prisma_1.prisma) {
        return tx.categorySpendingPlan.update({
            where: {
                id,
            },
            data,
            include: this.planInclude,
        });
    }
    async delete(id, tx = prisma_1.prisma) {
        return tx.categorySpendingPlan.delete({
            where: {
                id,
            },
        });
    }
    async replaceItems(planId, items, tx = prisma_1.prisma) {
        await tx.categorySpendingPlanItem.deleteMany({
            where: {
                planId,
            },
        });
        await tx.categorySpendingPlanItem.createMany({
            data: items.map((item) => ({
                planId,
                categoryId: item.categoryId,
                percentage: item.percentage,
            })),
        });
    }
    async findExpenseCategories(workspaceId, categoryIds, tx = prisma_1.prisma) {
        return tx.category.findMany({
            where: {
                id: {
                    in: categoryIds,
                },
                workspaceId,
                type: "EXPENSE",
            },
            select: {
                id: true,
            },
        });
    }
    async findExpenseTransactionsByCategories(workspaceId, categoryIds, startDate, endDate) {
        return prisma_1.prisma.transaction.findMany({
            where: {
                workspaceId,
                type: "EXPENSE",
                status: {
                    not: "CANCELED",
                },
                kind: {
                    in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
                },
                categoryId: {
                    in: categoryIds,
                },
                sourceAccountId: {
                    not: null,
                },
                cardId: null,
                transactionDate: {
                    gte: startDate,
                    lt: endDate,
                },
            },
            select: {
                id: true,
                categoryId: true,
                amount: true,
                description: true,
                transactionDate: true,
                type: true,
                status: true,
                kind: true,
                card: true,
                sourceAccount: true,
                destinationAccount: true,
            },
            orderBy: {
                transactionDate: "desc",
            },
        });
    }
    async findCardExpenseTransactions(workspaceId, startDate, endDate) {
        return prisma_1.prisma.transaction.findMany({
            where: {
                workspaceId,
                type: "EXPENSE",
                status: {
                    not: "CANCELED",
                },
                kind: {
                    in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
                },
                cardId: {
                    not: null,
                },
                installments: {
                    none: {},
                },
                transactionDate: {
                    gte: startDate,
                    lt: endDate,
                },
                card: {
                    status: {
                        not: "INACTIVE",
                    },
                },
            },
            select: {
                id: true,
                categoryId: true,
                amount: true,
                description: true,
                transactionDate: true,
                type: true,
                status: true,
                kind: true,
                card: true,
                sourceAccount: true,
                destinationAccount: true,
            },
            orderBy: {
                transactionDate: "desc",
            },
        });
    }
    async findCardInvoicesForPeriod(workspaceId, referenceMonth, referenceYear) {
        return prisma_1.prisma.cardInvoice.findMany({
            where: {
                workspaceId,
                referenceMonth,
                referenceYear,
                card: {
                    status: {
                        not: "INACTIVE",
                    },
                },
            },
            select: {
                id: true,
                totalAmount: true,
                dueDate: true,
                referenceMonth: true,
                referenceYear: true,
                card: {
                    select: {
                        id: true,
                        name: true,
                        institution: true,
                    },
                },
            },
            orderBy: {
                dueDate: "desc",
            },
        });
    }
    async findCurrentCardInvoices(workspaceId) {
        const cards = await prisma_1.prisma.card.findMany({
            where: {
                workspaceId,
                status: {
                    not: "INACTIVE",
                },
            },
            select: {
                invoices: {
                    where: {
                        status: {
                            in: ["OPEN", "CLOSED", "OVERDUE"],
                        },
                        totalAmount: {
                            gt: 0,
                        },
                    },
                    select: {
                        id: true,
                        totalAmount: true,
                        dueDate: true,
                        referenceMonth: true,
                        referenceYear: true,
                        card: {
                            select: {
                                id: true,
                                name: true,
                                institution: true,
                            },
                        },
                    },
                    orderBy: {
                        closingDate: "asc",
                    },
                    take: 1,
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        });
        return cards.flatMap((card) => card.invoices);
    }
    async findTransferTransactions(workspaceId, startDate, endDate) {
        return prisma_1.prisma.transaction.findMany({
            where: {
                workspaceId,
                type: "TRANSFER",
                status: {
                    not: "CANCELED",
                },
                kind: "STANDARD",
                sourceAccountId: {
                    not: null,
                },
                destinationAccountId: {
                    not: null,
                },
                transactionDate: {
                    gte: startDate,
                    lt: endDate,
                },
            },
            select: {
                id: true,
                categoryId: true,
                amount: true,
                description: true,
                transactionDate: true,
                type: true,
                status: true,
                kind: true,
                card: true,
                sourceAccount: true,
                destinationAccount: true,
            },
            orderBy: {
                transactionDate: "desc",
            },
        });
    }
    async findCardInstallmentsByCategories(workspaceId, categoryIds, referenceMonth, referenceYear) {
        return prisma_1.prisma.installment.findMany({
            where: {
                workspaceId,
                invoice: {
                    referenceMonth,
                    referenceYear,
                    card: {
                        status: {
                            not: "INACTIVE",
                        },
                    },
                },
                transaction: {
                    workspaceId,
                    type: "EXPENSE",
                    status: {
                        not: "CANCELED",
                    },
                    kind: {
                        in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
                    },
                    cardId: {
                        not: null,
                    },
                    categoryId: {
                        in: categoryIds,
                    },
                },
            },
            select: {
                amount: true,
                transaction: {
                    select: {
                        id: true,
                        categoryId: true,
                        amount: true,
                        description: true,
                        transactionDate: true,
                        type: true,
                        status: true,
                        kind: true,
                        card: true,
                        sourceAccount: true,
                        destinationAccount: true,
                    },
                },
            },
            orderBy: {
                transaction: {
                    transactionDate: "desc",
                },
            },
        });
    }
    async findCardInstallments(workspaceId, referenceMonth, referenceYear) {
        return prisma_1.prisma.installment.findMany({
            where: {
                workspaceId,
                invoice: {
                    referenceMonth,
                    referenceYear,
                    card: {
                        status: {
                            not: "INACTIVE",
                        },
                    },
                },
                transaction: {
                    workspaceId,
                    type: "EXPENSE",
                    status: {
                        not: "CANCELED",
                    },
                    kind: {
                        in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
                    },
                    cardId: {
                        not: null,
                    },
                },
            },
            select: {
                amount: true,
                transaction: {
                    select: {
                        id: true,
                        categoryId: true,
                        amount: true,
                        description: true,
                        transactionDate: true,
                        type: true,
                        status: true,
                        kind: true,
                        card: true,
                        sourceAccount: true,
                        destinationAccount: true,
                    },
                },
            },
            orderBy: {
                transaction: {
                    transactionDate: "desc",
                },
            },
        });
    }
    async findUnplannedExpenseTransactions(workspaceId, excludedCategoryIds, startDate, endDate) {
        return prisma_1.prisma.transaction.findMany({
            where: {
                workspaceId,
                type: "EXPENSE",
                status: {
                    not: "CANCELED",
                },
                kind: {
                    in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
                },
                OR: [
                    {
                        categoryId: null,
                    },
                    {
                        categoryId: {
                            notIn: excludedCategoryIds,
                        },
                    },
                ],
                cardId: null,
                sourceAccountId: {
                    not: null,
                },
                transactionDate: {
                    gte: startDate,
                    lt: endDate,
                },
            },
            select: {
                amount: true,
            },
        });
    }
    async findUnplannedCardInstallments(workspaceId, excludedCategoryIds, referenceMonth, referenceYear) {
        return prisma_1.prisma.installment.findMany({
            where: {
                workspaceId,
                invoice: {
                    referenceMonth,
                    referenceYear,
                    card: {
                        status: {
                            not: "INACTIVE",
                        },
                    },
                },
                transaction: {
                    workspaceId,
                    type: "EXPENSE",
                    status: {
                        not: "CANCELED",
                    },
                    kind: {
                        in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
                    },
                    cardId: {
                        not: null,
                    },
                    OR: [
                        {
                            categoryId: null,
                        },
                        {
                            categoryId: {
                                notIn: excludedCategoryIds,
                            },
                        },
                    ],
                },
            },
            select: {
                amount: true,
            },
        });
    }
}
exports.CategorySpendingRepository = CategorySpendingRepository;
exports.categorySpendingRepository = new CategorySpendingRepository();
//# sourceMappingURL=category-spending.repository.js.map