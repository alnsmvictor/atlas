import { Prisma } from "@prisma/client";
import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class CategorySpendingRepository {
  async create(
    data: {
      workspaceId: string;
      referenceMonth: number;
      referenceYear: number;
      baseAmount: number;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.categorySpendingPlan.create({
      data,
      include: this.planInclude,
    });
  }

  async findByPeriod(workspaceId: string, referenceMonth: number, referenceYear: number) {
    return prisma.categorySpendingPlan.findFirst({
      where: {
        workspaceId,
        referenceMonth,
        referenceYear,
      },
      include: this.planInclude,
    });
  }

  async findById(id: string, workspaceId: string, tx: PrismaTransaction = prisma) {
    return tx.categorySpendingPlan.findFirst({
      where: {
        id,
        workspaceId,
      },
      include: this.planInclude,
    });
  }

  async update(
    id: string,
    data: {
      baseAmount: number;
      referenceMonth: number;
      referenceYear: number;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.categorySpendingPlan.update({
      where: {
        id,
      },
      data,
      include: this.planInclude,
    });
  }

  async delete(id: string, tx: PrismaTransaction = prisma) {
    return tx.categorySpendingPlan.delete({
      where: {
        id,
      },
    });
  }

  async replaceItems(
    planId: string,
    items: { categoryId: string; percentage: number }[],
    tx: PrismaTransaction = prisma
  ) {
    await tx.categorySpendingPlanItem.deleteMany({
      where: {
        planId,
      },
    });

    await tx.categorySpendingPlanItem.createMany({
      data: items.map((item) => ({
        planId,
        categoryId: item.categoryId,
        percentage: item.percentage,
      })),
    });
  }

  async findExpenseCategories(workspaceId: string, categoryIds: string[], tx: PrismaTransaction = prisma) {
    return tx.category.findMany({
      where: {
        id: {
          in: categoryIds,
        },
        workspaceId,
        type: "EXPENSE",
      },
      select: {
        id: true,
      },
    });
  }

  /**
   * O que conta no mês é a data da compra, paga pela conta ou pelo cartão. Transferência só entra
   * quando a pessoa escolheu a categoria nela, como quem separa dinheiro para a reserva.
   */
  async findSpending(workspaceId: string, categoryIds: string[], startDate: Date, endDate: Date) {
    return prisma.transaction.findMany({
      where: {
        ...this.spendingWhere(workspaceId, startDate, endDate),
        type: {
          in: ["EXPENSE", "TRANSFER"],
        },
        categoryId: {
          in: categoryIds,
        },
      },
      select: {
        id: true,
        categoryId: true,
        amount: true,
        description: true,
        transactionDate: true,
        type: true,
        status: true,
        kind: true,
        card: true,
        sourceAccount: true,
        destinationAccount: true,
      },
      orderBy: {
        transactionDate: "desc",
      },
    });
  }

  async sumUnplannedSpending(workspaceId: string, plannedCategoryIds: string[], startDate: Date, endDate: Date) {
    const { _sum } = await prisma.transaction.aggregate({
      where: {
        ...this.spendingWhere(workspaceId, startDate, endDate),
        type: "EXPENSE",
        OR: [
          {
            categoryId: null,
          },
          {
            categoryId: {
              notIn: plannedCategoryIds,
            },
          },
        ],
      },
      _sum: {
        amount: true,
      },
    });

    return Number(_sum.amount ?? 0);
  }

  private spendingWhere(workspaceId: string, startDate: Date, endDate: Date) {
    return {
      workspaceId,
      status: {
        not: "CANCELED",
      },
      kind: {
        in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
      },
      transactionDate: {
        gte: startDate,
        lt: endDate,
      },
    } satisfies Prisma.TransactionWhereInput;
  }

  private readonly planInclude = {
    items: {
      include: {
        category: true,
      },
      orderBy: {
        createdAt: "asc" as const,
      },
    },
  };
}

export const categorySpendingRepository = new CategorySpendingRepository();
