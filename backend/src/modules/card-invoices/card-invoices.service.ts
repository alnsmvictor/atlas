import { prisma } from "../../shared/database/prisma";
import { AppError } from "../../shared/errors/AppError";
import { accountsRepository } from "../accounts/accounts.repository";
import { cardsRepository } from "../cards/cards.repository";
import { cardInvoicesRepository } from "./card-invoices.repository";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

const PRISMA_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

export class CardInvoicesService {
  async getOrCreateOpenInvoice(
    cardId: string,
    workspaceId: string,
    tx: PrismaTransaction = prisma
  ) {
    const today = new Date();

    return this.getOrCreateInvoiceForReference(
      cardId,
      workspaceId,
      today.getMonth() + 1,
      today.getFullYear(),
      tx
    );
  }

  async getOrCreateInvoiceForReference(
    cardId: string,
    workspaceId: string,
    referenceMonth: number,
    referenceYear: number,
    tx: PrismaTransaction = prisma
  ) {
    const card = await cardsRepository.findById(cardId, workspaceId, tx);
    if (!card) {
      throw new AppError("Cartão não encontrado", 404);
    }

    const invoice = await cardInvoicesRepository.findByCardAndReference(
      cardId,
      workspaceId,
      referenceMonth,
      referenceYear,
      tx
    );

    if (invoice) {
      return invoice;
    }

    const closingDate = this.buildInvoiceClosingDate(
      referenceYear,
      referenceMonth,
      card.closingDay
    );

    const dueDate = this.buildInvoiceDueDate(
      closingDate,
      card.dueDay
    );

    return cardInvoicesRepository.create(
      {
        workspaceId,
        cardId,
        referenceMonth,
        referenceYear,
        closingDate,
        dueDate,
        totalAmount: 0,
      },
      tx
    );
  }

  async increaseOpenInvoice(
    cardId: string,
    workspaceId: string,
    amount: number
  ) {
    const invoice = await this.getOrCreateOpenInvoice(cardId, workspaceId);

    return cardInvoicesRepository.increaseTotal(invoice.id, amount);
  }

  async decreaseOpenInvoice(
    cardId: string,
    workspaceId: string,
    amount: number
  ) {
    const invoice = await this.getOrCreateOpenInvoice(cardId, workspaceId);

    return cardInvoicesRepository.decreaseTotal(invoice.id, amount);
  }

  async findAllByCard(cardId: string, workspaceId: string, tx: PrismaTransaction = prisma) {
    const card = await cardsRepository.findById(cardId, workspaceId, tx);
    if (!card) {
      throw new AppError("Cartão não encontrado", 404);
    }

    const invoices = await cardInvoicesRepository.findAllByCard(cardId, workspaceId);

    for (const invoice of invoices) {
      const installmentsTotal = this.calculateInvoiceInstallmentsTotal(invoice.installments ?? []);

      if (Number(invoice.totalAmount) !== installmentsTotal) {
        await cardInvoicesRepository.setTotal(invoice.id, installmentsTotal, tx);
        invoice.totalAmount = installmentsTotal as never;
      }
    }

    return invoices;
  }

  async pay(invoiceId: string, workspaceId: string, accountId: string) {
    const invoice = await cardInvoicesRepository.findById(invoiceId, workspaceId);
    if (!invoice) {
      throw new AppError("Fatura não encontrada", 404);
    }

    if (invoice.status === "PAID") {
      throw new AppError("Fatura já foi paga", 400);
    }

    const account = await accountsRepository.findById(accountId, workspaceId);

    if (!account) {
      throw new AppError("Conta de pagamento não encontrada", 404);
    }

    const amount = this.calculateInvoiceInstallmentsTotal(invoice.installments ?? []);

    return prisma.$transaction(async (tx) => {
      if (amount > 0) {
        await accountsRepository.decreaseBalance(accountId, amount, tx);
        await cardsRepository.decreaseUsedLimit(invoice.cardId, amount, tx);
      }

      const transactionIds = (invoice.installments ?? []).map((installment) => installment.transactionId);

      if (transactionIds.length > 0) {
        await tx.transaction.updateMany({
          where: {
            id: {
              in: transactionIds,
            },
            workspaceId,
          },
          data: {
            status: "PAID",
          },
        });
      }

      return cardInvoicesRepository.markAsPaid(invoice.id, tx);
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  getInvoiceReferenceForTransactionDate(date: Date, closingDay: number) {
    const referenceDate = new Date(date);

    if (referenceDate.getDate() > closingDay) {
      referenceDate.setMonth(referenceDate.getMonth() + 1);
    }

    return {
      referenceMonth: referenceDate.getMonth() + 1,
      referenceYear: referenceDate.getFullYear(),
    };
  }

  buildInvoiceClosingDate(referenceYear: number, referenceMonth: number, closingDay: number) {
    return new Date(referenceYear, referenceMonth - 1, this.getValidDay(referenceYear, referenceMonth, closingDay));
  }

  buildInvoiceDueDate(closingDate: Date, dueDay: number) {
    const dueDate = new Date(closingDate);
    const dueMonth = dueDay <= closingDate.getDate() ? closingDate.getMonth() + 1 : closingDate.getMonth();
    const dueYear = dueDate.getFullYear();
    const normalizedDate = new Date(dueYear, dueMonth, 1);

    return new Date(
      normalizedDate.getFullYear(),
      normalizedDate.getMonth(),
      this.getValidDay(normalizedDate.getFullYear(), normalizedDate.getMonth() + 1, dueDay)
    );
  }

  private getValidDay(year: number, month: number, day: number) {
    const lastDay = new Date(year, month, 0).getDate();
    return Math.min(day, lastDay);
  }

  private calculateInvoiceInstallmentsTotal(installments: { amount: unknown }[]) {
    return Math.max(
      0,
      installments.reduce((total, installment) => total + Number(installment.amount ?? 0), 0)
    );
  }
}

export const cardInvoicesService = new CardInvoicesService();
