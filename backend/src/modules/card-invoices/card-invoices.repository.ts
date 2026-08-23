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
      openingDate: Date;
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

  async findById(invoiceId: string, workspaceId: string, tx: PrismaTransaction = prisma) {
    return tx.cardInvoice.findFirst({
      where: {
        id: invoiceId,
        workspaceId,
      },
      include: {
        card: true,
        installments: {
          orderBy: {
            installmentNumber: "asc",
          },
          include: {
            transaction: true,
          },
        },
      },
    });
  }

  async setTotal(invoiceId: string, amount: number, tx: PrismaTransaction = prisma) {
    return tx.cardInvoice.update({
      where: {
        id: invoiceId,
      },
      data: {
        totalAmount: amount,
      },
    });
  }

  async updateDates(
    invoiceId: string,
    data: {
      openingDate: Date;
      closingDate: Date;
      dueDate: Date;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.cardInvoice.update({
      where: {
        id: invoiceId,
      },
      data,
    });
  }

  async updateStatus(
    invoiceId: string,
    status: "OPEN" | "CLOSED" | "PAID" | "OVERDUE",
    tx: PrismaTransaction = prisma
  ) {
    return tx.cardInvoice.update({
      where: {
        id: invoiceId,
      },
      data: {
        status,
      },
    });
  }

  async markAsPaid(invoiceId: string, tx: PrismaTransaction = prisma) {
    return tx.cardInvoice.update({
      where: {
        id: invoiceId,
      },
      data: {
        status: "PAID",
        paidAt: new Date(),
      },
      include: {
        installments: {
          orderBy: {
            installmentNumber: "asc",
          },
          include: {
            transaction: true,
          },
        },
      },
    });
  }

  async findAllByCard(cardId: string, workspaceId: string, tx: PrismaTransaction = prisma) {
    return tx.cardInvoice.findMany({
      where: {
        cardId,
        workspaceId,
      },
      include: {
        installments: {
          orderBy: {
            installmentNumber: "asc",
          },
          include: {
            transaction: true,
          },
        },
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
