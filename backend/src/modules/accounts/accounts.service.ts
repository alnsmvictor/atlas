import { accountsRepository } from "./accounts.repository";
import { CreateAccountDTO, UpdateAccountDTO } from "./accounts.types";
import { AppError } from "../../shared/errors/AppError";

export class AccountsService {
  async create(workspaceId: string, data: CreateAccountDTO) {
    const account = await accountsRepository.create({
      workspaceId,
      name: data.name,
      institution: data.institution,
      type: data.type,
      currency: data.currency,
      description: data.description,
      initialBalance: data.initialBalance,
      currentBalance: data.initialBalance,
      color: data.color,
      icon: data.icon,
    });

    return account;
  }

  async findAll(workspaceId: string) {
    return accountsRepository.findAllByWorkspace(workspaceId);
  }

  async findById(id: string, workspaceId: string) {
  const account = await accountsRepository.findById(id, workspaceId);

  if (!account) {
    throw new AppError("Conta não encontrada", 404);
  }

  return account;
  }

  async update(id: string, workspaceId: string, data: UpdateAccountDTO) {
    const account = await accountsRepository.findById(id, workspaceId);

    if (!account) {
      throw new AppError("Conta nao encontrada", 404);
    }

    return accountsRepository.update(id, {
      name: data.name,
      institution: data.institution,
      type: data.type,
      currency: data.currency,
      description: data.description,
      initialBalance: data.initialBalance,
      color: data.color,
      icon: data.icon,
      isActive: data.isActive,
    });
  }

  async delete(id: string, workspaceId: string) {
    const account = await accountsRepository.findById(id, workspaceId);

    if (!account) {
      throw new AppError("Conta nao encontrada", 404);
    }

    await accountsRepository.deactivate(id);

    return {
      message: "Conta removida com sucesso",
    };
  }
}

export const accountsService = new AccountsService();
