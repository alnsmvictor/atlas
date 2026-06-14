import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class CardsRepository {
  async create(
    data: {
      workspaceId: string;
      accountId?: string;
      name: string;
      institution?: string;
      brand: "VISA" | "MASTERCARD" | "ELO" | "AMEX" | "HIPERCARD" | "OTHER";
      limit: number;
      closingDay: number;
      dueDay: number;
      color?: string;
      icon?: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.card.create({ data });
  }

  async findAllByWorkspace(workspaceId: string) {
    return prisma.card.findMany({
      where: {
        workspaceId,
        status: {
          not: "INACTIVE",
        },
      },
      orderBy: { createdAt: "desc" },
      include: {
        account: true,
        invoices: {
          where: { status: "OPEN" },
          take: 1,
          orderBy: { createdAt: "desc" },
        },
      },
    });
  }

async findById(
  id: string,
  workspaceId: string,
  tx: PrismaTransaction = prisma
) {
  return tx.card.findFirst({
    where: { id, workspaceId },
    include: {
      account: true,
      invoices: {
        where: { status: "OPEN" },
        take: 1,
        orderBy: { createdAt: "desc" },
      },
    },
  });
}

  async update(
    id: string,
    data: {
      accountId?: string;
      name: string;
      institution?: string;
      brand: "VISA" | "MASTERCARD" | "ELO" | "AMEX" | "HIPERCARD" | "OTHER";
      limit: number;
      closingDay: number;
      dueDay: number;
      status: "ACTIVE" | "INACTIVE" | "BLOCKED";
      color?: string;
      icon?: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.card.update({
      where: { id },
      data,
      include: {
        account: true,
        invoices: {
          where: { status: "OPEN" },
          take: 1,
          orderBy: { createdAt: "desc" },
        },
      },
    });
  }

  async delete(id: string, tx: PrismaTransaction = prisma) {
    return tx.card.update({
      where: { id },
      data: {
        status: "INACTIVE",
      },
    });
  }

  async increaseUsedLimit(cardId: string, amount: number, tx: PrismaTransaction = prisma) {
    return tx.card.update({
      where: { id: cardId },
      data: {
        usedLimit: {
          increment: amount,
        },
      },
    });
  }

  async decreaseUsedLimit(cardId: string, amount: number, tx: PrismaTransaction = prisma) {
    return tx.card.update({
      where: { id: cardId },
      data: {
        usedLimit: {
          decrement: amount,
        },
      },
    });
  }
  
}

export const cardsRepository = new CardsRepository();
