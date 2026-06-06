import { prisma } from "../../shared/database/prisma";
type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class AuthRepository {
  async findByEmail(email: string) {
    return prisma.user.findUnique({
      where: {
        email,
      },
    });
  }

   async createUser(
    data: {
      name: string;
      email: string;
      passwordHash: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.user.create({
      data,
    });
  }
}

export const authRepository = new AuthRepository();