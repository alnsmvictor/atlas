import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class InstallmentsRepository {
  async createMany(
    data: {
      workspaceId: string;
      transactionId: string;
      invoiceId: string;
      installmentNumber: number;
      totalInstallments: number;
      amount: number;
    }[],
    tx: PrismaTransaction = prisma
  ) {
    return tx.installment.createMany({
      data,
    });
  }

  async findByTransaction(
    transactionId: string,
    workspaceId: string,
    tx: PrismaTransaction = prisma
  ) {
    return tx.installment.findMany({
      where: {
        transactionId,
        workspaceId,
      },
      orderBy: {
        installmentNumber: "asc",
      },
    });
  }

  async deleteByTransaction(
    transactionId: string,
    workspaceId: string,
    tx: PrismaTransaction = prisma
  ) {
    return tx.installment.deleteMany({
      where: {
        transactionId,
        workspaceId,
      },
    });
  }
}

export const installmentsRepository = new InstallmentsRepository();
