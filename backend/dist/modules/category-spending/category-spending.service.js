"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.categorySpendingService = exports.CategorySpendingService = void 0;
const prisma_1 = require("../../shared/database/prisma");
const AppError_1 = require("../../shared/errors/AppError");
const category_spending_repository_1 = require("./category-spending.repository");
const PRISMA_TRANSACTION_OPTIONS = {
    maxWait: 10000,
    timeout: 30000,
};
class CategorySpendingService {
    async create(workspaceId, data) {
        await this.validateCategories(workspaceId, data.categories);
        const existingPlan = await category_spending_repository_1.categorySpendingRepository.findByPeriod(workspaceId, data.referenceMonth, data.referenceYear);
        if (existingPlan) {
            throw new AppError_1.AppError("Ja existe um planejamento para este mes", 409);
        }
        const plan = await prisma_1.prisma.$transaction(async (tx) => {
            const createdPlan = await category_spending_repository_1.categorySpendingRepository.create({
                workspaceId,
                referenceMonth: data.referenceMonth,
                referenceYear: data.referenceYear,
                baseAmount: data.baseAmount,
            }, tx);
            await category_spending_repository_1.categorySpendingRepository.replaceItems(createdPlan.id, data.categories, tx);
            const reloadedPlan = await category_spending_repository_1.categorySpendingRepository.findById(createdPlan.id, workspaceId, tx);
            if (!reloadedPlan) {
                throw new AppError_1.AppError("Nao foi possivel carregar o planejamento criado", 500);
            }
            return reloadedPlan;
        }, PRISMA_TRANSACTION_OPTIONS);
        return this.buildOverview(workspaceId, plan);
    }
    async findByPeriod(workspaceId, referenceMonth, referenceYear) {
        const plan = await category_spending_repository_1.categorySpendingRepository.findByPeriod(workspaceId, referenceMonth, referenceYear);
        if (!plan) {
            return {
                plan: null,
                summary: null,
            };
        }
        return this.buildOverview(workspaceId, plan);
    }
    async update(id, workspaceId, data) {
        await this.validateCategories(workspaceId, data.categories);
        const existingPlan = await category_spending_repository_1.categorySpendingRepository.findById(id, workspaceId);
        if (!existingPlan) {
            throw new AppError_1.AppError("Planejamento nao encontrado", 404);
        }
        const samePeriodPlan = await category_spending_repository_1.categorySpendingRepository.findByPeriod(workspaceId, data.referenceMonth, data.referenceYear);
        if (samePeriodPlan && samePeriodPlan.id !== id) {
            throw new AppError_1.AppError("Ja existe um planejamento para este mes", 409);
        }
        const plan = await prisma_1.prisma.$transaction(async (tx) => {
            await category_spending_repository_1.categorySpendingRepository.update(id, {
                baseAmount: data.baseAmount,
                referenceMonth: data.referenceMonth,
                referenceYear: data.referenceYear,
            }, tx);
            await category_spending_repository_1.categorySpendingRepository.replaceItems(id, data.categories, tx);
            const reloadedPlan = await category_spending_repository_1.categorySpendingRepository.findById(id, workspaceId, tx);
            if (!reloadedPlan) {
                throw new AppError_1.AppError("Planejamento nao encontrado", 404);
            }
            return reloadedPlan;
        }, PRISMA_TRANSACTION_OPTIONS);
        return this.buildOverview(workspaceId, plan);
    }
    async delete(id, workspaceId) {
        const plan = await category_spending_repository_1.categorySpendingRepository.findById(id, workspaceId);
        if (!plan) {
            throw new AppError_1.AppError("Planejamento nao encontrado", 404);
        }
        await category_spending_repository_1.categorySpendingRepository.delete(id);
        return {
            message: "Planejamento removido com sucesso",
        };
    }
    async getCategoryDetails(planId, categoryId, workspaceId) {
        const plan = await category_spending_repository_1.categorySpendingRepository.findById(planId, workspaceId);
        if (!plan) {
            throw new AppError_1.AppError("Planejamento nao encontrado", 404);
        }
        const item = plan.items.find((planItem) => planItem.categoryId === categoryId);
        if (!item) {
            throw new AppError_1.AppError("Categoria nao encontrada no planejamento", 404);
        }
        const period = this.getPeriodRange(plan.referenceMonth, plan.referenceYear);
        const essentialCategoryId = this.findEssentialCategoryId(plan.items);
        const emergencyReserveCategoryId = this.findEmergencyReserveCategoryId(plan.items);
        const expenses = await this.getExpensesForCategories(workspaceId, [categoryId], plan.referenceMonth, plan.referenceYear, period.startDate, period.endDate, essentialCategoryId, emergencyReserveCategoryId);
        const spentAmount = expenses.reduce((total, expense) => total + expense.amount, 0);
        const result = this.buildItemResult(plan, item, spentAmount);
        const amounts = expenses.map((expense) => expense.amount);
        return {
            ...result,
            transactions: expenses.sort((first, second) => second.transactionDate.getTime() - first.transactionDate.getTime()),
            transactionCount: expenses.length,
            averageTransactionAmount: expenses.length > 0 ? spentAmount / expenses.length : 0,
            largestTransactionAmount: Math.max(...amounts, 0),
        };
    }
    async validateCategories(workspaceId, categories, tx) {
        const categoryIds = categories.map((category) => category.categoryId);
        const uniqueCategoryIds = new Set(categoryIds);
        if (uniqueCategoryIds.size !== categoryIds.length) {
            throw new AppError_1.AppError("Categoria duplicada no planejamento", 400);
        }
        const workspaceCategories = await category_spending_repository_1.categorySpendingRepository.findExpenseCategories(workspaceId, categoryIds, tx);
        if (workspaceCategories.length !== categoryIds.length) {
            throw new AppError_1.AppError("Use apenas categorias de despesa deste workspace", 400);
        }
    }
    async buildOverview(workspaceId, plan) {
        const categoryIds = plan.items.map((item) => item.categoryId);
        const period = this.getPeriodRange(plan.referenceMonth, plan.referenceYear);
        const essentialCategoryId = this.findEssentialCategoryId(plan.items);
        const emergencyReserveCategoryId = this.findEmergencyReserveCategoryId(plan.items);
        const expenses = await this.getExpensesForCategories(workspaceId, categoryIds, plan.referenceMonth, plan.referenceYear, period.startDate, period.endDate, essentialCategoryId, emergencyReserveCategoryId);
        const spentByCategory = this.groupExpensesByCategory(expenses);
        const items = plan.items.map((item) => this.buildItemResult(plan, item, spentByCategory.get(item.categoryId) ?? 0));
        const allocatedPercentage = items.reduce((total, item) => total + item.percentage, 0);
        const baseAmount = Number(plan.baseAmount);
        const plannedAmount = baseAmount * (allocatedPercentage / 100);
        const spentAmount = items.reduce((total, item) => total + item.spentAmount, 0);
        const remainingAmount = plannedAmount - spentAmount;
        const usagePercentage = plannedAmount > 0 ? (spentAmount / plannedAmount) * 100 : 0;
        const unplannedSpentAmount = await this.getUnplannedSpentAmount(workspaceId, categoryIds, plan.referenceMonth, plan.referenceYear, period.startDate, period.endDate, essentialCategoryId, emergencyReserveCategoryId);
        return {
            plan: {
                id: plan.id,
                workspaceId: plan.workspaceId,
                referenceMonth: plan.referenceMonth,
                referenceYear: plan.referenceYear,
                baseAmount,
                createdAt: plan.createdAt,
                updatedAt: plan.updatedAt,
                items,
            },
            summary: {
                baseAmount,
                allocatedPercentage,
                unallocatedPercentage: 100 - allocatedPercentage,
                plannedAmount,
                spentAmount,
                remainingAmount,
                usagePercentage,
                unplannedSpentAmount,
                normalCount: items.filter((item) => item.status === "NORMAL").length,
                warningCount: items.filter((item) => item.status === "WARNING").length,
                criticalCount: items.filter((item) => item.status === "CRITICAL").length,
                exceededCount: items.filter((item) => item.status === "EXCEEDED").length,
            },
        };
    }
    buildItemResult(plan, item, spentAmount) {
        const baseAmount = Number(plan.baseAmount);
        const percentage = Number(item.percentage);
        const limitAmount = baseAmount * (percentage / 100);
        const remainingAmount = limitAmount - spentAmount;
        const usagePercentage = limitAmount > 0 ? (spentAmount / limitAmount) * 100 : 0;
        return {
            id: item.id,
            category: {
                id: item.category.id,
                name: item.category.name,
                color: item.category.color,
                icon: item.category.icon,
            },
            percentage,
            limitAmount,
            spentAmount,
            remainingAmount,
            usagePercentage,
            status: this.getStatus(usagePercentage),
        };
    }
    async getExpensesForCategories(workspaceId, categoryIds, referenceMonth, referenceYear, startDate, endDate, essentialCategoryId, emergencyReserveCategoryId) {
        if (categoryIds.length === 0) {
            return [];
        }
        const [transactions, cardTransactions, cardInstallments, transferTransactions] = await Promise.all([
            category_spending_repository_1.categorySpendingRepository.findExpenseTransactionsByCategories(workspaceId, categoryIds, startDate, endDate),
            category_spending_repository_1.categorySpendingRepository.findCardExpenseTransactions(workspaceId, startDate, endDate),
            category_spending_repository_1.categorySpendingRepository.findCardInstallments(workspaceId, referenceMonth, referenceYear),
            category_spending_repository_1.categorySpendingRepository.findTransferTransactions(workspaceId, startDate, endDate),
        ]);
        const expenses = [
            ...transactions.map((transaction) => ({
                id: transaction.id,
                categoryId: transaction.categoryId,
                budgetCategoryId: transaction.categoryId,
                amount: Number(transaction.amount),
                description: transaction.description,
                transactionDate: transaction.transactionDate,
                type: transaction.type,
                status: transaction.status,
                kind: transaction.kind,
                card: transaction.card,
                sourceAccount: transaction.sourceAccount,
                destinationAccount: transaction.destinationAccount,
            })),
            ...cardTransactions.map((transaction) => ({
                id: transaction.id,
                categoryId: transaction.categoryId,
                budgetCategoryId: essentialCategoryId ?? transaction.categoryId,
                amount: Number(transaction.amount),
                description: transaction.description,
                transactionDate: transaction.transactionDate,
                type: transaction.type,
                status: transaction.status,
                kind: transaction.kind,
                card: transaction.card,
                sourceAccount: transaction.sourceAccount,
                destinationAccount: transaction.destinationAccount,
            })),
            ...cardInstallments.map((installment) => ({
                id: installment.transaction.id,
                categoryId: installment.transaction.categoryId,
                budgetCategoryId: essentialCategoryId ?? installment.transaction.categoryId,
                amount: Number(installment.amount),
                description: installment.transaction.description,
                transactionDate: installment.transaction.transactionDate,
                type: installment.transaction.type,
                status: installment.transaction.status,
                kind: installment.transaction.kind,
                card: installment.transaction.card,
                sourceAccount: installment.transaction.sourceAccount,
                destinationAccount: installment.transaction.destinationAccount,
            })),
            ...transferTransactions.map((transaction) => ({
                id: transaction.id,
                categoryId: transaction.categoryId,
                budgetCategoryId: emergencyReserveCategoryId ?? transaction.categoryId,
                amount: Number(transaction.amount),
                description: transaction.description,
                transactionDate: transaction.transactionDate,
                type: transaction.type,
                status: transaction.status,
                kind: transaction.kind,
                card: transaction.card,
                sourceAccount: transaction.sourceAccount,
                destinationAccount: transaction.destinationAccount,
            })),
        ];
        return expenses.filter((expense) => expense.budgetCategoryId && categoryIds.includes(expense.budgetCategoryId));
    }
    async getUnplannedSpentAmount(workspaceId, categoryIds, referenceMonth, referenceYear, startDate, endDate, essentialCategoryId, emergencyReserveCategoryId) {
        const [transactions, cardTransactions, cardInstallments, transferTransactions] = await Promise.all([
            category_spending_repository_1.categorySpendingRepository.findUnplannedExpenseTransactions(workspaceId, categoryIds, startDate, endDate),
            essentialCategoryId
                ? Promise.resolve([])
                : category_spending_repository_1.categorySpendingRepository.findCardExpenseTransactions(workspaceId, startDate, endDate),
            essentialCategoryId
                ? Promise.resolve([])
                : category_spending_repository_1.categorySpendingRepository.findUnplannedCardInstallments(workspaceId, categoryIds, referenceMonth, referenceYear),
            emergencyReserveCategoryId
                ? Promise.resolve([])
                : category_spending_repository_1.categorySpendingRepository.findTransferTransactions(workspaceId, startDate, endDate),
        ]);
        return transactions.reduce((total, transaction) => total + Number(transaction.amount), 0)
            + cardTransactions.reduce((total, transaction) => {
                if (!this.isUnplannedCategory(transaction.categoryId, categoryIds)) {
                    return total;
                }
                return total + Number(transaction.amount);
            }, 0)
            + cardInstallments.reduce((total, installment) => total + Number(installment.amount), 0)
            + transferTransactions.reduce((total, transaction) => {
                if (!this.isUnplannedCategory(transaction.categoryId, categoryIds)) {
                    return total;
                }
                return total + Number(transaction.amount);
            }, 0);
    }
    groupExpensesByCategory(expenses) {
        const result = new Map();
        expenses.forEach((expense) => {
            if (!expense.budgetCategoryId) {
                return;
            }
            result.set(expense.budgetCategoryId, (result.get(expense.budgetCategoryId) ?? 0) + expense.amount);
        });
        return result;
    }
    findEssentialCategoryId(items) {
        const essentialNames = new Set(["essencial", "essenciais", "gasto essencial", "gastos essenciais"]);
        const essentialItem = items.find((item) => essentialNames.has(this.normalizeCategoryName(item.category.name)));
        return essentialItem?.categoryId ?? null;
    }
    findEmergencyReserveCategoryId(items) {
        const reserveNames = new Set([
            "reserva",
            "reserva emergencia",
            "reserva de emergencia",
            "reserva emergencial",
        ]);
        const reserveItem = items.find((item) => reserveNames.has(this.normalizeCategoryName(item.category.name)));
        return reserveItem?.categoryId ?? null;
    }
    isUnplannedCategory(categoryId, plannedCategoryIds) {
        return !categoryId || !plannedCategoryIds.includes(categoryId);
    }
    normalizeCategoryName(name) {
        return name
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
            .toLowerCase();
    }
    getStatus(usagePercentage) {
        if (usagePercentage >= 100)
            return "EXCEEDED";
        if (usagePercentage >= 90)
            return "CRITICAL";
        if (usagePercentage >= 70)
            return "WARNING";
        return "NORMAL";
    }
    getPeriodRange(referenceMonth, referenceYear) {
        return {
            startDate: new Date(referenceYear, referenceMonth - 1, 1),
            endDate: new Date(referenceYear, referenceMonth, 1),
        };
    }
}
exports.CategorySpendingService = CategorySpendingService;
exports.categorySpendingService = new CategorySpendingService();
//# sourceMappingURL=category-spending.service.js.map