"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.subscriptionsController = exports.SubscriptionsController = void 0;
const subscriptions_schemas_1 = require("./subscriptions.schemas");
const subscriptions_service_1 = require("./subscriptions.service");
class SubscriptionsController {
    async create(req, res) {
        const { workspaceId } = req;
        const data = subscriptions_schemas_1.createSubscriptionSchema.parse(req.body);
        const subscription = await subscriptions_service_1.subscriptionsService.create(workspaceId, data);
        return res.status(201).json(subscription);
    }
    async findAll(req, res) {
        const { workspaceId } = req;
        const subscriptions = await subscriptions_service_1.subscriptionsService.findAll(workspaceId);
        return res.status(200).json(subscriptions);
    }
    async update(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const data = subscriptions_schemas_1.updateSubscriptionSchema.parse(req.body);
        const subscription = await subscriptions_service_1.subscriptionsService.update(id, workspaceId, data);
        return res.status(200).json(subscription);
    }
    async delete(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const result = await subscriptions_service_1.subscriptionsService.delete(id, workspaceId);
        return res.status(200).json(result);
    }
}
exports.SubscriptionsController = SubscriptionsController;
exports.subscriptionsController = new SubscriptionsController();
//# sourceMappingURL=subscriptions.controller.js.map