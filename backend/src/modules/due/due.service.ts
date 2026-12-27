import { subscriptionsService } from "../subscriptions/subscriptions.service";
import { transactionsService } from "../transactions/transactions.service";

export class DueService {
  /** O que venceu até hoje passa a valer: cobranças de assinatura e lançamentos previstos. */
  async run(workspaceId: string) {
    await subscriptionsService.processDueSubscriptions(workspaceId);
    await transactionsService.settleDue(workspaceId);
  }
}

export const dueService = new DueService();
