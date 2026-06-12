"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.transactionsController = exports.TransactionsController = void 0;
const transactions_schemas_1 = require("./transactions.schemas");
const transactions_service_1 = require("./transactions.service");
class TransactionsController {
    constructor() {
        this.update = async (req, res) => {
            const { workspaceId } = req;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const data = transactions_schemas_1.updateTransactionSchema.parse(req.body);
            const transaction = await transactions_service_1.transactionsService.update(id, workspaceId, data);
            return res.json(transaction);
        };
        this.delete = async (req, res) => {
            const { workspaceId } = req;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const result = await transactions_service_1.transactionsService.delete(id, workspaceId);
            return res.json(result);
        };
    }
    async create(req, res) {
        const { workspaceId } = req;
        const data = transactions_schemas_1.createTransactionSchema.parse(req.body);
        const transaction = await transactions_service_1.transactionsService.create(workspaceId, data);
        return res.status(201).json(transaction);
    }
    async findAll(req, res) {
        const { workspaceId } = req;
        const transactions = await transactions_service_1.transactionsService.findAll(workspaceId);
        return res.status(200).json(transactions);
    }
}
exports.TransactionsController = TransactionsController;
exports.transactionsController = new TransactionsController();
//# sourceMappingURL=transactions.controller.js.map