import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class CardsRepository {
  private readonly cardInclude = {
    account: true,
    invoices: {
      where: { status: "OPEN" as const },
      take: 1,
      orderBy: { closingDate: "asc" as const },
    },
  };

  private withCurrentInvoice<T extends { invoices?: unknown[] }>(card: T) {
    return {
      ...card,
      currentInvoice: card.invoices?.[0] ?? null,
    };
  }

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

  async findAllByWorkspace(workspaceId: string, tx: PrismaTransaction = prisma) {
    const cards = await tx.card.findMany({
      where: {
        workspaceId,
        status: {
          not: "INACTIVE",
        },
      },
      orderBy: { createdAt: "desc" },
      include: this.cardInclude,
    });

    return cards.map((card) => this.withCurrentInvoice(card));
  }

async findById(
  id: string,
  workspaceId: string,
  tx: PrismaTransaction = prisma
) {
  const card = await tx.card.findFirst({
    where: { id, workspaceId },
    include: this.cardInclude,
  });

  return card ? this.withCurrentInvoice(card) : null;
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
    const card = await tx.card.update({
      where: { id },
      data,
      include: this.cardInclude,
    });

    return this.withCurrentInvoice(card);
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
