"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.subscriptionsService = exports.SubscriptionsService = void 0;
const accounts_repository_1 = require("../accounts/accounts.repository");
const cards_repository_1 = require("../cards/cards.repository");
const categories_repository_1 = require("../categories/categories.repository");
const AppError_1 = require("../../shared/errors/AppError");
const subscriptions_repository_1 = require("./subscriptions.repository");
class SubscriptionsService {
    async create(workspaceId, data) {
        await this.validateRelations(workspaceId, data);
        return subscriptions_repository_1.subscriptionsRepository.create({
            workspaceId,
            accountId: data.accountId,
            cardId: data.cardId,
            categoryId: data.categoryId,
            name: data.name,
            description: data.description,
            amount: data.amount,
            billingCycle: data.billingCycle,
            nextBillingDate: data.nextBillingDate,
            color: data.color,
            icon: data.icon,
        });
    }
    async findAll(workspaceId) {
        const subscriptions = await subscriptions_repository_1.subscriptionsRepository.findAllByWorkspace(workspaceId);
        const statusPriority = {
            ACTIVE: 0,
            PAUSED: 1,
            CANCELED: 2,
        };
        return subscriptions.sort((current, next) => {
            const statusOrder = statusPriority[current.status] - statusPriority[next.status];
            if (statusOrder !== 0) {
                return statusOrder;
            }
            const billingDateOrder = current.nextBillingDate.getTime() - next.nextBillingDate.getTime();
            if (billingDateOrder !== 0) {
                return billingDateOrder;
            }
            return next.createdAt.getTime() - current.createdAt.getTime();
        });
    }
    async update(id, workspaceId, data) {
        const subscription = await subscriptions_repository_1.subscriptionsRepository.findById(id, workspaceId);
        if (!subscription) {
            throw new AppError_1.AppError("Assinatura não encontrada", 404);
        }
        await this.validateRelations(workspaceId, data);
        return subscriptions_repository_1.subscriptionsRepository.update(id, {
            accountId: data.accountId ?? null,
            cardId: data.cardId ?? null,
            categoryId: data.categoryId,
            name: data.name,
            description: data.description,
            amount: data.amount,
            billingCycle: data.billingCycle,
            nextBillingDate: data.nextBillingDate,
            status: data.status,
            color: data.color,
            icon: data.icon,
        });
    }
    async delete(id, workspaceId) {
        const subscription = await subscriptions_repository_1.subscriptionsRepository.findById(id, workspaceId);
        if (!subscription) {
            throw new AppError_1.AppError("Assinatura não encontrada", 404);
        }
        await subscriptions_repository_1.subscriptionsRepository.delete(id);
        return {
            message: "Assinatura removida com sucesso",
        };
    }
    async validateRelations(workspaceId, data) {
        if (!data.accountId && !data.cardId) {
            throw new AppError_1.AppError("Assinatura precisa de uma conta ou cartão", 400);
        }
        if (data.accountId && data.cardId) {
            throw new AppError_1.AppError("Assinatura deve usar conta ou cartão, não ambos", 400);
        }
        if (data.accountId) {
            const account = await accounts_repository_1.accountsRepository.findById(data.accountId, workspaceId);
            if (!account) {
                throw new AppError_1.AppError("Conta não encontrada", 404);
            }
        }
        if (data.cardId) {
            const card = await cards_repository_1.cardsRepository.findById(data.cardId, workspaceId);
            if (!card) {
                throw new AppError_1.AppError("Cartão não encontrado", 404);
            }
            if (card.status !== "ACTIVE") {
                throw new AppError_1.AppError("Cartão não está ativo", 400);
            }
        }
        if (data.categoryId) {
            const category = await categories_repository_1.categoriesRepository.findById(data.categoryId, workspaceId);
            if (!category) {
                throw new AppError_1.AppError("Categoria não encontrada", 404);
            }
        }
    }
}
exports.SubscriptionsService = SubscriptionsService;
exports.subscriptionsService = new SubscriptionsService();
//# sourceMappingURL=subscriptions.service.js.map