import { AppError } from "../../shared/errors/AppError";
import { accountsRepository } from "../accounts/accounts.repository";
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

    return cardsRepository.update(id, {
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
}

export const cardsService = new CardsService();