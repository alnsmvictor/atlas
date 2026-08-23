"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardsService = exports.CardsService = void 0;
const AppError_1 = require("../../shared/errors/AppError");
const accounts_repository_1 = require("../accounts/accounts.repository");
const card_invoices_repository_1 = require("../card-invoices/card-invoices.repository");
const card_invoices_service_1 = require("../card-invoices/card-invoices.service");
const cards_repository_1 = require("./cards.repository");
class CardsService {
    async create(workspaceId, data) {
        if (data.accountId) {
            const account = await accounts_repository_1.accountsRepository.findById(data.accountId, workspaceId);
            if (!account) {
                throw new AppError_1.AppError("Conta vinculada não encontrada", 404);
            }
        }
        return cards_repository_1.cardsRepository.create({
            workspaceId,
            accountId: data.accountId,
            name: data.name,
            institution: data.institution,
            brand: data.brand,
            limit: data.limit,
            closingDay: data.closingDay,
            dueDay: data.dueDay,
            color: data.color,
            icon: data.icon,
        });
    }
    async findAll(workspaceId) {
        await card_invoices_service_1.cardInvoicesService.refreshInvoiceStatuses(workspaceId);
        return cards_repository_1.cardsRepository.findAllByWorkspace(workspaceId);
    }
    async update(id, workspaceId, data) {
        const card = await cards_repository_1.cardsRepository.findById(id, workspaceId);
        if (!card) {
            throw new AppError_1.AppError("Cartão não encontrado", 404);
        }
        if (data.accountId) {
            const account = await accounts_repository_1.accountsRepository.findById(data.accountId, workspaceId);
            if (!account) {
                throw new AppError_1.AppError("Conta vinculada não encontrada", 404);
            }
        }
        const updatedCard = await cards_repository_1.cardsRepository.update(id, {
            accountId: data.accountId,
            name: data.name,
            institution: data.institution,
            brand: data.brand,
            limit: data.limit,
            closingDay: data.closingDay,
            dueDay: data.dueDay,
            status: data.status,
            color: data.color,
            icon: data.icon,
        });
        if (card.closingDay !== data.closingDay || card.dueDay !== data.dueDay) {
            await this.refreshInvoiceDates(id, workspaceId, data.closingDay, data.dueDay);
        }
        return updatedCard;
    }
    async delete(id, workspaceId) {
        const card = await cards_repository_1.cardsRepository.findById(id, workspaceId);
        if (!card) {
            throw new AppError_1.AppError("Cartão não encontrado", 404);
        }
        await cards_repository_1.cardsRepository.delete(id);
        return {
            message: "Cartão removido com sucesso",
        };
    }
    async refreshInvoiceDates(cardId, workspaceId, closingDay, dueDay) {
        const invoices = await card_invoices_repository_1.cardInvoicesRepository.findAllByCard(cardId, workspaceId);
        for (const invoice of invoices) {
            if (invoice.status === "PAID") {
                continue;
            }
            const closingDate = card_invoices_service_1.cardInvoicesService.buildInvoiceClosingDate(invoice.referenceYear, invoice.referenceMonth, closingDay);
            await card_invoices_repository_1.cardInvoicesRepository.updateDates(invoice.id, {
                openingDate: card_invoices_service_1.cardInvoicesService.buildInvoiceOpeningDate(closingDate),
                closingDate,
                dueDate: card_invoices_service_1.cardInvoicesService.buildInvoiceDueDate(closingDate, dueDay),
            });
        }
    }
}
exports.CardsService = CardsService;
exports.cardsService = new CardsService();
//# sourceMappingURL=cards.service.js.map