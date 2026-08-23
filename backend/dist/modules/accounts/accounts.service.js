"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.accountsService = exports.AccountsService = void 0;
const accounts_repository_1 = require("./accounts.repository");
const AppError_1 = require("../../shared/errors/AppError");
const prisma_1 = require("../../shared/database/prisma");
const transactions_repository_1 = require("../transactions/transactions.repository");
const PRISMA_TRANSACTION_OPTIONS = {
    maxWait: 10000,
    timeout: 30000,
};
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
        return prisma_1.prisma.$transaction(async (tx) => {
            const updatedAccount = await accounts_repository_1.accountsRepository.update(id, {
                name: data.name,
                institution: data.institution,
                type: data.type,
                currency: data.currency,
                description: data.description,
                initialBalance: Number(account.initialBalance),
                color: data.color,
                icon: data.icon,
                isActive: data.isActive,
            }, tx);
            if (typeof data.currentBalance === "number") {
                const currentBalance = Number(account.currentBalance);
                const adjustment = Number((data.currentBalance - currentBalance).toFixed(2));
                if (adjustment !== 0) {
                    if (adjustment > 0) {
                        await accounts_repository_1.accountsRepository.increaseBalance(id, adjustment, tx);
                    }
                    else {
                        await accounts_repository_1.accountsRepository.decreaseBalance(id, Math.abs(adjustment), tx);
                    }
                    await transactions_repository_1.transactionsRepository.create({
                        workspaceId,
                        type: adjustment > 0 ? "INCOME" : "EXPENSE",
                        status: "PAID",
                        kind: "ACCOUNT_BALANCE_ADJUSTMENT",
                        amount: Math.abs(adjustment),
                        description: "Ajuste de saldo",
                        destinationAccountId: adjustment > 0 ? id : undefined,
                        sourceAccountId: adjustment < 0 ? id : undefined,
                        transactionDate: new Date(),
                        notes: `Saldo ajustado de ${currentBalance.toFixed(2)} para ${data.currentBalance.toFixed(2)}`,
                    }, tx);
                }
            }
            return accounts_repository_1.accountsRepository.findById(updatedAccount.id, workspaceId, tx);
        }, PRISMA_TRANSACTION_OPTIONS);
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