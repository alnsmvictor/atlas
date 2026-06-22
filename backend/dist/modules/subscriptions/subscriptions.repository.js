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
    async findById(id, workspaceId) {
        return prisma_1.prisma.subscription.findFirst({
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
}
exports.SubscriptionsRepository = SubscriptionsRepository;
exports.subscriptionsRepository = new SubscriptionsRepository();
//# sourceMappingURL=subscriptions.repository.js.map