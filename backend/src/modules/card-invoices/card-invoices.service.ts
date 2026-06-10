import { prisma } from "../../shared/database/prisma";
import { AppError } from "../../shared/errors/AppError";
import { cardsRepository } from "../cards/cards.repository";
import { cardInvoicesRepository } from "./card-invoices.repository";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class CardInvoicesService {
  async getOrCreateOpenInvoice(
    cardId: string,
    workspaceId: string,
    tx: PrismaTransaction = prisma
  ) {
    const card = await cardsRepository.findById(cardId, workspaceId);

    if (!card) {
      throw new AppError("Cartão não encontrado", 404);
    }

    const openInvoice = await cardInvoicesRepository.findOpenByCard(cardId, workspaceId);

    if (openInvoice) {
      return openInvoice;
    }

    const today = new Date();
    const referenceMonth = today.getMonth() + 1;
    const referenceYear = today.getFullYear();

    const closingDate = new Date(referenceYear, referenceMonth - 1, card.closingDay);
    const dueDate = new Date(referenceYear, referenceMonth - 1, card.dueDay);

    return cardInvoicesRepository.create({
      workspaceId,
      cardId,
      referenceMonth,
      referenceYear,
      closingDate,
      dueDate,
      totalAmount: 0,
    }, tx);
  }

  async increaseOpenInvoice(cardId: string, workspaceId: string, amount: number) {
    const invoice = await this.getOrCreateOpenInvoice(cardId, workspaceId);

    return cardInvoicesRepository.increaseTotal(invoice.id, amount);
  }

  async decreaseOpenInvoice(cardId: string, workspaceId: string, amount: number) {
    const invoice = await this.getOrCreateOpenInvoice(cardId, workspaceId);

    return cardInvoicesRepository.decreaseTotal(invoice.id, amount);
  }

  async findAllByCard(cardId: string, workspaceId: string) {
    const card = await cardsRepository.findById(cardId, workspaceId);

    if (!card) {
      throw new AppError("Cartão não encontrado", 404);
    }

    return cardInvoicesRepository.findAllByCard(cardId, workspaceId);
  }
}

export const cardInvoicesService = new CardInvoicesService();