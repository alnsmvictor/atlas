import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class UsersRepository {
  async findById(id: string, tx: PrismaTransaction = prisma) {
    return tx.user.findUnique({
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

  async findByEmail(email: string, tx: PrismaTransaction = prisma) {
    return tx.user.findUnique({
      where: {
        email,
      },
      select: {
        id: true,
        email: true,
      },
    });
  }

  async update(
    id: string,
    data: {
      name: string;
      email: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.user.update({
      where: {
        id,
      },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });
  }

  async delete(id: string, tx: PrismaTransaction = prisma) {
    return tx.user.delete({
      where: {
        id,
      },
    });
  }
}

export const usersRepository = new UsersRepository();
