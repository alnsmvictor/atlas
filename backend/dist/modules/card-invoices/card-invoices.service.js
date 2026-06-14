"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardInvoicesService = exports.CardInvoicesService = void 0;
const prisma_1 = require("../../shared/database/prisma");
const AppError_1 = require("../../shared/errors/AppError");
const accounts_repository_1 = require("../accounts/accounts.repository");
const cards_repository_1 = require("../cards/cards.repository");
const card_invoices_repository_1 = require("./card-invoices.repository");
const PRISMA_TRANSACTION_OPTIONS = {
    maxWait: 10000,
    timeout: 30000,
};
class CardInvoicesService {
    async getOrCreateOpenInvoice(cardId, workspaceId, tx = prisma_1.prisma) {
        const today = new Date();
        return this.getOrCreateInvoiceForReference(cardId, workspaceId, today.getMonth() + 1, today.getFullYear(), tx);
    }
    async getOrCreateInvoiceForReference(cardId, workspaceId, referenceMonth, referenceYear, tx = prisma_1.prisma) {
        const card = await cards_repository_1.cardsRepository.findById(cardId, workspaceId, tx);
        if (!card) {
            throw new AppError_1.AppError("Cartão não encontrado", 404);
        }
        const invoice = await card_invoices_repository_1.cardInvoicesRepository.findByCardAndReference(cardId, workspaceId, referenceMonth, referenceYear, tx);
        if (invoice) {
            return invoice;
        }
        const closingDate = new Date(referenceYear, referenceMonth - 1, card.closingDay);
        const dueDate = new Date(referenceYear, referenceMonth - 1, card.dueDay);
        return card_invoices_repository_1.cardInvoicesRepository.create({
            workspaceId,
            cardId,
            referenceMonth,
            referenceYear,
            closingDate,
            dueDate,
            totalAmount: 0,
        }, tx);
    }
    async increaseOpenInvoice(cardId, workspaceId, amount) {
        const invoice = await this.getOrCreateOpenInvoice(cardId, workspaceId);
        return card_invoices_repository_1.cardInvoicesRepository.increaseTotal(invoice.id, amount);
    }
    async decreaseOpenInvoice(cardId, workspaceId, amount) {
        const invoice = await this.getOrCreateOpenInvoice(cardId, workspaceId);
        return card_invoices_repository_1.cardInvoicesRepository.decreaseTotal(invoice.id, amount);
    }
    async findAllByCard(cardId, workspaceId, tx = prisma_1.prisma) {
        const card = await cards_repository_1.cardsRepository.findById(cardId, workspaceId, tx);
        if (!card) {
            throw new AppError_1.AppError("Cartão não encontrado", 404);
        }
        return card_invoices_repository_1.cardInvoicesRepository.findAllByCard(cardId, workspaceId);
    }
    async pay(invoiceId, workspaceId, accountId) {
        const invoice = await card_invoices_repository_1.cardInvoicesRepository.findById(invoiceId, workspaceId);
        if (!invoice) {
            throw new AppError_1.AppError("Fatura não encontrada", 404);
        }
        if (invoice.status === "PAID") {
            throw new AppError_1.AppError("Fatura já foi paga", 400);
        }
        const account = await accounts_repository_1.accountsRepository.findById(accountId, workspaceId);
        if (!account) {
            throw new AppError_1.AppError("Conta de pagamento não encontrada", 404);
        }
        const amount = Number(invoice.totalAmount);
        return prisma_1.prisma.$transaction(async (tx) => {
            if (amount > 0) {
                await accounts_repository_1.accountsRepository.decreaseBalance(accountId, amount, tx);
                await cards_repository_1.cardsRepository.decreaseUsedLimit(invoice.cardId, amount, tx);
            }
            return card_invoices_repository_1.cardInvoicesRepository.markAsPaid(invoice.id, tx);
        }, PRISMA_TRANSACTION_OPTIONS);
    }
}
exports.CardInvoicesService = CardInvoicesService;
exports.cardInvoicesService = new CardInvoicesService();
//# sourceMappingURL=card-invoices.service.js.map