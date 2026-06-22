import { accountsRepository } from "../accounts/accounts.repository";
import { cardsRepository } from "../cards/cards.repository";
import { categoriesRepository } from "../categories/categories.repository";
import { AppError } from "../../shared/errors/AppError";
import { subscriptionsRepository } from "./subscriptions.repository";
import { CreateSubscriptionDTO, UpdateSubscriptionDTO } from "./subscriptions.types";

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
}

export const subscriptionsService = new SubscriptionsService();
