"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardsService = exports.CardsService = void 0;
const AppError_1 = require("../../shared/errors/AppError");
const accounts_repository_1 = require("../accounts/accounts.repository");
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
        return cards_repository_1.cardsRepository.update(id, {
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
}
exports.CardsService = CardsService;
exports.cardsService = new CardsService();
//# sourceMappingURL=cards.service.js.map