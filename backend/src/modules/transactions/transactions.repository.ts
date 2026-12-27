import { prisma } from "../../shared/database/prisma";
type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class TransactionsRepository {
  async create(
    data: {
      workspaceId: string;
      type: "INCOME" | "EXPENSE" | "TRANSFER";
      amount: number;
      description: string;
      cardId?: string;
      cardInvoiceId?: string;
      sourceAccountId?: string;
      destinationAccountId?: string;
      notes?: string;
      transactionDate: Date;
      categoryId?: string;
      status?: "PENDING" | "PAID" | "CANCELED";
      kind?: "STANDARD" | "ACCOUNT_BALANCE_ADJUSTMENT" | "CARD_INVOICE_PAYMENT" | "SUBSCRIPTION_CHARGE" | "INVESTMENT";
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.transaction.create({
      data,
      include: {
        installments: true,
      },
    });
  }

  async findAllByWorkspace(workspaceId: string) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
      },
      include: {
        installments: {
          orderBy: {
            installmentNumber: "asc",
          },
        },
      },
      orderBy: {
        transactionDate: "desc",
      },
    });
  }

  async findById(
    id: string,
    workspaceId: string,
    tx: PrismaTransaction = prisma
  ) {
    return tx.transaction.findFirst({
      where: {
        id,
        workspaceId,
      },
      include: {
        installments: {
          orderBy: {
            installmentNumber: "asc",
          },
        },
      },
    });
  }

  async update(
    id: string,
    data: {
      type: "INCOME" | "EXPENSE" | "TRANSFER";
      amount: number;
      description: string;
      cardId?: string | null;
      sourceAccountId?: string | null;
      destinationAccountId?: string | null;
      categoryId?: string | null;
      notes?: string | null;
      transactionDate: Date;
      status?: "PENDING" | "PAID" | "CANCELED";
      kind?: "STANDARD" | "ACCOUNT_BALANCE_ADJUSTMENT" | "CARD_INVOICE_PAYMENT" | "SUBSCRIPTION_CHARGE";
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.transaction.update({
      where: {
        id,
      },
      data,
      include: {
        installments: true,
      },
    });
  }

  async delete(id: string, tx: PrismaTransaction = prisma) {
    return tx.transaction.delete({
      where: {
        id,
      },
    });
  }

  /** Segura o lançamento até o fim da transação: editar, excluir e entrar no saldo não se cruzam. */
  async lock(id: string, tx: PrismaTransaction) {
    await tx.$queryRaw`SELECT "id" FROM "transactions" WHERE "id" = ${id} FOR UPDATE`;
  }

  async findDue(workspaceId: string, date: Date) {
    return prisma.transaction.findMany({
      where: {
        workspaceId,
        status: "PENDING",
        cardId: null,
        transactionDate: {
          lte: date,
        },
      },
      select: {
        id: true,
      },
      orderBy: {
        transactionDate: "asc",
      },
    });
  }

  async markAsPaid(id: string, tx: PrismaTransaction) {
    return tx.transaction.update({
      where: {
        id,
      },
      data: {
        status: "PAID",
      },
    });
  }
}

export const transactionsRepository = new TransactionsRepository();
