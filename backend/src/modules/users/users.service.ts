import { AppError } from "../../shared/errors/AppError";
import { usersRepository } from "./users.repository";

export class UsersService {
  async me(userId: string) {
    const user = await usersRepository.findById(userId);

    if (!user) {
      throw new AppError("Usuário não encontrado", 404);
    }

    return user;
  }
}

export const usersService = new UsersService();