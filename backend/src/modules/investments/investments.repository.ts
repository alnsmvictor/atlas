import { prisma } from "../../shared/database/prisma";
import { InvestmentIndexType, InvestmentStatus, InvestmentType } from "./investments.types";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class InvestmentsRepository {
  private readonly investmentInclude = {
    account: true,
    contributions: {
      orderBy: {
        referenceDate: "desc" as const,
      },
    },
  };

  async create(
    data: {
      workspaceId: string;
      accountId?: string;
      name: string;
      institution?: string;
      type: InvestmentType;
      investedAmount: number;
      currentAmount: number;
      indexType: InvestmentIndexType;
      indexPercent?: number;
      investmentDate: Date;
      maturityDate?: Date;
      liquidity?: string;
      quantity?: number;
      averagePrice?: number;
      notes?: string;
      color?: string;
      icon?: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.investment.create({
      data,
      include: this.investmentInclude,
    });
  }

  async findAllByWorkspace(workspaceId: string) {
    return prisma.investment.findMany({
      where: {
        workspaceId,
      },
      include: this.investmentInclude,
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  async findById(id: string, workspaceId: string, tx: PrismaTransaction = prisma) {
    return tx.investment.findFirst({
      where: {
        id,
        workspaceId,
      },
      include: this.investmentInclude,
    });
  }

  async update(
    id: string,
    data: {
      accountId?: string | null;
      name: string;
      institution?: string | null;
      type: InvestmentType;
      investedAmount: number;
      currentAmount: number;
      indexType: InvestmentIndexType;
      indexPercent?: number | null;
      investmentDate: Date;
      maturityDate?: Date | null;
      liquidity?: string | null;
      quantity?: number | null;
      averagePrice?: number | null;
      notes?: string | null;
      status: InvestmentStatus;
      color?: string | null;
      icon?: string | null;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.investment.update({
      where: {
        id,
      },
      data,
      include: this.investmentInclude,
    });
  }

  /** Segura o investimento até o fim da transação, para aportes simultâneos somarem um de cada vez. */
  async lock(id: string, tx: PrismaTransaction) {
    await tx.$queryRaw`SELECT "id" FROM "investments" WHERE "id" = ${id} FOR UPDATE`;
  }

  async updateAmounts(
    id: string,
    data: {
      investedAmount?: number;
      currentAmount?: number;
      status?: InvestmentStatus;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.investment.update({
      where: {
        id,
      },
      data,
      include: this.investmentInclude,
    });
  }

  async delete(id: string, tx: PrismaTransaction = prisma) {
    return tx.investment.delete({
      where: {
        id,
      },
    });
  }
}

export const investmentsRepository = new InvestmentsRepository();
