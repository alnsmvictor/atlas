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

  /**
   * Pela data da compra, como em Gastos por categoria: os dois comparam com o mesmo limite.
   * `realized` deixa de fora o cartão, que só vira saída de dinheiro quando a fatura é paga.
   */
  async getExpensesByCategory(workspaceId: string, startDate: Date, endDate: Date, view: "realized" | "predicted") {
    return prisma.transaction.groupBy({
      by: ["categoryId"],
      where: {
        workspaceId,
        cardId: view === "realized" ? null : undefined,
        transactionDate: {
          gte: startDate,
          lt: endDate,
        },
        status: view === "realized" ? "PAID" : { not: "CANCELED" },
        kind: {
          in: ["STANDARD", "SUBSCRIPTION_CHARGE"],
        },
        // Transferência com categoria de despesa é dinheiro separado para ela.
        OR: [
          { type: "EXPENSE" },
          { type: "TRANSFER", category: { type: "EXPENSE" } },
        ],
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

  async getMonthlyCashFlow(workspaceId: string, startDate: Date, endDate: Date) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        transactionDate: {
          gte: startDate,
          lt: endDate,
        },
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
      },
      orderBy: {
        transactionDate: "asc",
      },
    });
  }

  async getExpenseSummaryTransactions(workspaceId: string, startDate: Date, endDate: Date) {
    const accountExpenses = await prisma.transaction.groupBy({
      by: ["status"],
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

    const total = (expenses: typeof accountExpenses) =>
      expenses.reduce((sum, item) => sum + Number(item._sum.amount ?? 0), 0);

    return {
      // O que está previsto para os próximos dias ainda não saiu da conta.
      realized: total(accountExpenses.filter((item) => item.status === "PAID")),
      accountExpenses: total(accountExpenses),
    };
  }

  /** A fatura pesa no mês em que vence, que é quando o dinheiro sai. */
  async getCardInvoicesForPeriod(
    workspaceId: string,
    startDate: Date,
    endDate: Date
  ) {
    return prisma.cardInvoice.findMany({
      where: {
        workspaceId,
        dueDate: {
          gte: startDate,
          lt: endDate,
        },
        // O que já foi pago continua no histórico, mesmo que o cartão tenha sido removido.
        OR: [
          { status: "PAID" },
          { card: { status: { not: "INACTIVE" } } },
        ],
      },
      select: {
        dueDate: true,
        totalAmount: true,
      },
      orderBy: {
        dueDate: "asc",
      },
    });
  }
}

export const dashboardRepository = new DashboardRepository();
