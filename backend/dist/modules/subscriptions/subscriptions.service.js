"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.subscriptionsService = exports.SubscriptionsService = void 0;
const accounts_repository_1 = require("../accounts/accounts.repository");
const cards_repository_1 = require("../cards/cards.repository");
const categories_repository_1 = require("../categories/categories.repository");
const AppError_1 = require("../../shared/errors/AppError");
const prisma_1 = require("../../shared/database/prisma");
const transactions_service_1 = require("../transactions/transactions.service");
const subscriptions_repository_1 = require("./subscriptions.repository");
const PRISMA_TRANSACTION_OPTIONS = {
    maxWait: 10000,
    timeout: 30000,
};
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
        await this.processDueSubscriptions(workspaceId);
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
    async processDueSubscriptions(workspaceId) {
        const today = this.startOfLocalDay(new Date());
        const subscriptions = await subscriptions_repository_1.subscriptionsRepository.findDueByWorkspace(workspaceId, today);
        for (const subscription of subscriptions) {
            let referenceDate = this.startOfLocalDay(subscription.nextBillingDate);
            while (referenceDate <= today) {
                await prisma_1.prisma.$transaction(async (tx) => {
                    const currentSubscription = await subscriptions_repository_1.subscriptionsRepository.findById(subscription.id, workspaceId, tx);
                    if (!currentSubscription || currentSubscription.status !== "ACTIVE") {
                        return;
                    }
                    if (!currentSubscription.accountId && !currentSubscription.cardId) {
                        await subscriptions_repository_1.subscriptionsRepository.update(currentSubscription.id, {
                            accountId: null,
                            cardId: null,
                            categoryId: currentSubscription.categoryId,
                            name: currentSubscription.name,
                            description: currentSubscription.description,
                            amount: Number(currentSubscription.amount),
                            billingCycle: currentSubscription.billingCycle,
                            nextBillingDate: this.addBillingCycle(referenceDate, currentSubscription.billingCycle),
                            status: "PAUSED",
                            color: currentSubscription.color,
                            icon: currentSubscription.icon,
                        }, tx);
                        return;
                    }
                    const existingCharge = await subscriptions_repository_1.subscriptionsRepository.findCharge(currentSubscription.id, referenceDate, tx);
                    if (!existingCharge) {
                        const transaction = await transactions_service_1.transactionsService.createInTransaction(workspaceId, {
                            type: "EXPENSE",
                            amount: Number(currentSubscription.amount),
                            description: currentSubscription.name,
                            sourceAccountId: currentSubscription.accountId ?? undefined,
                            cardId: currentSubscription.cardId ?? undefined,
                            categoryId: currentSubscription.categoryId ?? undefined,
                            notes: currentSubscription.description ?? undefined,
                            transactionDate: referenceDate,
                            installmentsCount: 1,
                        }, tx, "SUBSCRIPTION_CHARGE");
                        await subscriptions_repository_1.subscriptionsRepository.createCharge({
                            workspaceId,
                            subscriptionId: currentSubscription.id,
                            transactionId: transaction.id,
                            referenceDate,
                            amount: Number(currentSubscription.amount),
                        }, tx);
                    }
                    await subscriptions_repository_1.subscriptionsRepository.update(currentSubscription.id, {
                        accountId: currentSubscription.accountId,
                        cardId: currentSubscription.cardId,
                        categoryId: currentSubscription.categoryId,
                        name: currentSubscription.name,
                        description: currentSubscription.description,
                        amount: Number(currentSubscription.amount),
                        billingCycle: currentSubscription.billingCycle,
                        nextBillingDate: this.addBillingCycle(referenceDate, currentSubscription.billingCycle),
                        status: currentSubscription.status,
                        color: currentSubscription.color,
                        icon: currentSubscription.icon,
                    }, tx);
                }, PRISMA_TRANSACTION_OPTIONS);
                referenceDate = this.addBillingCycle(referenceDate, subscription.billingCycle);
            }
        }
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
    addBillingCycle(date, billingCycle) {
        const monthsByCycle = {
            MONTHLY: 1,
            BIMONTHLY: 2,
            QUARTERLY: 3,
            SEMIANNUAL: 6,
            ANNUAL: 12,
        };
        const desiredDay = date.getDate();
        const target = new Date(date.getFullYear(), date.getMonth() + monthsByCycle[billingCycle], 1);
        const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
        return new Date(target.getFullYear(), target.getMonth(), Math.min(desiredDay, lastDay), 12);
    }
    startOfLocalDay(date) {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
    }
}
exports.SubscriptionsService = SubscriptionsService;
exports.subscriptionsService = new SubscriptionsService();
//# sourceMappingURL=subscriptions.service.js.map