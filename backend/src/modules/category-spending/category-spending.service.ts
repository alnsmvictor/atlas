import { prisma } from "../../shared/database/prisma";
import { AppError } from "../../shared/errors/AppError";
import { CategorySpendingPlanDTO, CategorySpendingStatus } from "./category-spending.types";
import { categorySpendingRepository } from "./category-spending.repository";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

interface PlanWithItems {
  id: string;
  workspaceId: string;
  referenceMonth: number;
  referenceYear: number;
  baseAmount: unknown;
  createdAt: Date;
  updatedAt: Date;
  items: PlanItemWithCategory[];
}

interface PlanItemWithCategory {
  id: string;
  categoryId: string;
  percentage: unknown;
  category: {
    id: string;
    name: string;
    color: string | null;
    icon: string | null;
  };
}

interface EffectiveExpense {
  id: string;
  categoryId: string | null;
  budgetCategoryId: string | null;
  amount: number;
  description: string;
  transactionDate: Date;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  status: "PENDING" | "PAID" | "CANCELED";
  kind: "STANDARD" | "ACCOUNT_BALANCE_ADJUSTMENT" | "CARD_INVOICE_PAYMENT" | "SUBSCRIPTION_CHARGE";
  card: { id: string; name: string; institution: string | null } | null;
  sourceAccount: { id: string; name: string; institution: string | null } | null;
  destinationAccount: { id: string; name: string; institution: string | null } | null;
}

const PRISMA_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

export class CategorySpendingService {
  async create(workspaceId: string, data: CategorySpendingPlanDTO) {
    await this.validateCategories(workspaceId, data.categories);

    const existingPlan = await categorySpendingRepository.findByPeriod(
      workspaceId,
      data.referenceMonth,
      data.referenceYear
    );

    if (existingPlan) {
      throw new AppError("Ja existe um planejamento para este mes", 409);
    }

    const plan = await prisma.$transaction(async (tx) => {
      const createdPlan = await categorySpendingRepository.create(
        {
          workspaceId,
          referenceMonth: data.referenceMonth,
          referenceYear: data.referenceYear,
          baseAmount: data.baseAmount,
        },
        tx
      );

      await categorySpendingRepository.replaceItems(createdPlan.id, data.categories, tx);

      const reloadedPlan = await categorySpendingRepository.findById(createdPlan.id, workspaceId, tx);

      if (!reloadedPlan) {
        throw new AppError("Nao foi possivel carregar o planejamento criado", 500);
      }

      return reloadedPlan;
    }, PRISMA_TRANSACTION_OPTIONS);

    return this.buildOverview(workspaceId, plan);
  }

  async findByPeriod(workspaceId: string, referenceMonth: number, referenceYear: number) {
    const plan = await categorySpendingRepository.findByPeriod(workspaceId, referenceMonth, referenceYear);

    if (!plan) {
      return {
        plan: null,
        summary: null,
      };
    }

    return this.buildOverview(workspaceId, plan);
  }

  async update(id: string, workspaceId: string, data: CategorySpendingPlanDTO) {
    await this.validateCategories(workspaceId, data.categories);

    const existingPlan = await categorySpendingRepository.findById(id, workspaceId);

    if (!existingPlan) {
      throw new AppError("Planejamento nao encontrado", 404);
    }

    const samePeriodPlan = await categorySpendingRepository.findByPeriod(
      workspaceId,
      data.referenceMonth,
      data.referenceYear
    );

    if (samePeriodPlan && samePeriodPlan.id !== id) {
      throw new AppError("Ja existe um planejamento para este mes", 409);
    }

    const plan = await prisma.$transaction(async (tx) => {
      await categorySpendingRepository.update(
        id,
        {
          baseAmount: data.baseAmount,
          referenceMonth: data.referenceMonth,
          referenceYear: data.referenceYear,
        },
        tx
      );

      await categorySpendingRepository.replaceItems(id, data.categories, tx);

      const reloadedPlan = await categorySpendingRepository.findById(id, workspaceId, tx);

      if (!reloadedPlan) {
        throw new AppError("Planejamento nao encontrado", 404);
      }

      return reloadedPlan;
    }, PRISMA_TRANSACTION_OPTIONS);

    return this.buildOverview(workspaceId, plan);
  }

