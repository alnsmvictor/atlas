import { prisma } from "../../shared/database/prisma";

export class DashboardRepository {
  async getAccountsBalance(workspaceId: string) {
    return prisma.account.aggregate({
      where: {
        workspaceId,
        isActive: true,
      },
      _sum: {
        currentBalance: true,
      },
      _count: {
        id: true,
      },
    });
  }

  async getTransactionsSummary(workspaceId: string, startDate?: Date, endDate?: Date) {
    return prisma.transaction.groupBy({
      by: ["type"],
      where: {
        workspaceId,
        transactionDate: startDate && endDate ? {
          gte: startDate,
          lt: endDate,
        } : undefined,
        status: {
          not: "CANCELED",
        },
        kind: {
          in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
        },
      },
      _sum: {
        amount: true,
      },
      _count: {
        id: true,
      },
    });
  }

  async getExpensesByCategory(workspaceId: string, startDate?: Date, endDate?: Date) {
    return prisma.transaction.groupBy({
      by: ["categoryId"],
      where: {
        workspaceId,
        type: "EXPENSE",
        cardId: null,
        sourceAccountId: {
          not: null,
        },
        transactionDate: startDate && endDate ? {
          gte: startDate,
          lt: endDate,
        } : undefined,
        status: {
          not: "CANCELED",
        },
        kind: {
          in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
        },
      },
      _sum: {
        amount: true,
      },
      _count: {
        id: true,
      },
    });
  }

  async getCategoriesByIds(ids: string[]) {
    return prisma.category.findMany({
      where: {
        id: {
          in: ids,
        },
      },
    });
  }

  async getRecentTransactions(workspaceId: string, startDate?: Date, endDate?: Date) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        transactionDate: startDate && endDate ? {
          gte: startDate,
          lt: endDate,
        } : undefined,
        status: {
          not: "CANCELED",
        },
        kind: {
          in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
        },
      },
      orderBy: {
        transactionDate: "desc",
      },
      take: 5,
      include: {
        category: true,
        sourceAccount: true,
        destinationAccount: true,
        card: true,
        installments: {
          take: 1,
          orderBy: {
            installmentNumber: "asc",
          },
        },
      },
    });
  }

  async getBalancesByAccount(workspaceId: string) {
    return prisma.account.findMany({
      where: {
        workspaceId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        institution: true,
        type: true,
        currentBalance: true,
        color: true,
        icon: true,
      },
      orderBy: {
        currentBalance: "desc",
      },
    });
  }

  async getMonthlyCashFlow(workspaceId: string, startDate?: Date, endDate?: Date) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        transactionDate: startDate && endDate ? {
          gte: startDate,
          lt: endDate,
        } : undefined,
        status: {
          not: "CANCELED",
        },
        kind: {
          in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
        },
        OR: [
          {
            type: "INCOME",
          },
          {
            type: "EXPENSE",
            cardId: null,
            sourceAccountId: {
              not: null,
            },
          },
        ],
      },
      select: {
        type: true,
        amount: true,
        transactionDate: true,
        cardId: true,
      },
      orderBy: {
        transactionDate: "asc",
      },
    });
  }

  async getExpenseSummaryTransactions(workspaceId: string, startDate: Date, endDate: Date) {
    const accountExpenses = await prisma.transaction.aggregate({
      where: {
        workspaceId,
        type: "EXPENSE",
        cardId: null,
        sourceAccountId: {
          not: null,
        },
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
      },
      _sum: {
        amount: true,
      },
    });

    return {
      realized: accountExpenses._sum.amount ?? 0,
      accountExpenses: accountExpenses._sum.amount ?? 0,
    };
  }

  async getCardInvoicesForPeriod(
    workspaceId: string,
    startDate: Date,
    endDate: Date,
    referenceMonth: number,
    referenceYear: number
  ) {
    return prisma.cardInvoice.findMany({
      where: {
        workspaceId,
        OR: [
          {
            dueDate: {
              gte: startDate,
              lt: endDate,
            },
          },
          {
            referenceMonth,
            referenceYear,
          },
        ],
        card: {
          status: {
            not: "INACTIVE",
          },
        },
      },
      select: {
        id: true,
        cardId: true,
        totalAmount: true,
        openingDate: true,
        closingDate: true,
        dueDate: true,
        referenceMonth: true,
        referenceYear: true,
        installments: {
          select: {
            amount: true,
            totalInstallments: true,
            transaction: {
              select: {
                categoryId: true,
              },
            },
          },
        },
      },
      orderBy: {
        dueDate: "asc",
      },
    });
  }

  async getCardExpenseTotal(workspaceId: string, startDate: Date, endDate: Date) {
    return prisma.transaction.aggregate({
      where: {
        workspaceId,
        type: "EXPENSE",
        cardId: {
          not: null,
        },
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
      },
      _sum: {
        amount: true,
      },
    });
  }

  async getCardExpensesByCategory(workspaceId: string, cardId: string, startDate: Date, endDate: Date) {
    return prisma.transaction.groupBy({
      by: ["categoryId"],
      where: {
        workspaceId,
        cardId,
        type: "EXPENSE",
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
      },
      _sum: {
        amount: true,
      },
      _count: {
        id: true,
      },
    });
  }

  async getCardExpensesForInvoiceCycle(workspaceId: string, cardId: string, startDate: Date, endDate: Date) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        cardId,
        type: "EXPENSE",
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
      },
      select: {
        categoryId: true,
        amount: true,
      },
    });
  }

  async getCardExpensesForCategoryPeriod(workspaceId: string, startDate: Date, endDate: Date) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        type: "EXPENSE",
        cardId: {
          not: null,
        },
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
      },
      select: {
        categoryId: true,
        amount: true,
        installments: {
          take: 1,
          select: {
            totalInstallments: true,
          },
          orderBy: {
            installmentNumber: "asc",
          },
        },
      },
    });
  }

}

export const dashboardRepository = new DashboardRepository();
