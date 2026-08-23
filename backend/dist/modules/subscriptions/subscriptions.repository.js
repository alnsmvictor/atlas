"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.subscriptionsRepository = exports.SubscriptionsRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class SubscriptionsRepository {
    constructor() {
        this.subscriptionInclude = {
            account: true,
            card: true,
            category: true,
        };
    }
    async create(data, tx = prisma_1.prisma) {
        return tx.subscription.create({
            data,
            include: this.subscriptionInclude,
        });
    }
    async findAllByWorkspace(workspaceId) {
        return prisma_1.prisma.subscription.findMany({
            where: {
                workspaceId,
            },
            include: this.subscriptionInclude,
            orderBy: [
                { nextBillingDate: "asc" },
                { createdAt: "desc" },
            ],
        });
    }
    async findById(id, workspaceId, tx = prisma_1.prisma) {
        return tx.subscription.findFirst({
            where: {
                id,
                workspaceId,
            },
            include: this.subscriptionInclude,
        });
    }
    async update(id, data, tx = prisma_1.prisma) {
        return tx.subscription.update({
            where: {
                id,
            },
            data,
            include: this.subscriptionInclude,
        });
    }
    async delete(id, tx = prisma_1.prisma) {
        return tx.subscription.delete({
            where: {
                id,
            },
        });
    }
    async findDueByWorkspace(workspaceId, dueDate, tx = prisma_1.prisma) {
        return tx.subscription.findMany({
            where: {
                workspaceId,
                status: "ACTIVE",
                nextBillingDate: {
                    lte: dueDate,
                },
            },
            include: this.subscriptionInclude,
            orderBy: {
                nextBillingDate: "asc",
            },
        });
    }
    async findCharge(subscriptionId, referenceDate, tx = prisma_1.prisma) {
        return tx.subscriptionCharge.findUnique({
            where: {
                subscriptionId_referenceDate: {
                    subscriptionId,
                    referenceDate,
                },
            },
        });
    }
    async createCharge(data, tx = prisma_1.prisma) {
        return tx.subscriptionCharge.create({
            data,
        });
    }
}
exports.SubscriptionsRepository = SubscriptionsRepository;
exports.subscriptionsRepository = new SubscriptionsRepository();
//# sourceMappingURL=subscriptions.repository.js.map