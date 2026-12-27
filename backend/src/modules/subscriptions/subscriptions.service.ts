import { accountsRepository } from "../accounts/accounts.repository";
import { cardsRepository } from "../cards/cards.repository";
import { categoriesRepository } from "../categories/categories.repository";
import { AppError } from "../../shared/errors/AppError";
import { atNoon, today } from "../../shared/utils/dates";
import { prisma } from "../../shared/database/prisma";
import { transactionsService } from "../transactions/transactions.service";
import { subscriptionsRepository } from "./subscriptions.repository";
import { CreateSubscriptionDTO, UpdateSubscriptionDTO } from "./subscriptions.types";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

const PRISMA_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

export class SubscriptionsService {
  async create(workspaceId: string, data: CreateSubscriptionDTO) {
    await this.validateRelations(workspaceId, data);

    return subscriptionsRepository.create({
      workspaceId,
      accountId: data.accountId,
      cardId: data.cardId,
      categoryId: data.categoryId,
      name: data.name,
      description: data.description,
      amount: data.amount,
      billingCycle: data.billingCycle,
      nextBillingDate: data.nextBillingDate,
      billingDay: data.nextBillingDate.getDate(),
      color: data.color,
      icon: data.icon,
    });
  }

  async findAll(workspaceId: string) {
    await this.processDueSubscriptions(workspaceId);
    const subscriptions = await subscriptionsRepository.findAllByWorkspace(workspaceId);
    const statusPriority = {
      ACTIVE: 0,
      PAUSED: 1,
      CANCELED: 2,
    };

    return subscriptions.sort((current, next) => {
      const statusOrder = statusPriority[current.status] - statusPriority[next.status];

      if (statusOrder !== 0) {
        return statusOrder;
      }

      const billingDateOrder = current.nextBillingDate.getTime() - next.nextBillingDate.getTime();

      if (billingDateOrder !== 0) {
        return billingDateOrder;
      }

      return next.createdAt.getTime() - current.createdAt.getTime();
    });
  }

