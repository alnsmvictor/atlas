import { prisma } from "../../shared/database/prisma";
import { AppError } from "../../shared/errors/AppError";
import { accountsRepository } from "../accounts/accounts.repository";
import { cardInvoicesRepository } from "../card-invoices/card-invoices.repository";
import { cardInvoicesService } from "../card-invoices/card-invoices.service";
import { cardsRepository } from "./cards.repository";
import { subscriptionsRepository } from "../subscriptions/subscriptions.repository";
import { CreateCardDTO, UpdateCardDTO } from "./cards.types";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

const PRISMA_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export class CardsService {
  async create(workspaceId: string, data: CreateCardDTO) {
    if (data.accountId) {
      const account = await accountsRepository.findById(data.accountId, workspaceId);

      if (!account) {
        throw new AppError("Conta vinculada não encontrada", 404);
      }
    }

    return cardsRepository.create({
      workspaceId,
      accountId: data.accountId,
      name: data.name,
      institution: data.institution,
      brand: data.brand,
      limit: data.limit,
      closingDay: data.closingDay,
      dueDay: data.dueDay,
      color: data.color,
      icon: data.icon,
    });
  }

  async findAll(workspaceId: string) {
    await cardInvoicesService.refreshInvoiceStatuses(workspaceId);
    return cardsRepository.findAllByWorkspace(workspaceId);
  }

  async update(id: string, workspaceId: string, data: UpdateCardDTO) {
    const card = await cardsRepository.findById(id, workspaceId);

    if (!card) {
      throw new AppError("Cartão não encontrado", 404);
    }

    if (data.accountId) {
      const account = await accountsRepository.findById(data.accountId, workspaceId);

      if (!account) {
        throw new AppError("Conta vinculada não encontrada", 404);
      }
    }

    return prisma.$transaction(async (tx) => {
      await cardsRepository.lock(id, tx);

      if (data.status === "INACTIVE" && card.status !== "INACTIVE") {
        await this.ensureNoDebt(id, workspaceId, tx);
      }

      const updatedCard = await cardsRepository.update(
        id,
        {
          accountId: data.accountId ?? null,
          name: data.name,
          institution: data.institution ?? null,
          brand: data.brand,
          limit: data.limit,
          closingDay: data.closingDay,
          dueDay: data.dueDay,
          status: data.status,
          color: data.color,
          icon: data.icon,
        },
        tx
      );

      if (card.closingDay === data.closingDay && card.dueDay === data.dueDay) {
        return updatedCard;
      }

      await this.refreshInvoiceDates(id, workspaceId, data.closingDay, data.dueDay, tx);
      await cardInvoicesService.syncCard(id, workspaceId, tx);

      return (await cardsRepository.findById(id, workspaceId, tx)) ?? updatedCard;
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  async delete(id: string, workspaceId: string) {
    const card = await cardsRepository.findById(id, workspaceId);

    if (!card) {
      throw new AppError("Cartão não encontrado", 404);
    }

    await prisma.$transaction(async (tx) => {
      await cardsRepository.lock(id, tx);
      await this.ensureNoDebt(id, workspaceId, tx);
      await cardsRepository.delete(id, tx);
      await subscriptionsRepository.pauseAll({ workspaceId, cardId: id }, tx);
    }, PRISMA_TRANSACTION_OPTIONS);

    return {
      message: "Cartão removido com sucesso",
    };
  }

  /** Um cartão removido some das telas; com fatura a pagar, a dívida sumiria junto. */
  private async ensureNoDebt(id: string, workspaceId: string, tx: PrismaTransaction) {
    const { debt } = await cardInvoicesService.syncCard(id, workspaceId, tx);

    if (debt > 0) {
      throw new AppError(`Este cartão ainda tem ${currency.format(debt)} a pagar. Pague as faturas antes de excluir.`, 409);
    }
  }

  private async refreshInvoiceDates(
    cardId: string,
    workspaceId: string,
    closingDay: number,
    dueDay: number,
    tx: PrismaTransaction
  ) {
    const invoices = await cardInvoicesRepository.findAllByCard(cardId, workspaceId, tx);

    for (const invoice of invoices) {
      if (invoice.status === "PAID") {
        continue;
      }

      const closingDate = cardInvoicesService.buildInvoiceClosingDate(
        invoice.referenceYear,
        invoice.referenceMonth,
        closingDay
      );

      await cardInvoicesRepository.updateDates(invoice.id, {
        openingDate: cardInvoicesService.buildInvoiceOpeningDate(closingDate),
        closingDate,
        dueDate: cardInvoicesService.buildInvoiceDueDate(closingDate, dueDay),
      }, tx);
    }
  }
}

export const cardsService = new CardsService();
