import { prisma } from "../../shared/database/prisma";
import { AppError } from "../../shared/errors/AppError";
import { accountsRepository } from "../accounts/accounts.repository";
import { categoriesRepository } from "../categories/categories.repository";
import { transactionsRepository } from "./transactions.repository";
import { CreateTransactionDTO, UpdateTransactionDTO } from "./transactions.types";
type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class TransactionsService {
  async create(
    workspaceId: string,
    data: CreateTransactionDTO
  ) {
    await this.validateTransactionData(workspaceId, data);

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
          categoryId: data.categoryId,
        },
        tx
      );
    });
  }

  async findAll(workspaceId: string) {
    return transactionsRepository.findAllByWorkspace(workspaceId);
  }

  private async revertTransactionImpact(
    transaction: {
      type: "INCOME" | "EXPENSE" | "TRANSFER";
      amount: number;
      sourceAccountId: string | null;
      destinationAccountId: string | null;
    },
    tx: PrismaTransaction
  ) {
    if (transaction.type === "INCOME" && transaction.destinationAccountId) {
      await accountsRepository.decreaseBalance(
        transaction.destinationAccountId,
        transaction.amount,
        tx
      );
    }

    if (transaction.type === "EXPENSE" && transaction.sourceAccountId) {
      await accountsRepository.increaseBalance(
        transaction.sourceAccountId,
        transaction.amount,
        tx
      );
    }

    if (
      transaction.type === "TRANSFER" &&
      transaction.sourceAccountId &&
      transaction.destinationAccountId
    ) {
      await accountsRepository.increaseBalance(
        transaction.sourceAccountId,
        transaction.amount,
        tx
      );

      await accountsRepository.decreaseBalance(
        transaction.destinationAccountId,
        transaction.amount,
        tx
      );
    }
  }

  private async applyTransactionImpact(
    transaction: {
      type: "INCOME" | "EXPENSE" | "TRANSFER";
      amount: number;
      sourceAccountId?: string;
      destinationAccountId?: string;
    },
    tx: PrismaTransaction
  ) {
    if (transaction.type === "INCOME" && transaction.destinationAccountId) {
      await accountsRepository.increaseBalance(
        transaction.destinationAccountId,
        transaction.amount,
        tx
      );
    }

    if (transaction.type === "EXPENSE" && transaction.sourceAccountId) {
      await accountsRepository.decreaseBalance(
        transaction.sourceAccountId,
        transaction.amount,
        tx
      );
    }

    if (
      transaction.type === "TRANSFER" &&
      transaction.sourceAccountId &&
      transaction.destinationAccountId
    ) {
      await accountsRepository.decreaseBalance(
        transaction.sourceAccountId,
        transaction.amount,
        tx
      );

      await accountsRepository.increaseBalance(
        transaction.destinationAccountId,
        transaction.amount,
        tx
      );
    }
  }

  async update(id: string, workspaceId: string, data: UpdateTransactionDTO) {
    const transaction = await transactionsRepository.findById(id, workspaceId);

    if (!transaction) {
      throw new AppError("Transação não encontrada", 404);
    }

    await this.validateTransactionData(workspaceId, data);

    return prisma.$transaction(async (tx) => {
      await this.revertTransactionImpact(
        {
          type: transaction.type,
          amount: Number(transaction.amount),
          sourceAccountId: transaction.sourceAccountId,
          destinationAccountId: transaction.destinationAccountId,
        },
        tx
      );

      const updatedTransaction = await transactionsRepository.update(
        id,
        {
          type: data.type,
          amount: data.amount,
          description: data.description,
          sourceAccountId: data.sourceAccountId,
          destinationAccountId: data.destinationAccountId,
          categoryId: data.categoryId,
          notes: data.notes,
          transactionDate: data.transactionDate,
        },
        tx
      );

      await this.applyTransactionImpact(
        {
          type: data.type,
          amount: data.amount,
          sourceAccountId: data.sourceAccountId,
          destinationAccountId: data.destinationAccountId,
        },
        tx
      );

      return updatedTransaction;
    });
  }

  private async validateTransactionData(workspaceId: string, data: CreateTransactionDTO | UpdateTransactionDTO) {
    if (data.type === "INCOME" && !data.destinationAccountId) {
      throw new AppError("Receitas precisam de uma conta de destino", 400);
    }

    if (data.type === "EXPENSE" && !data.sourceAccountId) {
      throw new AppError("Despesas precisam de uma conta de origem", 400);
    }

    if (data.type === "TRANSFER" && (!data.sourceAccountId || !data.destinationAccountId)) {
      throw new AppError("Transferências precisam de conta de origem e destino", 400);
    }

    if (data.type === "TRANSFER" && data.sourceAccountId === data.destinationAccountId) {
      throw new AppError("Contas de origem e destino devem ser diferentes", 400);
    }

    if (data.sourceAccountId) {
      const sourceAccount = await accountsRepository.findById(data.sourceAccountId, workspaceId);

      if (!sourceAccount) {
        throw new AppError("Conta de origem não encontrada", 404);
      }
    }

    if (data.destinationAccountId) {
      const destinationAccount = await accountsRepository.findById(data.destinationAccountId, workspaceId);

      if (!destinationAccount) {
        throw new AppError("Conta de destino não encontrada", 404);
      }
    }

    if (data.categoryId) {
      const category = await categoriesRepository.findById(data.categoryId, workspaceId);

      if (!category) {
        throw new AppError("Categoria não encontrada", 404);
      }
    }
  }

  async delete(id: string, workspaceId: string) {
    const transaction = await transactionsRepository.findById(id, workspaceId);

    if (!transaction) {
      throw new AppError("Transação não encontrada", 404);
    }

    return prisma.$transaction(async (tx) => {
      await this.revertTransactionImpact(
        {
          type: transaction.type,
          amount: Number(transaction.amount),
          sourceAccountId: transaction.sourceAccountId,
          destinationAccountId: transaction.destinationAccountId,
        },
        tx
      );

      await transactionsRepository.delete(id, tx);

      return {
        message: "Transação removida com sucesso",
      };
    });
  }
}

export const transactionsService = new TransactionsService();