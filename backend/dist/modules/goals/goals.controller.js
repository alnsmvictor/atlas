"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.goalsController = exports.GoalsController = void 0;
const goals_schemas_1 = require("./goals.schemas");
const goals_service_1 = require("./goals.service");
class GoalsController {
    async create(req, res) {
        const { workspaceId } = req;
        const data = goals_schemas_1.createGoalSchema.parse(req.body);
        const goal = await goals_service_1.goalsService.create(workspaceId, data);
        return res.status(201).json(goal);
    }
    async findAll(req, res) {
        const { workspaceId } = req;
        const goals = await goals_service_1.goalsService.findAll(workspaceId);
        return res.status(200).json(goals);
    }
    async update(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const data = goals_schemas_1.updateGoalSchema.parse(req.body);
        const goal = await goals_service_1.goalsService.update(id, workspaceId, data);
        return res.status(200).json(goal);
    }
    async delete(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const result = await goals_service_1.goalsService.delete(id, workspaceId);
        return res.status(200).json(result);
    }
}
exports.GoalsController = GoalsController;
exports.goalsController = new GoalsController();
//# sourceMappingURL=goals.controller.js.map