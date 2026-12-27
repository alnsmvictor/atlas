import { prisma } from "../../shared/database/prisma";
import { Installment, Transaction, TransactionStatus } from "@prisma/client";
import { AppError } from "../../shared/errors/AppError";
import { atNoon, today } from "../../shared/utils/dates";
import { toCents } from "../../shared/utils/money";
import { accountsRepository } from "../accounts/accounts.repository";
import { cardInvoicesRepository } from "../card-invoices/card-invoices.repository";
import { InvoiceBalance, cardInvoicesService } from "../card-invoices/card-invoices.service";
import { cardsRepository } from "../cards/cards.repository";
import { categoriesRepository } from "../categories/categories.repository";
import { investmentsService } from "../investments/investments.service";
import { subscriptionsRepository } from "../subscriptions/subscriptions.repository";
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

  /** Para quem cria a transação junto com outra mudança, em `createInTransaction`. */
  async validate(workspaceId: string, data: CreateTransactionDTO) {
    await this.validateTransactionData(workspaceId, data);
  }

  async createInTransaction(
    workspaceId: string,
    data: CreateTransactionDTO,
    tx: PrismaTransaction,
    kind: "STANDARD" | "ACCOUNT_BALANCE_ADJUSTMENT" | "CARD_INVOICE_PAYMENT" | "SUBSCRIPTION_CHARGE" = "STANDARD"
  ) {
      if (data.cardId) {
        await cardsRepository.lock(data.cardId, tx);
      }

      const status = this.getTransactionStatus(data);
      await this.applyTransactionImpact({ ...data, status }, tx);

      const createdTransaction = await transactionsRepository.create(
        {
          workspaceId,
          type: data.type,
          status,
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
        await cardInvoicesService.syncCard(data.cardId, workspaceId, tx);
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

  /** Lançamentos previstos entram no saldo quando o dia chega. */
  async settleDue(workspaceId: string) {
    const transactions = await transactionsRepository.findDue(workspaceId, atNoon(today()));

    for (const { id } of transactions) {
      await prisma.$transaction(async (tx) => {
        await transactionsRepository.lock(id, tx);
        const transaction = await transactionsRepository.findById(id, workspaceId, tx);

        // Outra tela aberta ao mesmo tempo pode ter lançado, editado ou excluído antes.
        if (!transaction || transaction.status !== "PENDING" || transaction.cardId || atNoon(transaction.transactionDate) > today()) {
          return;
        }

        await transactionsRepository.markAsPaid(id, tx);
        await this.applyTransactionImpact(
          {
            type: transaction.type,
            amount: Number(transaction.amount),
            sourceAccountId: transaction.sourceAccountId ?? undefined,
            destinationAccountId: transaction.destinationAccountId ?? undefined,
            status: "PAID",
          },
          tx
        );
      }, PRISMA_TRANSACTION_OPTIONS);
    }
  }

  async update(id: string, workspaceId: string, data: UpdateTransactionDTO) {
    const transaction = await transactionsRepository.findById(id, workspaceId);

    if (!transaction) {
      throw new AppError("Transação não encontrada", 404);
    }

    this.ensureStandardTransaction(transaction.kind);

    if (!this.changesMoney(transaction, data)) {
      return this.updateText(transaction, workspaceId, data);
    }

    await this.validateTransactionData(workspaceId, data, transaction.categoryId);
    const status = this.getTransactionStatus(data);

    return prisma.$transaction(async (tx) => {
      const cardIds = await this.lockCards([transaction.cardId, data.cardId], tx);
      await transactionsRepository.lock(id, tx);
      const current = await this.reload(id, workspaceId, tx);
      const before = await this.getInvoiceBalances(cardIds, workspaceId, tx);

      await this.revertTransactionImpact(current, tx);

      await transactionsRepository.update(
        id,
        {
          type: data.type,
          status,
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

      await this.applyTransactionImpact({ ...data, status }, tx);

      if (data.type === "EXPENSE" && data.cardId) {
        await this.createInstallments(
          {
            workspaceId,
            transactionId: id,
            cardId: data.cardId,
            amount: data.amount,
            installmentsCount: data.installmentsCount ?? 1,
            transactionDate: data.transactionDate,
          },
          tx
        );
      }

      const after = await this.getInvoiceBalances(cardIds, workspaceId, tx);
      cardInvoicesService.ensurePaymentsCovered(before, after);

      return this.withInstallmentsCount(await this.reload(id, workspaceId, tx));
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  async delete(id: string, workspaceId: string) {
    const transaction = await transactionsRepository.findById(id, workspaceId);

    if (!transaction) {
      throw new AppError("Transação não encontrada", 404);
    }

    if (transaction.kind === "ACCOUNT_BALANCE_ADJUSTMENT") {
      throw new AppError("Um ajuste de saldo não pode ser excluído. Ajuste o saldo da conta de novo.", 400);
    }

    return prisma.$transaction(async (tx) => {
      if (transaction.kind === "CARD_INVOICE_PAYMENT") {
        await cardInvoicesService.undoPayment(id, workspaceId, tx);

        return {
          message: "Pagamento desfeito com sucesso",
        };
      }

      if (transaction.kind === "INVESTMENT") {
        await investmentsService.undoMovement(id, workspaceId, tx);
      }

      const cardIds = await this.lockCards([transaction.cardId], tx);
      await transactionsRepository.lock(id, tx);
      const current = await this.reload(id, workspaceId, tx);
      const before = await this.getInvoiceBalances(cardIds, workspaceId, tx);

      await this.revertTransactionImpact(current, tx);
      await subscriptionsRepository.deleteChargesByTransaction(id, tx);
      await transactionsRepository.delete(id, tx);

      const after = await this.getInvoiceBalances(cardIds, workspaceId, tx);
      cardInvoicesService.ensurePaymentsCovered(before, after);

      return {
        message: "Transação removida com sucesso",
      };
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  /** Descrição, categoria e notas não mexem em saldo nem em fatura, então valem até para compra já paga. */
  private async updateText(
    transaction: TransactionWithInstallments,
    workspaceId: string,
    data: UpdateTransactionDTO
  ) {
    await this.validateCategory(workspaceId, data, transaction.categoryId);

    const updatedTransaction = await transactionsRepository.update(transaction.id, {
      type: transaction.type,
      amount: Number(transaction.amount),
      transactionDate: transaction.transactionDate,
      description: data.description,
      categoryId: data.categoryId ?? null,
      notes: data.notes ?? null,
    });

    return this.withInstallmentsCount(updatedTransaction);
  }

  private changesMoney(transaction: TransactionWithInstallments, data: UpdateTransactionDTO) {
    const day = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

    return (
      transaction.type !== data.type ||
      toCents(transaction.amount) !== toCents(data.amount) ||
      transaction.sourceAccountId !== (data.sourceAccountId ?? null) ||
      transaction.destinationAccountId !== (data.destinationAccountId ?? null) ||
      transaction.cardId !== (data.cardId ?? null) ||
      (transaction.installments?.[0]?.totalInstallments ?? 1) !== (data.installmentsCount ?? 1) ||
      day(transaction.transactionDate) !== day(data.transactionDate)
    );
  }

  /** Sempre na mesma ordem, para dois pedidos com os mesmos cartões não esperarem um pelo outro. */
  private async lockCards(ids: (string | null | undefined)[], tx: PrismaTransaction) {
    const cardIds = [...new Set(ids.filter((id): id is string => Boolean(id)))].sort();

    for (const cardId of cardIds) {
      await cardsRepository.lock(cardId, tx);
    }

    return cardIds;
  }

  private async getInvoiceBalances(cardIds: string[], workspaceId: string, tx: PrismaTransaction) {
    const balances: InvoiceBalance[] = [];

    for (const cardId of cardIds) {
      balances.push(...(await cardInvoicesService.syncCard(cardId, workspaceId, tx)).invoices);
    }

    return balances;
  }

  private async reload(id: string, workspaceId: string, tx: PrismaTransaction) {
    const transaction = await transactionsRepository.findById(id, workspaceId, tx);

    if (!transaction) {
      throw new AppError("Transação não encontrada", 404);
    }

    return transaction;
  }

  private async revertTransactionImpact(transaction: TransactionWithInstallments, tx: PrismaTransaction) {
    const amount = Number(transaction.amount);

    if (transaction.type === "EXPENSE" && transaction.cardId) {
      await installmentsRepository.deleteByTransaction(transaction.id, transaction.workspaceId, tx);
      return;
    }

    // Previsto ainda não mexeu em saldo nenhum.
    if (transaction.status !== "PAID") {
      return;
    }

    if (transaction.type === "INCOME" && transaction.destinationAccountId) {
      await accountsRepository.decreaseBalance(transaction.destinationAccountId, amount, tx);
    }

    if (transaction.type === "EXPENSE" && transaction.sourceAccountId) {
      await accountsRepository.increaseBalance(transaction.sourceAccountId, amount, tx);
    }

    // Aporte e resgate têm conta em um lado só: do outro está o investimento.
    if (transaction.type === "TRANSFER" && transaction.sourceAccountId) {
      await accountsRepository.increaseBalance(transaction.sourceAccountId, amount, tx);
    }

    if (transaction.type === "TRANSFER" && transaction.destinationAccountId) {
      await accountsRepository.decreaseBalance(transaction.destinationAccountId, amount, tx);
    }
  }

  /** Só os saldos das contas: fatura e limite do cartão saem das parcelas, em `syncCard`. */
  private async applyTransactionImpact(
    transaction: {
      type: "INCOME" | "EXPENSE" | "TRANSFER";
      amount: number;
      sourceAccountId?: string;
      destinationAccountId?: string;
      status: TransactionStatus;
    },
    tx: PrismaTransaction
  ) {
    if (transaction.status !== "PAID") {
      return;
    }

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
      throw new AppError("Cartão não encontrado", 404);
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
    data: CreateTransactionDTO | UpdateTransactionDTO,
    currentCategoryId?: string | null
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

    if (data.type === "TRANSFER" && data.sourceAccountId === data.destinationAccountId) {
      throw new AppError("Escolha contas diferentes para a transferência", 400);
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

    await this.validateCategory(workspaceId, data, currentCategoryId);
  }

  private async validateCategory(
    workspaceId: string,
    data: { type: Transaction["type"]; categoryId?: string },
    currentCategoryId?: string | null
  ) {
    if (!data.categoryId) {
      return;
    }

    const category = await categoriesRepository.findById(data.categoryId, workspaceId);

    if (!category) {
      throw new AppError("Categoria não encontrada", 404);
    }

    // Transferência aceita categoria de despesa: é dinheiro separado para ela no planejamento.
    const isCompatible = category.type === data.type || (data.type === "TRANSFER" && category.type === "EXPENSE");

    // Um lançamento antigo pode já ter a categoria trocada; ele ainda pode ser corrigido no resto.
    if (!isCompatible && data.categoryId !== currentCategoryId) {
      throw new AppError("Esta categoria é de outro tipo de lançamento", 400);
    }
  }

  private withInstallmentsCount<T extends TransactionWithInstallments>(transaction: T) {
    const installmentsCount = transaction.installments?.[0]?.totalInstallments ?? 1;
    const { installments, ...transactionData } = transaction;

    return {
      ...transactionData,
      installmentsCount,
    };
  }

  /** Compra no cartão espera a fatura; lançamento de conta com data futura espera o dia. */
  private getTransactionStatus(data: CreateTransactionDTO | UpdateTransactionDTO) {
    const isOnCard = data.type === "EXPENSE" && data.cardId;
    return isOnCard || atNoon(data.transactionDate) > today() ? ("PENDING" as const) : ("PAID" as const);
  }

  private ensureStandardTransaction(kind: string) {
    if (kind !== "STANDARD") {
      throw new AppError("Este lançamento foi criado pelo Atlas e não pode ser editado", 400);
    }
  }
}

export const transactionsService = new TransactionsService();
