import { accountsRepository } from "../accounts/accounts.repository";
import { investmentContributionsRepository } from "../investment-contributions/investment-contributions.repository";
import { prisma } from "../../shared/database/prisma";
import { AppError } from "../../shared/errors/AppError";
import {
  CreateInvestmentDTO,
  InvestmentContributionDTO,
  UpdateInvestmentDTO,
  UpdateInvestmentValueDTO,
} from "./investments.types";
import { investmentsRepository } from "./investments.repository";

const PRISMA_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

type InvestmentRecord = NonNullable<Awaited<ReturnType<typeof investmentsRepository.findById>>>;

export class InvestmentsService {
  async create(workspaceId: string, data: CreateInvestmentDTO) {
    return prisma.$transaction(async (tx) => {
      if (data.accountId) {
        const account = await accountsRepository.findById(data.accountId, workspaceId, tx);

        if (!account) {
          throw new AppError("Conta nao encontrada", 404);
        }
      }

      const investedAmount = data.investedAmount;
      const investment = await investmentsRepository.create(
        {
          workspaceId,
          accountId: data.accountId,
          name: data.name,
          institution: data.institution,
          type: data.type,
          investedAmount,
          currentAmount: data.currentAmount ?? investedAmount,
          indexType: data.indexType ?? "NONE",
          indexPercent: data.indexType === "NONE" ? undefined : data.indexPercent,
          investmentDate: this.toCalendarDate(data.investmentDate),
          maturityDate: data.maturityDate ? this.toCalendarDate(data.maturityDate) : undefined,
          liquidity: data.liquidity,
          quantity: data.quantity,
          averagePrice: data.averagePrice,
          notes: data.notes,
          color: data.color,
          icon: data.icon,
        },
        tx
      );

      if (investedAmount > 0) {
        await investmentContributionsRepository.create(
          {
            workspaceId,
            investmentId: investment.id,
            type: "CONTRIBUTION",
            amount: investedAmount,
            referenceDate: this.toCalendarDate(data.investmentDate),
            notes: "Aporte inicial",
          },
          tx
        );
      }

      const createdInvestment = await investmentsRepository.findById(investment.id, workspaceId, tx);

      if (!createdInvestment) {
        throw new AppError("Investimento nao encontrado", 404);
      }

      return this.toViewModel(createdInvestment);
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  async findAll(workspaceId: string) {
    const investments = await investmentsRepository.findAllByWorkspace(workspaceId);
    const statusPriority = {
      ACTIVE: 0,
      REDEEMED: 1,
      CLOSED: 2,
    };

    return investments
      .sort((current, next) => {
        const statusOrder = statusPriority[current.status] - statusPriority[next.status];

        if (statusOrder !== 0) {
          return statusOrder;
        }

        return next.createdAt.getTime() - current.createdAt.getTime();
      })
      .map((investment) => this.toViewModel(investment));
  }

  async findById(id: string, workspaceId: string) {
    const investment = await investmentsRepository.findById(id, workspaceId);

    if (!investment) {
      throw new AppError("Investimento nao encontrado", 404);
    }

    return this.toViewModel(investment);
  }

  async update(id: string, workspaceId: string, data: UpdateInvestmentDTO) {
    const investment = await investmentsRepository.findById(id, workspaceId);

    if (!investment) {
      throw new AppError("Investimento nao encontrado", 404);
    }

    if (data.accountId) {
      const account = await accountsRepository.findById(data.accountId, workspaceId);

      if (!account) {
        throw new AppError("Conta nao encontrada", 404);
      }
    }

    const updatedInvestment = await investmentsRepository.update(id, {
      accountId: data.accountId ?? null,
      name: data.name,
      institution: data.institution ?? null,
      type: data.type,
      investedAmount: data.investedAmount,
      currentAmount: data.currentAmount ?? Number(investment.currentAmount),
      indexType: data.indexType ?? "NONE",
      indexPercent: data.indexType === "NONE" ? null : data.indexPercent ?? null,
      investmentDate: this.toCalendarDate(data.investmentDate),
      maturityDate: data.maturityDate ? this.toCalendarDate(data.maturityDate) : null,
      liquidity: data.liquidity ?? null,
      quantity: data.quantity ?? null,
      averagePrice: data.averagePrice ?? null,
      notes: data.notes ?? null,
      status: data.status,
      color: data.color ?? null,
      icon: data.icon ?? null,
    });

    return this.toViewModel(updatedInvestment);
  }

  async delete(id: string, workspaceId: string) {
    const investment = await investmentsRepository.findById(id, workspaceId);

    if (!investment) {
      throw new AppError("Investimento nao encontrado", 404);
    }

    await prisma.$transaction(async (tx) => {
      await investmentContributionsRepository.deleteByInvestment(id, tx);
      await investmentsRepository.delete(id, tx);
    }, PRISMA_TRANSACTION_OPTIONS);

    return {
      message: "Investimento removido com sucesso",
    };
  }

  async addContribution(investmentId: string, workspaceId: string, data: InvestmentContributionDTO) {
    return prisma.$transaction(async (tx) => {
      const investment = await investmentsRepository.findById(investmentId, workspaceId, tx);

      if (!investment) {
        throw new AppError("Investimento nao encontrado", 404);
      }

      const amount = data.amount;
      await investmentContributionsRepository.create(
        {
          workspaceId,
          investmentId,
          type: "CONTRIBUTION",
          amount,
          referenceDate: this.toCalendarDate(data.referenceDate),
          notes: data.notes,
        },
        tx
      );

      const updatedInvestment = await investmentsRepository.updateAmounts(
        investmentId,
        {
          investedAmount: Number(investment.investedAmount) + amount,
          currentAmount: Number(investment.currentAmount) + amount,
        },
        tx
      );

      return this.toViewModel(updatedInvestment);
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  async withdraw(investmentId: string, workspaceId: string, data: InvestmentContributionDTO) {
    return prisma.$transaction(async (tx) => {
      const investment = await investmentsRepository.findById(investmentId, workspaceId, tx);

      if (!investment) {
        throw new AppError("Investimento nao encontrado", 404);
      }

      const currentAmount = Number(investment.currentAmount);

      if (data.amount > currentAmount) {
        throw new AppError("Valor do resgate excede o valor atual do investimento", 400);
      }

      await investmentContributionsRepository.create(
        {
          workspaceId,
          investmentId,
          type: "WITHDRAWAL",
          amount: data.amount,
          referenceDate: this.toCalendarDate(data.referenceDate),
          notes: data.notes,
        },
        tx
      );

      const updatedInvestment = await investmentsRepository.updateAmounts(
        investmentId,
        {
          currentAmount: currentAmount - data.amount,
        },
        tx
      );

      return this.toViewModel(updatedInvestment);
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  async updateValue(investmentId: string, workspaceId: string, data: UpdateInvestmentValueDTO) {
    const investment = await investmentsRepository.findById(investmentId, workspaceId);

    if (!investment) {
      throw new AppError("Investimento nao encontrado", 404);
    }

    const updatedInvestment = await investmentsRepository.updateAmounts(investmentId, {
      currentAmount: data.currentAmount,
    });

    return this.toViewModel(updatedInvestment);
  }

  async getSummary(workspaceId: string) {
    const investments = (await investmentsRepository.findAllByWorkspace(workspaceId))
      .filter((investment) => investment.status === "ACTIVE");

    const totalInvested = investments.reduce(
      (total, investment) => total + Number(investment.investedAmount),
      0
    );
    const currentPortfolioValue = investments.reduce(
      (total, investment) => total + Number(investment.currentAmount),
      0
    );
    const totalYield = currentPortfolioValue - totalInvested;
    const profitability = totalInvested > 0 ? (totalYield / totalInvested) * 100 : 0;

    return {
      totalInvested,
      currentPortfolioValue,
      totalYield,
      profitability: this.roundPercent(profitability),
      activeInvestments: investments.length,
    };
  }

  async getDistribution(workspaceId: string) {
    const investments = (await investmentsRepository.findAllByWorkspace(workspaceId))
      .filter((investment) => investment.status === "ACTIVE");
    const total = investments.reduce((sum, investment) => sum + Number(investment.currentAmount), 0);
    const grouped = new Map<string, number>();

    investments.forEach((investment) => {
      grouped.set(
        investment.type,
        (grouped.get(investment.type) ?? 0) + Number(investment.currentAmount)
      );
    });

    return Array.from(grouped.entries()).map(([type, amount]) => ({
      type,
      amount,
      percentage: total > 0 ? this.roundPercent((amount / total) * 100) : 0,
    }));
  }

  async getContributions(investmentId: string, workspaceId: string) {
    const investment = await investmentsRepository.findById(investmentId, workspaceId);

    if (!investment) {
      throw new AppError("Investimento nao encontrado", 404);
    }

    return investmentContributionsRepository.findAllByInvestment(investmentId, workspaceId);
  }

  private toViewModel(investment: InvestmentRecord) {
    const investedAmount = Number(investment.investedAmount);
    const currentAmount = Number(investment.currentAmount);
    const yieldAmount = currentAmount - investedAmount;
    const profitability = investedAmount > 0 ? (yieldAmount / investedAmount) * 100 : 0;

    return {
      ...investment,
      yieldAmount,
      profitability: this.roundPercent(profitability),
    };
  }

  private roundPercent(value: number) {
    return Number(value.toFixed(2));
  }

  private toCalendarDate(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  }
}

export const investmentsService = new InvestmentsService();
