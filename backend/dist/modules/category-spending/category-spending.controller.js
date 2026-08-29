"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.categorySpendingController = exports.CategorySpendingController = void 0;
const category_spending_schemas_1 = require("./category-spending.schemas");
const category_spending_service_1 = require("./category-spending.service");
class CategorySpendingController {
    async create(req, res) {
        const { workspaceId } = req;
        const data = category_spending_schemas_1.categorySpendingPlanSchema.parse(req.body);
        const plan = await category_spending_service_1.categorySpendingService.create(workspaceId, data);
        return res.status(201).json(plan);
    }
    async findByPeriod(req, res) {
        const { workspaceId } = req;
        const { month, year } = category_spending_schemas_1.categorySpendingPeriodQuerySchema.parse(req.query);
        const plan = await category_spending_service_1.categorySpendingService.findByPeriod(workspaceId, month, year);
        return res.status(200).json(plan);
    }
    async update(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const data = category_spending_schemas_1.categorySpendingPlanSchema.parse(req.body);
        const plan = await category_spending_service_1.categorySpendingService.update(id, workspaceId, data);
        return res.status(200).json(plan);
    }
    async delete(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const result = await category_spending_service_1.categorySpendingService.delete(id, workspaceId);
        return res.status(200).json(result);
    }
    async getCategoryDetails(req, res) {
        const { workspaceId } = req;
        const planId = Array.isArray(req.params.planId) ? req.params.planId[0] : req.params.planId;
        const categoryId = Array.isArray(req.params.categoryId) ? req.params.categoryId[0] : req.params.categoryId;
        const details = await category_spending_service_1.categorySpendingService.getCategoryDetails(planId, categoryId, workspaceId);
        return res.status(200).json(details);
    }
}
exports.CategorySpendingController = CategorySpendingController;
exports.categorySpendingController = new CategorySpendingController();
//# sourceMappingURL=category-spending.controller.js.map