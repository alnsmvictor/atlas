"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.investmentsController = exports.InvestmentsController = void 0;
const investments_schemas_1 = require("./investments.schemas");
const investments_service_1 = require("./investments.service");
class InvestmentsController {
    async create(req, res) {
        const { workspaceId } = req;
        const data = investments_schemas_1.createInvestmentSchema.parse(req.body);
        const investment = await investments_service_1.investmentsService.create(workspaceId, data);
        return res.status(201).json(investment);
    }
    async findAll(req, res) {
        const { workspaceId } = req;
        const investments = await investments_service_1.investmentsService.findAll(workspaceId);
        return res.status(200).json(investments);
    }
    async getSummary(req, res) {
        const { workspaceId } = req;
        const summary = await investments_service_1.investmentsService.getSummary(workspaceId);
        return res.status(200).json(summary);
    }
    async getDistribution(req, res) {
        const { workspaceId } = req;
        const distribution = await investments_service_1.investmentsService.getDistribution(workspaceId);
        return res.status(200).json(distribution);
    }
    async findById(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const investment = await investments_service_1.investmentsService.findById(id, workspaceId);
        return res.status(200).json(investment);
    }
    async update(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const data = investments_schemas_1.updateInvestmentSchema.parse(req.body);
        const investment = await investments_service_1.investmentsService.update(id, workspaceId, data);
        return res.status(200).json(investment);
    }
    async delete(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const result = await investments_service_1.investmentsService.delete(id, workspaceId);
        return res.status(200).json(result);
    }
    async addContribution(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const data = investments_schemas_1.contributionSchema.parse(req.body);
        const investment = await investments_service_1.investmentsService.addContribution(id, workspaceId, data);
        return res.status(201).json(investment);
    }
    async withdraw(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const data = investments_schemas_1.contributionSchema.parse(req.body);
        const investment = await investments_service_1.investmentsService.withdraw(id, workspaceId, data);
        return res.status(201).json(investment);
    }
    async getContributions(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const contributions = await investments_service_1.investmentsService.getContributions(id, workspaceId);
        return res.status(200).json(contributions);
    }
    async updateValue(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const data = investments_schemas_1.updateInvestmentValueSchema.parse(req.body);
        const investment = await investments_service_1.investmentsService.updateValue(id, workspaceId, data);
        return res.status(200).json(investment);
    }
}
exports.InvestmentsController = InvestmentsController;
exports.investmentsController = new InvestmentsController();
//# sourceMappingURL=investments.controller.js.map