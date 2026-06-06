import { prisma } from "../../shared/database/prisma";
import { AppError } from "../../shared/errors/AppError";

import { accountsRepository } from "../accounts/accounts.repository";
import { transactionsRepository } from "./transactions.repository";

import { CreateTransactionDTO } from "./transactions.types";

export class TransactionsService {
  async create(
    workspaceId: string,
    data: CreateTransactionDTO
  ) {
    if (
      data.type === "INCOME" &&
      !data.destinationAccountId
    ) {
      throw new AppError(
        "Receitas precisam de uma conta de destino",
        400
      );
    }

    if (
      data.type === "EXPENSE" &&
      !data.sourceAccountId
    ) {
      throw new AppError(
        "Despesas precisam de uma conta de origem",
        400
      );
    }

    if (
      data.type === "TRANSFER" &&
      (!data.sourceAccountId ||
        !data.destinationAccountId)
    ) {
      throw new AppError(
        "Transferências precisam de conta de origem e destino",
        400
      );
    }

    if (
      data.type === "TRANSFER" &&
      data.sourceAccountId ===
        data.destinationAccountId
    ) {
      throw new AppError(
        "Contas de origem e destino devem ser diferentes",
        400
      );
    }

    return prisma.$transaction(async (tx) => {
      if (
        data.type === "INCOME" &&
        data.destinationAccountId
      ) {
        await accountsRepository.increaseBalance(
          data.destinationAccountId,
          data.amount,
          tx
        );
      }

      if (
        data.type === "EXPENSE" &&
        data.sourceAccountId
      ) {
        await accountsRepository.decreaseBalance(
          data.sourceAccountId,
          data.amount,
          tx
        );
      }

      if (
        data.type === "TRANSFER" &&
        data.sourceAccountId &&
        data.destinationAccountId
      ) {
        await accountsRepository.decreaseBalance(
          data.sourceAccountId,
          data.amount,
          tx
        );

        await accountsRepository.increaseBalance(
          data.destinationAccountId,
          data.amount,
          tx
        );
      }

      return transactionsRepository.create(
        {
          workspaceId,
          type: data.type,
          amount: data.amount,
          description: data.description,
          sourceAccountId: data.sourceAccountId,
          destinationAccountId:
            data.destinationAccountId,
          notes: data.notes,
          transactionDate:
            data.transactionDate,
        },
        tx
      );
    });
  }

  async findAll(workspaceId: string) {
  return transactionsRepository.findAllByWorkspace(workspaceId);
  }
}

export const transactionsService =
  new TransactionsService();