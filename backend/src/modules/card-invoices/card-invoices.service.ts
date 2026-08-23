import { prisma } from "../../shared/database/prisma";
import { AppError } from "../../shared/errors/AppError";
import { accountsRepository } from "../accounts/accounts.repository";
import { cardsRepository } from "../cards/cards.repository";
import { transactionsRepository } from "../transactions/transactions.repository";
import { cardInvoicesRepository } from "./card-invoices.repository";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type InvoiceStatus = "OPEN" | "CLOSED" | "PAID" | "OVERDUE";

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
    const card = await this.getCardOrThrow(cardId, workspaceId, tx);
    const today = new Date();
    const { referenceMonth, referenceYear } = this.getInvoiceReferenceForTransactionDate(
      today,
      card.closingDay
    );

    return this.getOrCreateInvoiceForReference(
      cardId,
      workspaceId,
      referenceMonth,
      referenceYear,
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
    const card = await this.getCardOrThrow(cardId, workspaceId, tx);
    const invoice = await cardInvoicesRepository.findByCardAndReference(
      cardId,
      workspaceId,
      referenceMonth,
      referenceYear,
      tx
    );

    if (invoice) {
      await this.refreshInvoiceStatus(invoice.id, invoice, tx);
      return invoice;
    }

    const closingDate = this.buildInvoiceClosingDate(
      referenceYear,
      referenceMonth,
      card.closingDay
    );

    return cardInvoicesRepository.create(
      {
        workspaceId,
        cardId,
        referenceMonth,
        referenceYear,
        openingDate: this.buildInvoiceOpeningDate(closingDate),
        closingDate,
        dueDate: this.buildInvoiceDueDate(closingDate, card.dueDay),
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
    await this.getCardOrThrow(cardId, workspaceId, tx);

    const invoices = await cardInvoicesRepository.findAllByCard(cardId, workspaceId, tx);

    for (const invoice of invoices) {
      const installmentsTotal = this.calculateInvoiceInstallmentsTotal(invoice.installments ?? []);

      if (Number(invoice.totalAmount) !== installmentsTotal) {
        await cardInvoicesRepository.setTotal(invoice.id, installmentsTotal, tx);
        invoice.totalAmount = installmentsTotal as never;
      }

      const status = await this.refreshInvoiceStatus(invoice.id, invoice, tx);
      invoice.status = status as never;
    }

    return invoices;
  }

  async pay(invoiceId: string, workspaceId: string, accountId: string) {
    return prisma.$transaction(async (tx) => {
      const invoice = await cardInvoicesRepository.findById(invoiceId, workspaceId, tx);
      if (!invoice) {
        throw new AppError("Fatura nao encontrada", 404);
      }

      if (invoice.status === "PAID") {
        throw new AppError("Fatura ja foi paga", 400);
      }

      const account = await accountsRepository.findById(accountId, workspaceId, tx);

      if (!account) {
        throw new AppError("Conta de pagamento nao encontrada", 404);
      }

      const amount = this.calculateInvoiceInstallmentsTotal(invoice.installments ?? []);

      if (Number(account.currentBalance) < amount) {
        throw new AppError("Saldo insuficiente para pagar a fatura", 400);
      }

      if (amount > 0) {
        await accountsRepository.decreaseBalance(accountId, amount, tx);
        await cardsRepository.decreaseUsedLimit(invoice.cardId, amount, tx);

        await transactionsRepository.create(
          {
            workspaceId,
            type: "EXPENSE",
            status: "PAID",
            kind: "CARD_INVOICE_PAYMENT",
            amount,
            description: `Pagamento de fatura ${invoice.card.name}`,
            sourceAccountId: accountId,
            transactionDate: this.startOfLocalDay(new Date()),
            notes: `Pagamento da fatura ${invoice.referenceMonth}/${invoice.referenceYear}`,
          },
          tx
        );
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

  getNextInvoiceReference(referenceMonth: number, referenceYear: number, offset: number) {
    const date = new Date(referenceYear, referenceMonth - 1 + offset, 1);

    return {
      referenceMonth: date.getMonth() + 1,
      referenceYear: date.getFullYear(),
    };
  }

  buildInvoiceClosingDate(referenceYear: number, referenceMonth: number, closingDay: number) {
    return new Date(referenceYear, referenceMonth - 1, this.getValidDay(referenceYear, referenceMonth, closingDay));
  }

  buildInvoiceOpeningDate(closingDate: Date) {
    return new Date(
      closingDate.getFullYear(),
      closingDate.getMonth() - 1,
      closingDate.getDate() + 1
    );
  }

  buildInvoiceDueDate(closingDate: Date, dueDay: number) {
    const dueMonth = dueDay <= closingDate.getDate() ? closingDate.getMonth() + 1 : closingDate.getMonth();
    const normalizedDate = new Date(closingDate.getFullYear(), dueMonth, 1);

    return new Date(
      normalizedDate.getFullYear(),
      normalizedDate.getMonth(),
      this.getValidDay(normalizedDate.getFullYear(), normalizedDate.getMonth() + 1, dueDay)
    );
  }

  async refreshInvoiceStatuses(workspaceId: string, tx: PrismaTransaction = prisma) {
    const invoices = await tx.cardInvoice.findMany({
      where: {
        workspaceId,
        status: {
          not: "PAID",
        },
      },
    });

    for (const invoice of invoices) {
      await this.refreshInvoiceStatus(invoice.id, invoice, tx);
    }
  }

  private async refreshInvoiceStatus(
    invoiceId: string,
    invoice: {
      closingDate: Date;
      dueDate: Date;
      status: InvoiceStatus;
    },
    tx: PrismaTransaction
  ) {
    if (invoice.status === "PAID") {
      return invoice.status;
    }

    const today = this.startOfLocalDay(new Date());
    const dueDate = this.startOfLocalDay(invoice.dueDate);
    const closingDate = this.startOfLocalDay(invoice.closingDate);
    const status: InvoiceStatus = today > dueDate ? "OVERDUE" : today > closingDate ? "CLOSED" : "OPEN";

    if (status !== invoice.status) {
      await cardInvoicesRepository.updateStatus(invoiceId, status, tx);
    }

    return status;
  }

  private async getCardOrThrow(cardId: string, workspaceId: string, tx: PrismaTransaction) {
    const card = await cardsRepository.findById(cardId, workspaceId, tx);

    if (!card) {
      throw new AppError("Cartao nao encontrado", 404);
    }

    return card;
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

  private startOfLocalDay(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }
}

export const cardInvoicesService = new CardInvoicesService();
