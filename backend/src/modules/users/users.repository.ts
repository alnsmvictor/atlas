import { prisma } from "../../shared/database/prisma";

export class UsersRepository {
  async findById(id: string) {
    return prisma.user.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });
  }
}

export const usersRepository = new UsersRepository();