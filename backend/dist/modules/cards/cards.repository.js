"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardsRepository = exports.CardsRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class CardsRepository {
    constructor() {
        this.cardInclude = {
            account: true,
            invoices: {
                where: { status: "OPEN" },
                take: 1,
                orderBy: { closingDate: "asc" },
            },
        };
    }
    withCurrentInvoice(card) {
        return {
            ...card,
            currentInvoice: card.invoices?.[0] ?? null,
        };
    }
    async create(data, tx = prisma_1.prisma) {
        return tx.card.create({ data });
    }
    async findAllByWorkspace(workspaceId, tx = prisma_1.prisma) {
        const cards = await tx.card.findMany({
            where: {
                workspaceId,
                status: {
                    not: "INACTIVE",
                },
            },
            orderBy: { createdAt: "desc" },
            include: this.cardInclude,
        });
        return cards.map((card) => this.withCurrentInvoice(card));
    }
    async findById(id, workspaceId, tx = prisma_1.prisma) {
        const card = await tx.card.findFirst({
            where: { id, workspaceId },
            include: this.cardInclude,
        });
        return card ? this.withCurrentInvoice(card) : null;
    }
    async update(id, data, tx = prisma_1.prisma) {
        const card = await tx.card.update({
            where: { id },
            data,
            include: this.cardInclude,
        });
        return this.withCurrentInvoice(card);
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