"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardsRepository = exports.CardsRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class CardsRepository {
    async create(data, tx = prisma_1.prisma) {
        return tx.card.create({ data });
    }
    async findAllByWorkspace(workspaceId) {
        return prisma_1.prisma.card.findMany({
            where: {
                workspaceId,
                status: {
                    not: "INACTIVE",
                },
            },
            orderBy: { createdAt: "desc" },
            include: {
                account: true,
                invoices: {
                    where: { status: "OPEN" },
                    take: 1,
                    orderBy: { createdAt: "desc" },
                },
            },
        });
    }
    async findById(id, workspaceId, tx = prisma_1.prisma) {
        return tx.card.findFirst({
            where: { id, workspaceId },
            include: {
                account: true,
                invoices: {
                    where: { status: "OPEN" },
                    take: 1,
                    orderBy: { createdAt: "desc" },
                },
            },
        });
    }
    async update(id, data, tx = prisma_1.prisma) {
        return tx.card.update({
            where: { id },
            data,
            include: {
                account: true,
                invoices: {
                    where: { status: "OPEN" },
                    take: 1,
                    orderBy: { createdAt: "desc" },
                },
            },
        });
    }
    async delete(id, tx = prisma_1.prisma) {
        return tx.card.update({
            where: { id },
            data: {
                status: "INACTIVE",
            },
        });
    }
    async increaseUsedLimit(cardId, amount, tx = prisma_1.prisma) {
        return tx.card.update({
            where: { id: cardId },
            data: {
                usedLimit: {
                    increment: amount,
                },
            },
        });
    }
    async decreaseUsedLimit(cardId, amount, tx = prisma_1.prisma) {
        return tx.card.update({
            where: { id: cardId },
            data: {
                usedLimit: {
                    decrement: amount,
                },
            },
        });
    }
}
exports.CardsRepository = CardsRepository;
exports.cardsRepository = new CardsRepository();
//# sourceMappingURL=cards.repository.js.map