  async update(id: string, workspaceId: string, data: UpdateSubscriptionDTO) {
    const subscription = await subscriptionsRepository.findById(id, workspaceId);

    if (!subscription) {
      throw new AppError("Assinatura não encontrada", 404);
    }

    await this.validateRelations(workspaceId, data);

    return prisma.$transaction(async (tx) => {
      await subscriptionsRepository.lock(id, tx);

      const isSameDate = atNoon(subscription.nextBillingDate).getTime() === atNoon(data.nextBillingDate).getTime();
      const billingDay = (isSameDate && subscription.billingDay) || data.nextBillingDate.getDate();
      const isResuming = data.status === "ACTIVE" && subscription.status !== "ACTIVE";

      return subscriptionsRepository.update(
        id,
        {
          accountId: data.accountId ?? null,
          cardId: data.cardId ?? null,
          categoryId: data.categoryId ?? null,
          name: data.name,
          description: data.description ?? null,
          amount: data.amount,
          billingCycle: data.billingCycle,
          nextBillingDate: isResuming
            ? this.skipPastDates(data.nextBillingDate, data.billingCycle, billingDay)
            : data.nextBillingDate,
          billingDay,
          status: data.status,
          color: data.color,
          icon: data.icon,
        },
        tx
      );
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  async delete(id: string, workspaceId: string) {
    const subscription = await subscriptionsRepository.findById(id, workspaceId);

    if (!subscription) {
      throw new AppError("Assinatura não encontrada", 404);
    }

    await prisma.$transaction((tx) => subscriptionsRepository.delete(id, tx), PRISMA_TRANSACTION_OPTIONS);

    return {
      message: "Assinatura removida com sucesso",
    };
  }

  /** Lança o que venceu até hoje. Cada cobrança é uma transação, e quem chega junto espera a vez. */
  async processDueSubscriptions(workspaceId: string) {
    const subscriptions = await subscriptionsRepository.findDueByWorkspace(workspaceId, today());

    for (const { id } of subscriptions) {
      let hasMore = true;

      while (hasMore) {
        hasMore = await prisma.$transaction((tx) => this.chargeNext(id, workspaceId, tx), PRISMA_TRANSACTION_OPTIONS);
      }
    }
  }

  /** Lança uma cobrança vencida e avança a data. Devolve `false` quando não há mais o que lançar. */
  private async chargeNext(id: string, workspaceId: string, tx: PrismaTransaction) {
    await subscriptionsRepository.lock(id, tx);

    const subscription = await subscriptionsRepository.findById(id, workspaceId, tx);

    if (!subscription || subscription.status !== "ACTIVE") {
      return false;
    }

    const referenceDate = atNoon(subscription.nextBillingDate);

    if (referenceDate > today()) {
      return false;
    }

    const canCharge = subscription.card ? subscription.card.status === "ACTIVE" : subscription.account?.isActive;

    if (!canCharge) {
      await subscriptionsRepository.pauseAll({ workspaceId, id }, tx);
      return false;
    }

    if (!(await subscriptionsRepository.findCharge(id, referenceDate, tx))) {
      const amount = Number(subscription.amount);
      const transaction = await transactionsService.createInTransaction(
        workspaceId,
        {
          type: "EXPENSE",
          amount,
          description: subscription.name,
          sourceAccountId: subscription.accountId ?? undefined,
          cardId: subscription.cardId ?? undefined,
          categoryId: subscription.categoryId ?? undefined,
          notes: subscription.description ?? undefined,
          transactionDate: referenceDate,
          installmentsCount: 1,
        },
        tx,
        "SUBSCRIPTION_CHARGE"
      );

      await subscriptionsRepository.createCharge(
        { workspaceId, subscriptionId: id, transactionId: transaction.id, referenceDate, amount },
        tx
      );
    }

    await subscriptionsRepository.advance(
      id,
      this.addBillingCycle(referenceDate, subscription.billingCycle, subscription.billingDay ?? referenceDate.getDate()),
      tx
    );

    return true;
  }

  /** Quem volta de uma pausa retoma no próximo vencimento, sem cobrar o tempo parado. */
  private skipPastDates(date: Date, billingCycle: CreateSubscriptionDTO["billingCycle"], billingDay: number) {
    let next = atNoon(date);

    while (next < today()) {
      next = this.addBillingCycle(next, billingCycle, billingDay);
    }

    return next;
  }

  private async validateRelations(
    workspaceId: string,
    data: {
      accountId?: string;
      cardId?: string;
      categoryId?: string | null;
    }
  ) {
    if (!data.accountId && !data.cardId) {
      throw new AppError("Assinatura precisa de uma conta ou cartão", 400);
    }

    if (data.accountId && data.cardId) {
      throw new AppError("Assinatura deve usar conta ou cartão, não ambos", 400);
    }

    if (data.accountId) {
      const account = await accountsRepository.findById(data.accountId, workspaceId);

      if (!account) {
        throw new AppError("Conta não encontrada", 404);
      }
    }

    if (data.cardId) {
      const card = await cardsRepository.findById(data.cardId, workspaceId);

      if (!card) {
        throw new AppError("Cartão não encontrado", 404);
      }

      if (card.status !== "ACTIVE") {
        throw new AppError("Cartão não está ativo", 400);
      }
    }

    if (data.categoryId) {
      const category = await categoriesRepository.findById(data.categoryId, workspaceId);

      if (!category) {
        throw new AppError("Categoria não encontrada", 404);
      }

      if (category.type !== "EXPENSE") {
        throw new AppError("Escolha uma categoria de despesa para a assinatura", 400);
      }
    }
  }

  private addBillingCycle(date: Date, billingCycle: CreateSubscriptionDTO["billingCycle"], billingDay: number) {
    const monthsByCycle: Record<CreateSubscriptionDTO["billingCycle"], number> = {
      MONTHLY: 1,
      BIMONTHLY: 2,
      QUARTERLY: 3,
      SEMIANNUAL: 6,
      ANNUAL: 12,
    };
    const target = new Date(date.getFullYear(), date.getMonth() + monthsByCycle[billingCycle], 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();

    return new Date(target.getFullYear(), target.getMonth(), Math.min(billingDay, lastDay), 12);
  }
}

export const subscriptionsService = new SubscriptionsService();
