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
      categoryId?: string;
      name: string;
      description?: string;
      amount: number;
      billingCycle: SubscriptionBillingCycle;
      nextBillingDate: Date;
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

  async delete(id: string, tx: PrismaTransaction = prisma) {
    return tx.subscription.delete({
      where: {
        id,
      },
    });
  }

  async findDueByWorkspace(workspaceId: string, dueDate: Date, tx: PrismaTransaction = prisma) {
    return tx.subscription.findMany({
      where: {
        workspaceId,
        status: "ACTIVE",
        nextBillingDate: {
          lte: dueDate,
        },
      },
      include: this.subscriptionInclude,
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
