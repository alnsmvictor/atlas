import { prisma } from "../../shared/database/prisma";
import { Installment, Transaction } from "@prisma/client";
import { AppError } from "../../shared/errors/AppError";
import { accountsRepository } from "../accounts/accounts.repository";
import { cardInvoicesRepository } from "../card-invoices/card-invoices.repository";
import { cardInvoicesService } from "../card-invoices/card-invoices.service";
import { cardsRepository } from "../cards/cards.repository";
import { categoriesRepository } from "../categories/categories.repository";
import { installmentsRepository } from "../installments/installments.repository";
import { transactionsRepository } from "./transactions.repository";
import { CreateTransactionDTO, UpdateTransactionDTO } from "./transactions.types";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type TransactionWithInstallments = Transaction & { installments?: Installment[] };

const PRISMA_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

export class TransactionsService {
  async create(workspaceId: string, data: CreateTransactionDTO) {
    await this.validateTransactionData(workspaceId, data);

    return prisma.$transaction(async (tx) => {
      return this.createInTransaction(workspaceId, data, tx);
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  async createInTransaction(
    workspaceId: string,
    data: CreateTransactionDTO,
    tx: PrismaTransaction,
    kind: "STANDARD" | "ACCOUNT_BALANCE_ADJUSTMENT" | "CARD_INVOICE_PAYMENT" | "SUBSCRIPTION_CHARGE" = "STANDARD"
  ) {
      await this.applyTransactionImpact(
        {
          workspaceId,
          type: data.type,
          amount: data.amount,
          sourceAccountId: data.sourceAccountId,
          destinationAccountId: data.destinationAccountId,
          cardId: data.cardId,
          installmentsCount: data.installmentsCount,
          transactionDate: data.transactionDate,
        },
        tx
      );

      const createdTransaction = await transactionsRepository.create(
        {
          workspaceId,
          type: data.type,
          status: this.getTransactionStatus(data),
          amount: data.amount,
          description: data.description,
          sourceAccountId: data.sourceAccountId,
          destinationAccountId: data.destinationAccountId,
          cardId: data.cardId,
          notes: data.notes,
          transactionDate: data.transactionDate,
          categoryId: data.categoryId,
          kind,
        },
        tx
      );

      if (data.type === "EXPENSE" && data.cardId) {
        await this.createInstallments(
          {
            workspaceId,
            transactionId: createdTransaction.id,
            cardId: data.cardId,
            amount: data.amount,
            installmentsCount: data.installmentsCount ?? 1,
            transactionDate: data.transactionDate,
          },
          tx
        );
      }

      const transaction = await transactionsRepository.findById(
        createdTransaction.id,
        workspaceId,
        tx
      );

      return transaction ? this.withInstallmentsCount(transaction) : createdTransaction;
  }

  async findAll(workspaceId: string) {
    const transactions = await transactionsRepository.findAllByWorkspace(workspaceId);

    return transactions.map((transaction) => this.withInstallmentsCount(transaction));
  }

  async update(id: string, workspaceId: string, data: UpdateTransactionDTO) {
    const transaction = await transactionsRepository.findById(id, workspaceId);

    if (!transaction) {
      throw new AppError("Transação não encontrada", 404);
    }

    this.ensureStandardTransaction(transaction.kind);

    await this.validateTransactionData(workspaceId, data);

    return prisma.$transaction(async (tx) => {
      await this.revertTransactionImpact(
        {
          workspaceId,
          type: transaction.type,
          amount: Number(transaction.amount),
          sourceAccountId: transaction.sourceAccountId,
          destinationAccountId: transaction.destinationAccountId,
          cardId: transaction.cardId,
          transactionId: transaction.id,
          transactionDate: transaction.transactionDate,
        },
        tx
      );

      const updatedTransaction = await transactionsRepository.update(
        id,
        {
          type: data.type,
          status: this.getTransactionStatus(data),
          amount: data.amount,
          description: data.description,
          sourceAccountId: data.sourceAccountId ?? null,
          destinationAccountId: data.destinationAccountId ?? null,
          cardId: data.cardId ?? null,
          categoryId: data.categoryId ?? null,
          notes: data.notes ?? null,
          transactionDate: data.transactionDate,
        },
        tx
      );

      await this.applyTransactionImpact(
        {
          workspaceId,
          type: data.type,
          amount: data.amount,
          sourceAccountId: data.sourceAccountId,
          destinationAccountId: data.destinationAccountId,
          cardId: data.cardId,
          installmentsCount: data.installmentsCount,
          transactionDate: data.transactionDate,
        },
        tx
      );

      if (data.type === "EXPENSE" && data.cardId) {
        await this.createInstallments(
          {
            workspaceId,
            transactionId: updatedTransaction.id,
            cardId: data.cardId,
            amount: data.amount,
            installmentsCount: data.installmentsCount ?? 1,
            transactionDate: data.transactionDate,
          },
          tx
        );
      }

      const refreshedTransaction = await transactionsRepository.findById(
        updatedTransaction.id,
        workspaceId,
        tx
      );

      return refreshedTransaction ? this.withInstallmentsCount(refreshedTransaction) : updatedTransaction;
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  async delete(id: string, workspaceId: string) {
    const transaction = await transactionsRepository.findById(id, workspaceId);

    if (!transaction) {
      throw new AppError("Transação não encontrada", 404);
    }

    this.ensureStandardTransaction(transaction.kind);

    return prisma.$transaction(async (tx) => {
      await this.revertTransactionImpact(
        {
          workspaceId,
          type: transaction.type,
          amount: Number(transaction.amount),
          sourceAccountId: transaction.sourceAccountId,
          destinationAccountId: transaction.destinationAccountId,
          cardId: transaction.cardId,
          transactionId: transaction.id,
          transactionDate: transaction.transactionDate,
        },
        tx
      );

      await transactionsRepository.delete(id, tx);

      return {
        message: "Transação removida com sucesso",
      };
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  private async revertTransactionImpact(
    transaction: {
      workspaceId: string;
      type: "INCOME" | "EXPENSE" | "TRANSFER";
      amount: number;
      sourceAccountId: string | null;
      destinationAccountId: string | null;
      cardId?: string | null;
      installmentsCount?: number;
      transactionId?: string;
      transactionDate?: Date;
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

    if (transaction.type === "EXPENSE" && transaction.cardId) {
      await cardsRepository.decreaseUsedLimit(
        transaction.cardId,
        transaction.amount,
        tx
      );

      if (transaction.transactionId) {
        const installments = await installmentsRepository.findByTransaction(
          transaction.transactionId,
          transaction.workspaceId,
          tx
        );

        if (installments.length > 0) {
          for (const installment of installments) {
            await cardInvoicesRepository.decreaseTotal(
              installment.invoiceId,
              Number(installment.amount),
              tx
            );
          }

          await installmentsRepository.deleteByTransaction(
            transaction.transactionId,
            transaction.workspaceId,
            tx
          );

          return;
        }
      }

      const invoice = transaction.transactionDate
        ? await this.getOrCreateInvoiceForDate(
            transaction.cardId,
            transaction.workspaceId,
            transaction.transactionDate,
            tx
          )
        : await cardInvoicesService.getOrCreateOpenInvoice(
            transaction.cardId,
            transaction.workspaceId,
            tx
          );

      await cardInvoicesRepository.decreaseTotal(
        invoice.id,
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
      workspaceId: string;
      type: "INCOME" | "EXPENSE" | "TRANSFER";
      amount: number;
      sourceAccountId?: string;
      destinationAccountId?: string;
      cardId?: string;
      installmentsCount?: number;
      transactionDate?: Date;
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

    if (transaction.type === "EXPENSE" && transaction.cardId) {
      await cardsRepository.increaseUsedLimit(
        transaction.cardId,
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

  private async createInstallments(
    data: {
      workspaceId: string;
      transactionId: string;
      cardId: string;
      amount: number;
      installmentsCount: number;
      transactionDate: Date;
    },
    tx: PrismaTransaction
  ) {
    const card = await cardsRepository.findById(
      data.cardId,
      data.workspaceId,
      tx
    );

    if (!card) {
      throw new AppError("CartÃ£o nÃ£o encontrado", 404);
    }

    const totalCents = Math.round(data.amount * 100);
    const baseInstallmentCents = Math.floor(
      totalCents / data.installmentsCount
    );
    const remainingCents = totalCents % data.installmentsCount;

    const installments: {
      workspaceId: string;
      transactionId: string;
      invoiceId: string;
      installmentNumber: number;
      totalInstallments: number;
      amount: number;
    }[] = [];

    const firstInvoiceReference =
      cardInvoicesService.getInvoiceReferenceForTransactionDate(
        data.transactionDate,
        card.closingDay
      );

    for (let index = 0; index < data.installmentsCount; index++) {
      const { referenceMonth, referenceYear } =
        cardInvoicesService.getNextInvoiceReference(
          firstInvoiceReference.referenceMonth,
          firstInvoiceReference.referenceYear,
          index
        );

      const installmentAmount =
        (baseInstallmentCents + (index < remainingCents ? 1 : 0)) / 100;

      const invoice = await this.getOrCreateInvoiceForReferenceWithCard(
        {
          workspaceId: data.workspaceId,
          cardId: data.cardId,
          referenceMonth,
          referenceYear,
          closingDay: card.closingDay,
          dueDay: card.dueDay,
        },
        tx
      );

      await cardInvoicesRepository.increaseTotal(
        invoice.id,
        installmentAmount,
        tx
      );

      installments.push({
        workspaceId: data.workspaceId,
        transactionId: data.transactionId,
        invoiceId: invoice.id,
        installmentNumber: index + 1,
        totalInstallments: data.installmentsCount,
        amount: installmentAmount,
      });
    }

    await installmentsRepository.createMany(installments, tx);
  }

  private async getOrCreateInvoiceForReferenceWithCard(
    data: {
      workspaceId: string;
      cardId: string;
      referenceMonth: number;
      referenceYear: number;
      closingDay: number;
      dueDay: number;
    },
    tx: PrismaTransaction
  ) {
    const invoice = await cardInvoicesRepository.findByCardAndReference(
      data.cardId,
      data.workspaceId,
      data.referenceMonth,
      data.referenceYear,
      tx
    );

    if (invoice) {
      return invoice;
    }

    return cardInvoicesRepository.create(
      {
        workspaceId: data.workspaceId,
        cardId: data.cardId,
        referenceMonth: data.referenceMonth,
        referenceYear: data.referenceYear,
        closingDate: cardInvoicesService.buildInvoiceClosingDate(
          data.referenceYear,
          data.referenceMonth,
          data.closingDay
        ),
        openingDate: cardInvoicesService.buildInvoiceOpeningDate(
          cardInvoicesService.buildInvoiceClosingDate(
            data.referenceYear,
            data.referenceMonth,
            data.closingDay
          )
        ),
        dueDate: cardInvoicesService.buildInvoiceDueDate(
          cardInvoicesService.buildInvoiceClosingDate(
            data.referenceYear,
            data.referenceMonth,
            data.closingDay
          ),
          data.dueDay
        ),
        totalAmount: 0,
      },
      tx
    );
  }

  private async validateTransactionData(
    workspaceId: string,
    data: CreateTransactionDTO | UpdateTransactionDTO
  ) {
    if (data.type === "INCOME" && !data.destinationAccountId) {
      throw new AppError("Receitas precisam de uma conta de destino", 400);
    }

    if (data.type === "EXPENSE" && !data.sourceAccountId && !data.cardId) {
      throw new AppError(
        "Despesas precisam de uma conta de origem ou cartão",
        400
      );
    }

    if (data.type === "EXPENSE" && data.sourceAccountId && data.cardId) {
      throw new AppError("Despesa deve usar conta ou cartão, não ambos", 400);
    }

    if (
      data.type === "TRANSFER" &&
      (!data.sourceAccountId || !data.destinationAccountId)
    ) {
      throw new AppError(
        "Transferências precisam de conta de origem e destino",
        400
      );
    }

    if (data.type === "TRANSFER" && data.cardId) {
      throw new AppError("Transferências não podem usar cartão", 400);
    }

    if (data.type === "INCOME" && data.cardId) {
      throw new AppError("Receitas não podem usar cartão", 400);
    }

    if (data.installmentsCount && data.installmentsCount > 1) {
      if (data.type !== "EXPENSE" || !data.cardId) {
        throw new AppError(
          "Parcelamento só pode ser usado em despesas no cartão",
          400
        );
      }
    }

    if (data.cardId) {
      const card = await cardsRepository.findById(data.cardId, workspaceId);

      if (!card) {
        throw new AppError("Cartão não encontrado", 404);
      }

      if (card.status !== "ACTIVE") {
        throw new AppError("Cartão não está ativo", 400);
      }
    }

    if (data.sourceAccountId) {
      const sourceAccount = await accountsRepository.findById(
        data.sourceAccountId,
        workspaceId
      );

      if (!sourceAccount) {
        throw new AppError("Conta de origem não encontrada", 404);
      }
    }

    if (data.destinationAccountId) {
      const destinationAccount = await accountsRepository.findById(
        data.destinationAccountId,
        workspaceId
      );

      if (!destinationAccount) {
        throw new AppError("Conta de destino não encontrada", 404);
      }
    }

    if (data.categoryId) {
      const category = await categoriesRepository.findById(
        data.categoryId,
        workspaceId
      );

      if (!category) {
        throw new AppError("Categoria não encontrada", 404);
      }
    }
  }

  private getOrCreateInvoiceForDate(
    cardId: string,
    workspaceId: string,
    date: Date,
    tx: PrismaTransaction
  ) {
    return cardsRepository.findById(cardId, workspaceId, tx).then((card) => {
      if (!card) {
        throw new AppError("Cartao nao encontrado", 404);
      }

      const { referenceMonth, referenceYear } =
        cardInvoicesService.getInvoiceReferenceForTransactionDate(
          date,
          card.closingDay
        );

      return cardInvoicesService.getOrCreateInvoiceForReference(
      cardId,
      workspaceId,
      referenceMonth,
      referenceYear,
      tx
      );
    });
  }

  private withInstallmentsCount<T extends TransactionWithInstallments>(transaction: T) {
    const installmentsCount = transaction.installments?.[0]?.totalInstallments ?? 1;
    const { installments, ...transactionData } = transaction;

    return {
      ...transactionData,
      installmentsCount,
    };
  }

  private getTransactionStatus(data: CreateTransactionDTO | UpdateTransactionDTO) {
    return data.type === "EXPENSE" && data.cardId ? "PENDING" as const : "PAID" as const;
  }

  private ensureStandardTransaction(kind: string) {
    if (kind !== "STANDARD") {
      throw new AppError("Lancamento financeiro gerenciado nao pode ser alterado pelo fluxo comum", 400);
    }
  }
}

export const transactionsService = new TransactionsService();
