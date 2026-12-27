import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class CardInvoicesRepository {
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

  async updateBalance(
    invoiceId: string,
    data: {
      totalAmount: number;
      status: "OPEN" | "CLOSED" | "PAID" | "OVERDUE";
    },
    tx: PrismaTransaction
  ) {
    return tx.cardInvoice.update({
      where: {
        id: invoiceId,
      },
      data,
    });
  }

  async updatePayment(
    invoiceId: string,
    data: {
      paidAmount: number;
      paidAt: Date | null;
    },
    tx: PrismaTransaction
  ) {
    return tx.cardInvoice.update({
      where: {
        id: invoiceId,
      },
      data,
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
