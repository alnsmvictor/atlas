import { accountsRepository } from "../accounts/accounts.repository";
import { cardsRepository } from "../cards/cards.repository";
import { categoriesRepository } from "../categories/categories.repository";
import { AppError } from "../../shared/errors/AppError";
import { prisma } from "../../shared/database/prisma";
import { transactionsService } from "../transactions/transactions.service";
import { subscriptionsRepository } from "./subscriptions.repository";
import { CreateSubscriptionDTO, UpdateSubscriptionDTO } from "./subscriptions.types";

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

    return subscriptionsRepository.update(id, {
      accountId: data.accountId ?? null,
      cardId: data.cardId ?? null,
      categoryId: data.categoryId,
      name: data.name,
      description: data.description,
      amount: data.amount,
      billingCycle: data.billingCycle,
      nextBillingDate: data.nextBillingDate,
      status: data.status,
      color: data.color,
      icon: data.icon,
    });
  }

  async delete(id: string, workspaceId: string) {
    const subscription = await subscriptionsRepository.findById(id, workspaceId);

    if (!subscription) {
      throw new AppError("Assinatura não encontrada", 404);
    }

    await subscriptionsRepository.delete(id);

    return {
      message: "Assinatura removida com sucesso",
    };
  }

  async processDueSubscriptions(workspaceId: string) {
    const today = this.startOfLocalDay(new Date());
    const subscriptions = await subscriptionsRepository.findDueByWorkspace(workspaceId, today);

    for (const subscription of subscriptions) {
      let referenceDate = this.startOfLocalDay(subscription.nextBillingDate);

      while (referenceDate <= today) {
        await prisma.$transaction(async (tx) => {
          const currentSubscription = await subscriptionsRepository.findById(subscription.id, workspaceId, tx);

          if (!currentSubscription || currentSubscription.status !== "ACTIVE") {
            return;
          }

          if (!currentSubscription.accountId && !currentSubscription.cardId) {
            await subscriptionsRepository.update(
              currentSubscription.id,
              {
                accountId: null,
                cardId: null,
                categoryId: currentSubscription.categoryId,
                name: currentSubscription.name,
                description: currentSubscription.description,
                amount: Number(currentSubscription.amount),
                billingCycle: currentSubscription.billingCycle,
                nextBillingDate: this.addBillingCycle(referenceDate, currentSubscription.billingCycle),
                status: "PAUSED",
                color: currentSubscription.color,
                icon: currentSubscription.icon,
              },
              tx
            );
            return;
          }

          const existingCharge = await subscriptionsRepository.findCharge(
            currentSubscription.id,
            referenceDate,
            tx
          );

          if (!existingCharge) {
            const transaction = await transactionsService.createInTransaction(
              workspaceId,
              {
                type: "EXPENSE",
                amount: Number(currentSubscription.amount),
                description: currentSubscription.name,
                sourceAccountId: currentSubscription.accountId ?? undefined,
                cardId: currentSubscription.cardId ?? undefined,
                categoryId: currentSubscription.categoryId ?? undefined,
                notes: currentSubscription.description ?? undefined,
                transactionDate: referenceDate,
                installmentsCount: 1,
              },
              tx,
              "SUBSCRIPTION_CHARGE"
            );

            await subscriptionsRepository.createCharge(
              {
                workspaceId,
                subscriptionId: currentSubscription.id,
                transactionId: transaction.id,
                referenceDate,
                amount: Number(currentSubscription.amount),
              },
              tx
            );
          }

          await subscriptionsRepository.update(
            currentSubscription.id,
            {
              accountId: currentSubscription.accountId,
              cardId: currentSubscription.cardId,
              categoryId: currentSubscription.categoryId,
              name: currentSubscription.name,
              description: currentSubscription.description,
              amount: Number(currentSubscription.amount),
              billingCycle: currentSubscription.billingCycle,
              nextBillingDate: this.addBillingCycle(referenceDate, currentSubscription.billingCycle),
              status: currentSubscription.status,
              color: currentSubscription.color,
              icon: currentSubscription.icon,
            },
            tx
          );
        }, PRISMA_TRANSACTION_OPTIONS);

        referenceDate = this.addBillingCycle(referenceDate, subscription.billingCycle);
      }
    }
  }

  private async validateRelations(
    workspaceId: string,
    data: {
      accountId?: string;
      cardId?: string;
      categoryId?: string;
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
    }
  }

  private addBillingCycle(date: Date, billingCycle: CreateSubscriptionDTO["billingCycle"]) {
    const monthsByCycle: Record<CreateSubscriptionDTO["billingCycle"], number> = {
      MONTHLY: 1,
      BIMONTHLY: 2,
      QUARTERLY: 3,
      SEMIANNUAL: 6,
      ANNUAL: 12,
    };
    const desiredDay = date.getDate();
    const target = new Date(date.getFullYear(), date.getMonth() + monthsByCycle[billingCycle], 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();

    return new Date(target.getFullYear(), target.getMonth(), Math.min(desiredDay, lastDay), 12);
  }

  private startOfLocalDay(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  }
}

export const subscriptionsService = new SubscriptionsService();
