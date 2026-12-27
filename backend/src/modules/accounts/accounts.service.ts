import { accountsRepository } from "./accounts.repository";
import { CreateAccountDTO, UpdateAccountDTO } from "./accounts.types";
import { AppError } from "../../shared/errors/AppError";
import { prisma } from "../../shared/database/prisma";
import { today } from "../../shared/utils/dates";
import { subscriptionsRepository } from "../subscriptions/subscriptions.repository";
import { transactionsRepository } from "../transactions/transactions.repository";

const PRISMA_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

export class AccountsService {
  async create(workspaceId: string, data: CreateAccountDTO) {
    const account = await accountsRepository.create({
      workspaceId,
      name: data.name,
      institution: data.institution,
      type: data.type,
      currency: data.currency,
      description: data.description,
      initialBalance: data.initialBalance,
      currentBalance: data.initialBalance,
      color: data.color,
      icon: data.icon,
    });

    return account;
  }

  async findAll(workspaceId: string) {
    return accountsRepository.findAllByWorkspace(workspaceId);
  }

  async findById(id: string, workspaceId: string) {
  const account = await accountsRepository.findById(id, workspaceId);

  if (!account) {
    throw new AppError("Conta não encontrada", 404);
  }

  return account;
  }

  async update(id: string, workspaceId: string, data: UpdateAccountDTO) {
    const account = await accountsRepository.findById(id, workspaceId);

    if (!account) {
      throw new AppError("Conta nao encontrada", 404);
    }

    return prisma.$transaction(async (tx) => {
      const updatedAccount = await accountsRepository.update(
        id,
        {
          name: data.name,
          institution: data.institution ?? null,
          type: data.type,
          currency: data.currency,
          description: data.description ?? null,
          initialBalance: Number(account.initialBalance),
          color: data.color,
          icon: data.icon,
          isActive: data.isActive,
        },
        tx
      );

      if (typeof data.currentBalance === "number") {
        const currentBalance = Number(account.currentBalance);
        const adjustment = Number((data.currentBalance - currentBalance).toFixed(2));

        if (adjustment !== 0) {
          if (adjustment > 0) {
            await accountsRepository.increaseBalance(id, adjustment, tx);
          } else {
            await accountsRepository.decreaseBalance(id, Math.abs(adjustment), tx);
          }

          await transactionsRepository.create(
            {
              workspaceId,
              type: adjustment > 0 ? "INCOME" : "EXPENSE",
              status: "PAID",
              kind: "ACCOUNT_BALANCE_ADJUSTMENT",
              amount: Math.abs(adjustment),
              description: "Ajuste de saldo",
              destinationAccountId: adjustment > 0 ? id : undefined,
              sourceAccountId: adjustment < 0 ? id : undefined,
              transactionDate: today(),
              notes: `Saldo ajustado de ${currentBalance.toFixed(2)} para ${data.currentBalance.toFixed(2)}`,
            },
            tx
          );
        }
      }

      return accountsRepository.findById(updatedAccount.id, workspaceId, tx);
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  async delete(id: string, workspaceId: string) {
    const account = await accountsRepository.findById(id, workspaceId);

    if (!account) {
      throw new AppError("Conta nao encontrada", 404);
    }

    await prisma.$transaction(async (tx) => {
      await accountsRepository.deactivate(id, tx);
      await subscriptionsRepository.pauseAll({ workspaceId, accountId: id }, tx);
    }, PRISMA_TRANSACTION_OPTIONS);

    return {
      message: "Conta removida com sucesso",
    };
  }
}

export const accountsService = new AccountsService();
