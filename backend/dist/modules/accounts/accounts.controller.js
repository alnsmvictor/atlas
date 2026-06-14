"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.accountsController = exports.AccountsController = void 0;
const accounts_service_1 = require("./accounts.service");
const accounts_schemas_1 = require("./accounts.schemas");
class AccountsController {
    async create(req, res) {
        const { workspaceId } = req;
        const data = accounts_schemas_1.createAccountSchema.parse(req.body);
        const account = await accounts_service_1.accountsService.create(workspaceId, data);
        return res.status(201).json(account);
    }
    async findAll(req, res) {
        const { workspaceId } = req;
        const accounts = await accounts_service_1.accountsService.findAll(workspaceId);
        return res.status(200).json(accounts);
    }
    async findById(req, res) {
        const { workspaceId } = req;
        const id = req.params.id;
        const account = await accounts_service_1.accountsService.findById(id, workspaceId);
        return res.status(200).json(account);
    }
    async update(req, res) {
        const { workspaceId } = req;
        const id = req.params.id;
        const data = accounts_schemas_1.updateAccountSchema.parse(req.body);
        const account = await accounts_service_1.accountsService.update(id, workspaceId, data);
        return res.status(200).json(account);
    }
    async delete(req, res) {
        const { workspaceId } = req;
        const id = req.params.id;
        const result = await accounts_service_1.accountsService.delete(id, workspaceId);
        return res.status(200).json(result);
    }
}
exports.AccountsController = AccountsController;
exports.accountsController = new AccountsController();
//# sourceMappingURL=accounts.controller.js.map