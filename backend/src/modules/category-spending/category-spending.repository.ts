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

  async findExpenseTransactionsByCategories(
    workspaceId: string,
    categoryIds: string[],
    startDate: Date,
    endDate: Date
  ) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        type: "EXPENSE",
        status: {
          not: "CANCELED",
        },
        kind: {
          in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
        },
        categoryId: {
          in: categoryIds,
        },
        sourceAccountId: {
          not: null,
        },
        cardId: null,
        transactionDate: {
          gte: startDate,
          lt: endDate,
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

  async findCardExpenseTransactions(
    workspaceId: string,
    startDate: Date,
    endDate: Date
  ) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        type: "EXPENSE",
        status: {
          not: "CANCELED",
        },
        kind: {
          in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
        },
        cardId: {
          not: null,
        },
        installments: {
          none: {},
        },
        transactionDate: {
          gte: startDate,
          lt: endDate,
        },
        card: {
          status: {
            not: "INACTIVE",
          },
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

  async findCardInvoicesForPeriod(
    workspaceId: string,
    referenceMonth: number,
    referenceYear: number
  ) {
    return prisma.cardInvoice.findMany({
      where: {
        workspaceId,
        referenceMonth,
        referenceYear,
        card: {
          status: {
            not: "INACTIVE",
          },
        },
      },
      select: {
        id: true,
        totalAmount: true,
        dueDate: true,
        referenceMonth: true,
        referenceYear: true,
        card: {
          select: {
            id: true,
            name: true,
            institution: true,
          },
        },
      },
      orderBy: {
        dueDate: "desc",
      },
    });
  }

  async findCurrentCardInvoices(workspaceId: string) {
    const cards = await prisma.card.findMany({
      where: {
        workspaceId,
        status: {
          not: "INACTIVE",
        },
      },
      select: {
        invoices: {
          where: {
            status: {
              in: ["OPEN", "CLOSED", "OVERDUE"],
            },
            totalAmount: {
              gt: 0,
            },
          },
          select: {
            id: true,
            totalAmount: true,
            dueDate: true,
            referenceMonth: true,
            referenceYear: true,
            card: {
              select: {
                id: true,
                name: true,
                institution: true,
              },
            },
          },
          orderBy: {
            closingDate: "asc",
          },
          take: 1,
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return cards.flatMap((card) => card.invoices);
  }

  async findTransferTransactions(
    workspaceId: string,
    startDate: Date,
    endDate: Date
  ) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        type: "TRANSFER",
        status: {
          not: "CANCELED",
        },
        kind: "STANDARD",
        sourceAccountId: {
          not: null,
        },
        destinationAccountId: {
          not: null,
        },
        transactionDate: {
          gte: startDate,
          lt: endDate,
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

  async findCardInstallmentsByCategories(
    workspaceId: string,
    categoryIds: string[],
    referenceMonth: number,
    referenceYear: number
  ) {
    return prisma.installment.findMany({
      where: {
        workspaceId,
        invoice: {
          referenceMonth,
          referenceYear,
          card: {
            status: {
              not: "INACTIVE",
            },
          },
        },
        transaction: {
          workspaceId,
          type: "EXPENSE",
          status: {
            not: "CANCELED",
          },
          kind: {
            in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
          },
          cardId: {
            not: null,
          },
          categoryId: {
            in: categoryIds,
          },
        },
      },
      select: {
        amount: true,
        transaction: {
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
        },
      },
      orderBy: {
        transaction: {
          transactionDate: "desc",
        },
      },
    });
  }

  async findCardInstallments(
    workspaceId: string,
    referenceMonth: number,
    referenceYear: number
  ) {
    return prisma.installment.findMany({
      where: {
        workspaceId,
        invoice: {
          referenceMonth,
          referenceYear,
          card: {
            status: {
              not: "INACTIVE",
            },
          },
        },
        transaction: {
          workspaceId,
          type: "EXPENSE",
          status: {
            not: "CANCELED",
          },
          kind: {
            in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
          },
          cardId: {
            not: null,
          },
        },
      },
      select: {
        amount: true,
        transaction: {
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
        },
      },
      orderBy: {
        transaction: {
          transactionDate: "desc",
        },
      },
    });
  }

  async findUnplannedExpenseTransactions(
    workspaceId: string,
    excludedCategoryIds: string[],
    startDate: Date,
    endDate: Date
  ) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        type: "EXPENSE",
        status: {
          not: "CANCELED",
        },
        kind: {
          in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
        },
        OR: [
          {
            categoryId: null,
          },
          {
            categoryId: {
              notIn: excludedCategoryIds,
            },
          },
        ],
        cardId: null,
        sourceAccountId: {
          not: null,
        },
        transactionDate: {
          gte: startDate,
          lt: endDate,
        },
      },
      select: {
        amount: true,
      },
    });
  }

  async findUnplannedCardInstallments(
    workspaceId: string,
    excludedCategoryIds: string[],
    referenceMonth: number,
    referenceYear: number
  ) {
    return prisma.installment.findMany({
      where: {
        workspaceId,
        invoice: {
          referenceMonth,
          referenceYear,
          card: {
            status: {
              not: "INACTIVE",
            },
          },
        },
        transaction: {
          workspaceId,
          type: "EXPENSE",
          status: {
            not: "CANCELED",
          },
          kind: {
            in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
          },
          cardId: {
            not: null,
          },
          OR: [
            {
              categoryId: null,
            },
            {
              categoryId: {
                notIn: excludedCategoryIds,
              },
            },
          ],
        },
      },
      select: {
        amount: true,
      },
    });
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
