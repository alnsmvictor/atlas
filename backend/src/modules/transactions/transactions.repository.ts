import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class TransactionsRepository {
  async create(
    data: {
      workspaceId: string;
      type: "INCOME" | "EXPENSE" | "TRANSFER";
      amount: number;
      description: string;
      sourceAccountId?: string;
      destinationAccountId?: string;
      notes?: string;
      transactionDate: Date;
      categoryId?: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.transaction.create({
      data,
    });
  }

  async findAllByWorkspace(workspaceId: string) {
  return prisma.transaction.findMany({
    where: {
      workspaceId,
    },
    orderBy: {
      transactionDate: "desc",
    },
  });
}
}

export const transactionsRepository = new TransactionsRepository();