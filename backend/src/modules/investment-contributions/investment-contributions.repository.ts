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

  async deleteByInvestment(investmentId: string, tx: PrismaTransaction = prisma) {
    return tx.investmentContribution.deleteMany({
      where: {
        investmentId,
      },
    });
  }
}

export const investmentContributionsRepository = new InvestmentContributionsRepository();
