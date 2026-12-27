import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

type CurrentInvoiceData = { dueDate: Date; totalAmount: unknown; paidAmount: unknown };

/** A próxima fatura a vencer com valor a pagar; sem nenhuma, a atrasada mais recente. */
export function pickCurrentInvoice<T extends CurrentInvoiceData>(unpaid: T[], now = new Date()): T | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const byDueDate = [...unpaid].sort((first, second) => first.dueDate.getTime() - second.dueDate.getTime());
  const withDebt = byDueDate.filter((invoice) => Number(invoice.totalAmount) > Number(invoice.paidAmount));
  const next = withDebt.find((invoice) => invoice.dueDate >= today);

  return next ?? withDebt[withDebt.length - 1] ?? byDueDate.find((invoice) => invoice.dueDate >= today) ?? null;
}

export class CardsRepository {
  private readonly cardInclude = {
    account: true,
    invoices: {
      where: { status: { not: "PAID" as const } },
      orderBy: { dueDate: "asc" as const },
    },
  };

  private withCurrentInvoice<T extends { invoices?: CurrentInvoiceData[] }>(card: T) {
    return {
      ...card,
      currentInvoice: pickCurrentInvoice((card.invoices ?? []) as NonNullable<T["invoices"]>),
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

  /** Segura o cartão até o fim da transação: compras e pagamentos simultâneos passam a esperar a vez. */
  async lock(cardId: string, tx: PrismaTransaction) {
    await tx.$queryRaw`SELECT "id" FROM "cards" WHERE "id" = ${cardId} FOR UPDATE`;
  }

  async setUsedLimit(cardId: string, amount: number, tx: PrismaTransaction) {
    return tx.card.update({
      where: { id: cardId },
      data: { usedLimit: amount },
    });
  }
}

export const cardsRepository = new CardsRepository();
