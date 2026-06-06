import bcrypt from "bcrypt";
import { AppError } from "../../shared/errors/AppError";
import { authRepository } from "./auth.repository";
import { RegisterDTO, LoginDTO } from "./auth.types";
import { generateAccessToken } from "../../shared/utils/jwt";
import { workspacesRepository } from "../workspaces/workspaces.repository";
import { prisma } from "../../shared/database/prisma";

export class AuthService {
  async register(data: RegisterDTO) {
    const userAlreadyExists = await authRepository.findByEmail(data.email);

    if (userAlreadyExists) {
      throw new AppError("Email já cadastrado", 409);
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    const user = await prisma.$transaction(async (tx) => {
      const user = await authRepository.createUser(
        {
          name: data.name,
          email: data.email,
          passwordHash,
        },
        tx
      );

      const workspace =
        await workspacesRepository.createWorkspace(
          {
            ownerId: user.id,
            name: "Meu Financeiro",
            type: "PERSONAL",
          },
          tx
        );

      await workspacesRepository.createMember(
        {
          workspaceId: workspace.id,
          userId: user.id,
          role: "OWNER",
        },
        tx
      );

      return user;
    });

    return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
  }
  
  async login(data: LoginDTO) {
  const user = await authRepository.findByEmail(data.email);

  if (!user) {
    throw new AppError("Email ou senha inválidos", 401);
  }

  const passwordMatches = await bcrypt.compare(data.password, user.passwordHash);

  if (!passwordMatches) {
    throw new AppError("Email ou senha inválidos", 401);
  }

  const accessToken = generateAccessToken(user.id);

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    accessToken,
  };
}
}

export const authService = new AuthService();