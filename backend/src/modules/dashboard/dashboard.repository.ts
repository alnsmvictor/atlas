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
}

export const dashboardRepository = new DashboardRepository();