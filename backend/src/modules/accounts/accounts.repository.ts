import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class AccountsRepository {
  async create(
    data: {
      workspaceId: string;
      name: string;
      institution?: string;
      type: "CHECKING" | "SAVINGS" | "INVESTMENT" | "CASH";
      currency: string;
      description?: string;
      initialBalance: number;
      currentBalance: number;
      color?: string;
      icon?: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.account.create({
      data,
    });
  }

  async findAllByWorkspace(workspaceId: string) {
    return prisma.account.findMany({
      where: {
        workspaceId,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  async findById(id: string, workspaceId: string) {
  return prisma.account.findFirst({
    where: {
      id,
      workspaceId,
      isActive: true,
    },
  });
}
}

export const accountsRepository = new AccountsRepository();