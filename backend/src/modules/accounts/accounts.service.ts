import { accountsRepository } from "./accounts.repository";
import { CreateAccountDTO } from "./accounts.types";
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
}

export const accountsService = new AccountsService();