  async delete(id: string, workspaceId: string) {
    const plan = await categorySpendingRepository.findById(id, workspaceId);

    if (!plan) {
      throw new AppError("Planejamento nao encontrado", 404);
    }

    await categorySpendingRepository.delete(id);

    return {
      message: "Planejamento removido com sucesso",
    };
  }

  async getCategoryDetails(planId: string, categoryId: string, workspaceId: string) {
    const plan = await categorySpendingRepository.findById(planId, workspaceId);

    if (!plan) {
      throw new AppError("Planejamento nao encontrado", 404);
    }

    const item = plan.items.find((planItem) => planItem.categoryId === categoryId);

    if (!item) {
      throw new AppError("Categoria nao encontrada no planejamento", 404);
    }

    const period = this.getPeriodRange(plan.referenceMonth, plan.referenceYear);
    const essentialCategoryId = this.findEssentialCategoryId(plan.items);
    const emergencyReserveCategoryId = this.findEmergencyReserveCategoryId(plan.items);
    const expenses = await this.getExpensesForCategories(
      workspaceId,
      [categoryId],
      plan.referenceMonth,
      plan.referenceYear,
      period.startDate,
      period.endDate,
      essentialCategoryId,
      emergencyReserveCategoryId
    );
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

  private async validateCategories(
    workspaceId: string,
    categories: { categoryId: string; percentage: number }[],
    tx?: PrismaTransaction
  ) {
    const categoryIds = categories.map((category) => category.categoryId);
    const uniqueCategoryIds = new Set(categoryIds);

    if (uniqueCategoryIds.size !== categoryIds.length) {
      throw new AppError("Categoria duplicada no planejamento", 400);
    }

    const workspaceCategories = await categorySpendingRepository.findExpenseCategories(
      workspaceId,
      categoryIds,
      tx
    );

    if (workspaceCategories.length !== categoryIds.length) {
      throw new AppError("Use apenas categorias de despesa deste workspace", 400);
    }
  }

  private async buildOverview(workspaceId: string, plan: PlanWithItems) {
    const categoryIds = plan.items.map((item) => item.categoryId);
    const period = this.getPeriodRange(plan.referenceMonth, plan.referenceYear);
    const essentialCategoryId = this.findEssentialCategoryId(plan.items);
    const emergencyReserveCategoryId = this.findEmergencyReserveCategoryId(plan.items);
    const expenses = await this.getExpensesForCategories(
      workspaceId,
      categoryIds,
      plan.referenceMonth,
      plan.referenceYear,
      period.startDate,
      period.endDate,
      essentialCategoryId,
      emergencyReserveCategoryId
    );
    const spentByCategory = this.groupExpensesByCategory(expenses);
    const items = plan.items.map((item) => this.buildItemResult(plan, item, spentByCategory.get(item.categoryId) ?? 0));
    const allocatedPercentage = items.reduce((total, item) => total + item.percentage, 0);
    const baseAmount = Number(plan.baseAmount);
    const plannedAmount = baseAmount * (allocatedPercentage / 100);
    const spentAmount = items.reduce((total, item) => total + item.spentAmount, 0);
    const remainingAmount = plannedAmount - spentAmount;
    const usagePercentage = plannedAmount > 0 ? (spentAmount / plannedAmount) * 100 : 0;
    const unplannedSpentAmount = await this.getUnplannedSpentAmount(
      workspaceId,
      categoryIds,
      plan.referenceMonth,
      plan.referenceYear,
      period.startDate,
      period.endDate,
      essentialCategoryId,
      emergencyReserveCategoryId
    );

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

  private buildItemResult(plan: PlanWithItems, item: PlanItemWithCategory, spentAmount: number) {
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

  private async getExpensesForCategories(
    workspaceId: string,
    categoryIds: string[],
    referenceMonth: number,
    referenceYear: number,
    startDate: Date,
    endDate: Date,
    essentialCategoryId: string | null,
    emergencyReserveCategoryId: string | null
  ): Promise<EffectiveExpense[]> {
    if (categoryIds.length === 0) {
      return [];
    }

    const [transactions, cardTransactions, cardInstallments, transferTransactions] = await Promise.all([
      categorySpendingRepository.findExpenseTransactionsByCategories(workspaceId, categoryIds, startDate, endDate),
      categorySpendingRepository.findCardExpenseTransactions(workspaceId, startDate, endDate),
      categorySpendingRepository.findCardInstallments(workspaceId, referenceMonth, referenceYear),
      categorySpendingRepository.findTransferTransactions(workspaceId, startDate, endDate),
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

  private async getUnplannedSpentAmount(
    workspaceId: string,
    categoryIds: string[],
    referenceMonth: number,
    referenceYear: number,
    startDate: Date,
    endDate: Date,
    essentialCategoryId: string | null,
    emergencyReserveCategoryId: string | null
  ) {
    const [transactions, cardTransactions, cardInstallments, transferTransactions] = await Promise.all([
      categorySpendingRepository.findUnplannedExpenseTransactions(workspaceId, categoryIds, startDate, endDate),
      essentialCategoryId
        ? Promise.resolve([])
        : categorySpendingRepository.findCardExpenseTransactions(workspaceId, startDate, endDate),
      essentialCategoryId
        ? Promise.resolve([])
        : categorySpendingRepository.findUnplannedCardInstallments(workspaceId, categoryIds, referenceMonth, referenceYear),
      emergencyReserveCategoryId
        ? Promise.resolve([])
        : categorySpendingRepository.findTransferTransactions(workspaceId, startDate, endDate),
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

  private groupExpensesByCategory(expenses: EffectiveExpense[]) {
    const result = new Map<string, number>();

    expenses.forEach((expense) => {
      if (!expense.budgetCategoryId) {
        return;
      }

      result.set(expense.budgetCategoryId, (result.get(expense.budgetCategoryId) ?? 0) + expense.amount);
    });

    return result;
  }

  private findEssentialCategoryId(items: PlanItemWithCategory[]) {
    const essentialNames = new Set(["essencial", "essenciais", "gasto essencial", "gastos essenciais"]);
    const essentialItem = items.find((item) => essentialNames.has(this.normalizeCategoryName(item.category.name)));

    return essentialItem?.categoryId ?? null;
  }

  private findEmergencyReserveCategoryId(items: PlanItemWithCategory[]) {
    const reserveNames = new Set([
      "reserva",
      "reserva emergencia",
      "reserva de emergencia",
      "reserva emergencial",
    ]);
    const reserveItem = items.find((item) => reserveNames.has(this.normalizeCategoryName(item.category.name)));

    return reserveItem?.categoryId ?? null;
  }

  private isUnplannedCategory(categoryId: string | null, plannedCategoryIds: string[]) {
    return !categoryId || !plannedCategoryIds.includes(categoryId);
  }

  private normalizeCategoryName(name: string) {
    return name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();
  }

  private getStatus(usagePercentage: number): CategorySpendingStatus {
    if (usagePercentage >= 100) return "EXCEEDED";
    if (usagePercentage >= 90) return "CRITICAL";
    if (usagePercentage >= 70) return "WARNING";
    return "NORMAL";
  }

  private getPeriodRange(referenceMonth: number, referenceYear: number) {
    return {
      startDate: new Date(referenceYear, referenceMonth - 1, 1),
      endDate: new Date(referenceYear, referenceMonth, 1),
    };
  }
}

export const categorySpendingService = new CategorySpendingService();
