import bcrypt from "bcrypt";
import { AppError } from "../../shared/errors/AppError";
import { authRepository } from "./auth.repository";
import { RegisterDTO } from "./auth.types";

export class AuthService {
  async register(data: RegisterDTO) {
    const userAlreadyExists = await authRepository.findByEmail(data.email);

    if (userAlreadyExists) {
      throw new AppError("Email já cadastrado", 400);
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    const user = await authRepository.createUser({
      name: data.name,
      email: data.email,
      passwordHash,
    });

    return user;
  }
}

export const authService = new AuthService();