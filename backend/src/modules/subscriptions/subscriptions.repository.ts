import { prisma } from "../../shared/database/prisma";
import { SubscriptionBillingCycle, SubscriptionStatus } from "./subscriptions.types";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class SubscriptionsRepository {
  private readonly subscriptionInclude = {
    account: true,
    card: true,
    category: true,
  };

  async create(
    data: {
      workspaceId: string;
      accountId?: string;
      cardId?: string;
      categoryId?: string | null;
      name: string;
      description?: string | null;
      amount: number;
      billingCycle: SubscriptionBillingCycle;
      nextBillingDate: Date;
      billingDay: number;
      color?: string;
      icon?: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.subscription.create({
      data,
      include: this.subscriptionInclude,
    });
  }

  async findAllByWorkspace(workspaceId: string) {
    return prisma.subscription.findMany({
      where: {
        workspaceId,
      },
      include: this.subscriptionInclude,
      orderBy: [
        { nextBillingDate: "asc" },
        { createdAt: "desc" },
      ],
    });
  }

  async findById(id: string, workspaceId: string, tx: PrismaTransaction = prisma) {
    return tx.subscription.findFirst({
      where: {
        id,
        workspaceId,
      },
      include: this.subscriptionInclude,
    });
  }

  async update(
    id: string,
    data: {
      accountId?: string | null;
      cardId?: string | null;
      categoryId?: string | null;
      name: string;
      description?: string | null;
      amount: number;
      billingCycle: SubscriptionBillingCycle;
      nextBillingDate: Date;
      billingDay: number;
      status: SubscriptionStatus;
      color?: string | null;
      icon?: string | null;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.subscription.update({
      where: {
        id,
      },
      data,
      include: this.subscriptionInclude,
    });
  }

  /** Segura a assinatura até o fim da transação: duas telas abertas juntas não lançam a mesma cobrança. */
  async lock(id: string, tx: PrismaTransaction) {
    await tx.$queryRaw`SELECT "id" FROM "subscriptions" WHERE "id" = ${id} FOR UPDATE`;
  }

  async advance(id: string, nextBillingDate: Date, tx: PrismaTransaction) {
    return tx.subscription.update({
      where: {
        id,
      },
      data: {
        nextBillingDate,
      },
    });
  }

  /** Sem conta ou cartão para cobrar, a assinatura espera a pessoa escolher outro. */
  async pauseAll(
    where: { workspaceId: string; id?: string; accountId?: string; cardId?: string },
    tx: PrismaTransaction
  ) {
    return tx.subscription.updateMany({
      where: {
        ...where,
        status: "ACTIVE",
      },
      data: {
        status: "PAUSED",
      },
    });
  }

  /** As cobranças já lançadas continuam em Transações; some só o vínculo com a assinatura. */
  async delete(id: string, tx: PrismaTransaction) {
    await tx.subscriptionCharge.deleteMany({
      where: {
        subscriptionId: id,
      },
    });

    return tx.subscription.delete({
      where: {
        id,
      },
    });
  }

  async findDueByWorkspace(workspaceId: string, dueDate: Date) {
    return prisma.subscription.findMany({
      where: {
        workspaceId,
        status: "ACTIVE",
        nextBillingDate: {
          lte: dueDate,
        },
      },
      select: {
        id: true,
      },
      orderBy: {
        nextBillingDate: "asc",
      },
    });
  }

  async findCharge(subscriptionId: string, referenceDate: Date, tx: PrismaTransaction = prisma) {
    return tx.subscriptionCharge.findUnique({
      where: {
        subscriptionId_referenceDate: {
          subscriptionId,
          referenceDate,
        },
      },
    });
  }

  async createCharge(
    data: {
      workspaceId: string;
      subscriptionId: string;
      transactionId: string;
      referenceDate: Date;
      amount: number;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.subscriptionCharge.create({
      data,
    });
  }

  async deleteChargesByTransaction(transactionId: string, tx: PrismaTransaction) {
    return tx.subscriptionCharge.deleteMany({
      where: {
        transactionId,
      },
    });
  }
}

export const subscriptionsRepository = new SubscriptionsRepository();
