"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.accountsService = exports.AccountsService = void 0;
const accounts_repository_1 = require("./accounts.repository");
const AppError_1 = require("../../shared/errors/AppError");
class AccountsService {
    async create(workspaceId, data) {
        const account = await accounts_repository_1.accountsRepository.create({
            workspaceId,
            name: data.name,
            institution: data.institution,
            type: data.type,
            currency: data.currency,
            description: data.description,
            initialBalance: data.initialBalance,
            currentBalance: data.initialBalance,
            color: data.color,
            icon: data.icon,
        });
        return account;
    }
    async findAll(workspaceId) {
        return accounts_repository_1.accountsRepository.findAllByWorkspace(workspaceId);
    }
    async findById(id, workspaceId) {
        const account = await accounts_repository_1.accountsRepository.findById(id, workspaceId);
        if (!account) {
            throw new AppError_1.AppError("Conta não encontrada", 404);
        }
        return account;
    }
    async update(id, workspaceId, data) {
        const account = await accounts_repository_1.accountsRepository.findById(id, workspaceId);
        if (!account) {
            throw new AppError_1.AppError("Conta nao encontrada", 404);
        }
        return accounts_repository_1.accountsRepository.update(id, {
            name: data.name,
            institution: data.institution,
            type: data.type,
            currency: data.currency,
            description: data.description,
            initialBalance: data.initialBalance,
            color: data.color,
            icon: data.icon,
            isActive: data.isActive,
        });
    }
    async delete(id, workspaceId) {
        const account = await accounts_repository_1.accountsRepository.findById(id, workspaceId);
        if (!account) {
            throw new AppError_1.AppError("Conta nao encontrada", 404);
        }
        await accounts_repository_1.accountsRepository.deactivate(id);
        return {
            message: "Conta removida com sucesso",
        };
    }
}
exports.AccountsService = AccountsService;
exports.accountsService = new AccountsService();
//# sourceMappingURL=accounts.service.js.map