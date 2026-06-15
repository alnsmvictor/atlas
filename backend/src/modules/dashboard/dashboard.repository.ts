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

  async getTransactionsSummary(workspaceId: string) {
    return prisma.transaction.groupBy({
      by: ["type"],
      where: {
        workspaceId,
        status: "PAID",
      },
      _sum: {
        amount: true,
      },
      _count: {
        id: true,
      },
    });
  }

  async getExpensesByCategory(workspaceId: string) {
    return prisma.transaction.groupBy({
      by: ["categoryId"],
      where: {
        workspaceId,
        type: "EXPENSE",
        status: "PAID",
        categoryId: {
          not: null,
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

  async getRecentTransactions(workspaceId: string) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        status: "PAID",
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

  async getMonthlyCashFlow(workspaceId: string) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        status: "PAID",
        type: {
          in: ["INCOME", "EXPENSE"],
        },
      },
      select: {
        type: true,
        amount: true,
        transactionDate: true,
      },
      orderBy: {
        transactionDate: "asc",
      },
    });
  }

  async getProjectedCardExpensesByDueDate(workspaceId: string, startDate: Date, endDate: Date) {
    return prisma.cardInvoice.aggregate({
      where: {
        workspaceId,
        status: {
          in: ["OPEN", "CLOSED"],
        },
        dueDate: {
          gte: startDate,
          lt: endDate,
        },
      },
      _sum: {
        totalAmount: true,
      },
    });
  }
}

export const dashboardRepository = new DashboardRepository();
