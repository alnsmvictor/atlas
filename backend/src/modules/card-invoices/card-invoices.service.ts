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

    const closingDate = new Date(
      referenceYear,
      referenceMonth - 1,
      card.closingDay
    );

    const dueDate = new Date(
      referenceYear,
      referenceMonth - 1,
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

    return cardInvoicesRepository.findAllByCard(cardId, workspaceId);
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

    const amount = Number(invoice.totalAmount);

    return prisma.$transaction(async (tx) => {
      if (amount > 0) {
        await accountsRepository.decreaseBalance(accountId, amount, tx);
        await cardsRepository.decreaseUsedLimit(invoice.cardId, amount, tx);
      }

      return cardInvoicesRepository.markAsPaid(invoice.id, tx);
    }, PRISMA_TRANSACTION_OPTIONS);
  }
}

export const cardInvoicesService = new CardInvoicesService();
