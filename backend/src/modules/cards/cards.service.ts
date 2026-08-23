import { AppError } from "../../shared/errors/AppError";
import { accountsRepository } from "../accounts/accounts.repository";
import { cardInvoicesRepository } from "../card-invoices/card-invoices.repository";
import { cardInvoicesService } from "../card-invoices/card-invoices.service";
import { cardsRepository } from "./cards.repository";
import { CreateCardDTO, UpdateCardDTO } from "./cards.types";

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

    const updatedCard = await cardsRepository.update(id, {
      accountId: data.accountId,
      name: data.name,
      institution: data.institution,
      brand: data.brand,
      limit: data.limit,
      closingDay: data.closingDay,
      dueDay: data.dueDay,
      status: data.status,
      color: data.color,
      icon: data.icon,
    });

    if (card.closingDay !== data.closingDay || card.dueDay !== data.dueDay) {
      await this.refreshInvoiceDates(id, workspaceId, data.closingDay, data.dueDay);
    }

    return updatedCard;
  }

  async delete(id: string, workspaceId: string) {
    const card = await cardsRepository.findById(id, workspaceId);

    if (!card) {
      throw new AppError("Cartão não encontrado", 404);
    }

    await cardsRepository.delete(id);

    return {
      message: "Cartão removido com sucesso",
    };
  }

  private async refreshInvoiceDates(
    cardId: string,
    workspaceId: string,
    closingDay: number,
    dueDay: number
  ) {
    const invoices = await cardInvoicesRepository.findAllByCard(cardId, workspaceId);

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
      });
    }
  }
}

export const cardsService = new CardsService();
