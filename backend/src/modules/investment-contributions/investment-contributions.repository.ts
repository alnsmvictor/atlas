import { prisma } from "../../shared/database/prisma";
import { InvestmentContributionType } from "../investments/investments.types";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class InvestmentContributionsRepository {
  async create(
    data: {
      workspaceId: string;
      investmentId: string;
      type: InvestmentContributionType;
      amount: number;
      principalAmount?: number;
      transactionId?: string;
      referenceDate: Date;
      notes?: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.investmentContribution.create({
      data,
    });
  }

  async findAllByInvestment(investmentId: string, workspaceId: string, tx: PrismaTransaction = prisma) {
    return tx.investmentContribution.findMany({
      where: {
        investmentId,
        workspaceId,
      },
      orderBy: {
        referenceDate: "desc",
      },
    });
  }

  async findByTransaction(transactionId: string, tx: PrismaTransaction) {
    return tx.investmentContribution.findUnique({
      where: {
        transactionId,
      },
    });
  }

  async delete(id: string, tx: PrismaTransaction) {
    return tx.investmentContribution.delete({
      where: {
        id,
      },
    });
  }

  async deleteByInvestment(investmentId: string, tx: PrismaTransaction = prisma) {
    return tx.investmentContribution.deleteMany({
      where: {
        investmentId,
      },
    });
  }
}

export const investmentContributionsRepository = new InvestmentContributionsRepository();
