import { accountsRepository } from "../accounts/accounts.repository";
import { investmentContributionsRepository } from "../investment-contributions/investment-contributions.repository";
import { prisma } from "../../shared/database/prisma";
import { AppError } from "../../shared/errors/AppError";
import { transactionsRepository } from "../transactions/transactions.repository";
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

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type InvestmentRecord = NonNullable<Awaited<ReturnType<typeof investmentsRepository.findById>>>;

const toCents = (value: unknown) => Math.round(Number(value ?? 0) * 100);

export class InvestmentsService {
  async create(workspaceId: string, data: CreateInvestmentDTO) {
    return prisma.$transaction(async (tx) => {
      if (data.accountId) {
        const account = await accountsRepository.findById(data.accountId, workspaceId, tx);

        if (!account) {
          throw new AppError("Conta não encontrada", 404);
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
        const transactionId = await this.moveAccount(
          { type: "CONTRIBUTION", accountId: data.movementAccountId, workspaceId, amount: investedAmount, name: data.name, date: data.investmentDate, notes: data.notes },
          tx
        );

        await investmentContributionsRepository.create(
          {
            workspaceId,
            investmentId: investment.id,
            type: "CONTRIBUTION",
            amount: investedAmount,
            referenceDate: this.toCalendarDate(data.investmentDate),
            notes: "Aporte inicial",
            transactionId,
          },
          tx
        );
      }

      const createdInvestment = await investmentsRepository.findById(investment.id, workspaceId, tx);

      if (!createdInvestment) {
        throw new AppError("Investimento não encontrado", 404);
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
      throw new AppError("Investimento não encontrado", 404);
    }

    return this.toViewModel(investment);
  }

  async update(id: string, workspaceId: string, data: UpdateInvestmentDTO) {
    return prisma.$transaction(async (tx) => {
      const investment = await this.lockInvestment(id, workspaceId, tx);

      if (data.accountId && data.accountId !== investment.accountId) {
        const account = await accountsRepository.findById(data.accountId, workspaceId, tx);

        if (!account) {
          throw new AppError("Conta não encontrada", 404);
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
      }, tx);

      return this.toViewModel(updatedInvestment);
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  async delete(id: string, workspaceId: string) {
    const investment = await investmentsRepository.findById(id, workspaceId);

    if (!investment) {
      throw new AppError("Investimento não encontrado", 404);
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
      const investment = await this.lockInvestment(investmentId, workspaceId, tx);

      if (investment.status === "CLOSED") {
        throw new AppError("Este investimento está encerrado. Mude o status para ativo antes do aporte.", 400);
      }

      const amount = toCents(data.amount);
      const transactionId = await this.moveAccount(
        { type: "CONTRIBUTION", accountId: data.movementAccountId, workspaceId, amount: amount / 100, name: investment.name, date: data.referenceDate, notes: data.notes },
        tx
      );

      await investmentContributionsRepository.create(
        {
          workspaceId,
          investmentId,
          type: "CONTRIBUTION",
          amount: amount / 100,
          referenceDate: this.toCalendarDate(data.referenceDate),
          notes: data.notes,
          transactionId,
        },
        tx
      );

      const updatedInvestment = await investmentsRepository.updateAmounts(
        investmentId,
        {
          investedAmount: (toCents(investment.investedAmount) + amount) / 100,
          currentAmount: (toCents(investment.currentAmount) + amount) / 100,
          status: "ACTIVE",
        },
        tx
      );

      return this.toViewModel(updatedInvestment);
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  /** O resgate leva junto a mesma fração do valor investido: a rentabilidade do que fica não muda. */
  async withdraw(investmentId: string, workspaceId: string, data: InvestmentContributionDTO) {
    return prisma.$transaction(async (tx) => {
      const investment = await this.lockInvestment(investmentId, workspaceId, tx);
      const current = toCents(investment.currentAmount);
      const invested = toCents(investment.investedAmount);
      const amount = toCents(data.amount);

      if (amount > current) {
        throw new AppError("Valor do resgate excede o valor atual do investimento", 400);
      }

      const principal = Math.round((invested * amount) / current);
      const transactionId = await this.moveAccount(
        { type: "WITHDRAWAL", accountId: data.movementAccountId, workspaceId, amount: amount / 100, name: investment.name, date: data.referenceDate, notes: data.notes },
        tx
      );

      await investmentContributionsRepository.create(
        {
          workspaceId,
          investmentId,
          type: "WITHDRAWAL",
          amount: amount / 100,
          principalAmount: principal / 100,
          referenceDate: this.toCalendarDate(data.referenceDate),
          notes: data.notes,
          transactionId,
        },
        tx
      );

      const updatedInvestment = await investmentsRepository.updateAmounts(
        investmentId,
        {
          investedAmount: (invested - principal) / 100,
          currentAmount: (current - amount) / 100,
          status: amount === current && investment.status === "ACTIVE" ? "REDEEMED" : investment.status,
        },
        tx
      );

      return this.toViewModel(updatedInvestment);
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  /** Desfaz o aporte ou resgate ligado a uma transação. Se o investimento já foi excluído, só a conta muda. */
  async undoMovement(transactionId: string, workspaceId: string, tx: PrismaTransaction) {
    const movement = await investmentContributionsRepository.findByTransaction(transactionId, tx);

    if (!movement) {
      return;
    }

    const investment = await this.lockInvestment(movement.investmentId, workspaceId, tx);
    // Lido de novo porque outro pedido pode ter desfeito enquanto este esperava.
    const current = await investmentContributionsRepository.findByTransaction(transactionId, tx);

    if (!current) {
      throw new AppError("Esta movimentação já foi desfeita", 404);
    }

    const amount = toCents(current.amount);
    const isWithdrawal = current.type === "WITHDRAWAL";
    const investedAmount = toCents(investment.investedAmount) + (isWithdrawal ? toCents(current.principalAmount) : -amount);
    const currentAmount = toCents(investment.currentAmount) + (isWithdrawal ? amount : -amount);

    if (investedAmount < 0 || currentAmount < 0) {
      throw new AppError("Parte deste aporte já foi resgatada. Desfaça o resgate antes.", 409);
    }

    await investmentsRepository.updateAmounts(
      investment.id,
      {
        investedAmount: investedAmount / 100,
        currentAmount: currentAmount / 100,
        status: isWithdrawal && investment.status === "REDEEMED" ? "ACTIVE" : investment.status,
      },
      tx
    );
    await investmentContributionsRepository.delete(current.id, tx);
  }

  async updateValue(investmentId: string, workspaceId: string, data: UpdateInvestmentValueDTO) {
    return prisma.$transaction(async (tx) => {
      await this.lockInvestment(investmentId, workspaceId, tx);

      const updatedInvestment = await investmentsRepository.updateAmounts(
        investmentId,
        {
          currentAmount: data.currentAmount,
        },
        tx
      );

      return this.toViewModel(updatedInvestment);
    }, PRISMA_TRANSACTION_OPTIONS);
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
      throw new AppError("Investimento não encontrado", 404);
    }

    return investmentContributionsRepository.findAllByInvestment(investmentId, workspaceId);
  }

  private async lockInvestment(id: string, workspaceId: string, tx: PrismaTransaction) {
    await investmentsRepository.lock(id, tx);
    const investment = await investmentsRepository.findById(id, workspaceId, tx);

    if (!investment) {
      throw new AppError("Investimento não encontrado", 404);
    }

    return investment;
  }

  /** Tira da conta (aporte) ou devolve para ela (resgate). Sem conta, o dinheiro não passou pelo Atlas. */
  private async moveAccount(
    movement: {
      type: "CONTRIBUTION" | "WITHDRAWAL";
      accountId?: string;
      workspaceId: string;
      amount: number;
      name: string;
      date: Date;
      notes?: string;
    },
    tx: PrismaTransaction
  ) {
    const { accountId, workspaceId, amount, name } = movement;

    if (!accountId) {
      return undefined;
    }

    await accountsRepository.lock(accountId, tx);
    const account = await accountsRepository.findById(accountId, workspaceId, tx);

    if (!account) {
      throw new AppError("Conta não encontrada", 404);
    }

    const isContribution = movement.type === "CONTRIBUTION";

    if (isContribution && toCents(account.currentBalance) < toCents(amount)) {
      throw new AppError(`Saldo insuficiente em ${account.name}`, 400);
    }

    if (isContribution) {
      await accountsRepository.decreaseBalance(accountId, amount, tx);
    } else {
      await accountsRepository.increaseBalance(accountId, amount, tx);
    }

    const transaction = await transactionsRepository.create(
      {
        workspaceId,
        type: "TRANSFER",
        kind: "INVESTMENT",
        amount,
        description: `${isContribution ? "Aporte em" : "Resgate de"} ${name}`,
        sourceAccountId: isContribution ? accountId : undefined,
        destinationAccountId: isContribution ? undefined : accountId,
        notes: movement.notes,
        transactionDate: this.toCalendarDate(movement.date),
      },
      tx
    );

    return transaction.id;
  }

  private toViewModel(investment: InvestmentRecord) {
    const investedAmount = Number(investment.investedAmount);
    const currentAmount = Number(investment.currentAmount);
    const yieldAmount = currentAmount - investedAmount;
    const profitability = investedAmount > 0 ? (yieldAmount / investedAmount) * 100 : 0;

    // O que já saiu como lucro (ou prejuízo) nos resgates. Resgate antigo sem essa conta fica de fora.
    const realizedYield = investment.contributions.reduce(
      (total, entry) =>
        entry.type === "WITHDRAWAL" && entry.principalAmount !== null
          ? total + toCents(entry.amount) - toCents(entry.principalAmount)
          : total,
      0
    ) / 100;

    return {
      ...investment,
      yieldAmount,
      realizedYield,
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
