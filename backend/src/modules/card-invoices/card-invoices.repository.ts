import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class CardInvoicesRepository {
  async findOpenByCard(
    cardId: string,
    workspaceId: string,
    tx: PrismaTransaction = prisma
  ) {
    return tx.cardInvoice.findFirst({
      where: {
        cardId,
        workspaceId,
        status: "OPEN",
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  async findByCardAndReference(
    cardId: string,
    workspaceId: string,
    referenceMonth: number,
    referenceYear: number,
    tx: PrismaTransaction = prisma
  ) {
    return tx.cardInvoice.findFirst({
      where: {
        cardId,
        workspaceId,
        referenceMonth,
        referenceYear,
      },
    });
  }

  async create(
    data: {
      workspaceId: string;
      cardId: string;
      referenceMonth: number;
      referenceYear: number;
      closingDate: Date;
      dueDate: Date;
      totalAmount?: number;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.cardInvoice.create({
      data,
    });
  }

  async increaseTotal(
    invoiceId: string,
    amount: number,
    tx: PrismaTransaction = prisma
  ) {
    return tx.cardInvoice.update({
      where: {
        id: invoiceId,
      },
      data: {
        totalAmount: {
          increment: amount,
        },
      },
    });
  }

  async decreaseTotal(
    invoiceId: string,
    amount: number,
    tx: PrismaTransaction = prisma
  ) {
    return tx.cardInvoice.update({
      where: {
        id: invoiceId,
      },
      data: {
        totalAmount: {
          decrement: amount,
        },
      },
    });
  }

  async findAllByCard(cardId: string, workspaceId: string) {
    return prisma.cardInvoice.findMany({
      where: {
        cardId,
        workspaceId,
      },
      orderBy: [
        {
          referenceYear: "desc",
        },
        {
          referenceMonth: "desc",
        },
      ],
    });
  }
}

export const cardInvoicesRepository = new CardInvoicesRepository();