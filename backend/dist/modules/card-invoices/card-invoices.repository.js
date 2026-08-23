"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardInvoicesRepository = exports.CardInvoicesRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class CardInvoicesRepository {
    async findOpenByCard(cardId, workspaceId, tx = prisma_1.prisma) {
        return tx.cardInvoice.findFirst({
            where: {
                cardId,
                workspaceId,
                status: "OPEN",
            },
            orderBy: {
                createdAt: "desc",
            },
        });
    }
    async findByCardAndReference(cardId, workspaceId, referenceMonth, referenceYear, tx = prisma_1.prisma) {
        return tx.cardInvoice.findFirst({
            where: {
                cardId,
                workspaceId,
                referenceMonth,
                referenceYear,
            },
        });
    }
    async create(data, tx = prisma_1.prisma) {
        return tx.cardInvoice.create({
            data,
        });
    }
    async increaseTotal(invoiceId, amount, tx = prisma_1.prisma) {
        return tx.cardInvoice.update({
            where: {
                id: invoiceId,
            },
            data: {
                totalAmount: {
                    increment: amount,
                },
            },
        });
    }
    async decreaseTotal(invoiceId, amount, tx = prisma_1.prisma) {
        return tx.cardInvoice.update({
            where: {
                id: invoiceId,
            },
            data: {
                totalAmount: {
                    decrement: amount,
                },
            },
        });
    }
    async findById(invoiceId, workspaceId, tx = prisma_1.prisma) {
        return tx.cardInvoice.findFirst({
            where: {
                id: invoiceId,
                workspaceId,
            },
            include: {
                card: true,
                installments: {
                    orderBy: {
                        installmentNumber: "asc",
                    },
                    include: {
                        transaction: true,
                    },
                },
            },
        });
    }
    async setTotal(invoiceId, amount, tx = prisma_1.prisma) {
        return tx.cardInvoice.update({
            where: {
                id: invoiceId,
            },
            data: {
                totalAmount: amount,
            },
        });
    }
    async updateDates(invoiceId, data, tx = prisma_1.prisma) {
        return tx.cardInvoice.update({
            where: {
                id: invoiceId,
            },
            data,
        });
    }
    async updateStatus(invoiceId, status, tx = prisma_1.prisma) {
        return tx.cardInvoice.update({
            where: {
                id: invoiceId,
            },
            data: {
                status,
            },
        });
    }
    async markAsPaid(invoiceId, tx = prisma_1.prisma) {
        return tx.cardInvoice.update({
            where: {
                id: invoiceId,
            },
            data: {
                status: "PAID",
                paidAt: new Date(),
            },
            include: {
                installments: {
                    orderBy: {
                        installmentNumber: "asc",
                    },
                    include: {
                        transaction: true,
                    },
                },
            },
        });
    }
    async findAllByCard(cardId, workspaceId, tx = prisma_1.prisma) {
        return tx.cardInvoice.findMany({
            where: {
                cardId,
                workspaceId,
            },
            include: {
                installments: {
                    orderBy: {
                        installmentNumber: "asc",
                    },
                    include: {
                        transaction: true,
                    },
                },
            },
            orderBy: [
                {
                    referenceYear: "desc",
                },
                {
                    referenceMonth: "desc",
                },
            ],
        });
    }
}
exports.CardInvoicesRepository = CardInvoicesRepository;
exports.cardInvoicesRepository = new CardInvoicesRepository();
//# sourceMappingURL=card-invoices.repository.js.map