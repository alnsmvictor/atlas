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

  async updatePassword(userId: string, passwordHash: string, tx: PrismaTransaction) {
    return tx.user.update({
      where: {
        id: userId,
      },
      data: {
        passwordHash,
      },
    });
  }

  async createSession(data: { userId: string; durationDays: number; expiresAt: Date }) {
    return prisma.session.create({
      data,
    });
  }

  async findActiveSession(id: string, userId: string) {
    return prisma.session.findFirst({
      where: {
        id,
        userId,
        expiresAt: {
          gt: new Date(),
        },
      },
    });
  }

  /** Devolve `false` se a sessão foi encerrada enquanto era renovada. */
  async renewSession(id: string, expiresAt: Date) {
    const { count } = await prisma.session.updateMany({
      where: {
        id,
      },
      data: {
        expiresAt,
      },
    });

    return count > 0;
  }

  async deleteSession(id: string) {
    return prisma.session.deleteMany({
      where: {
        id,
      },
    });
  }

  async deleteExpiredSessions(userId: string) {
    return prisma.session.deleteMany({
      where: {
        userId,
        expiresAt: {
          lte: new Date(),
        },
      },
    });
  }

  async deleteSessions(userId: string, exceptId: string | undefined, tx: PrismaTransaction) {
    return tx.session.deleteMany({
      where: {
        userId,
        id: exceptId ? { not: exceptId } : undefined,
      },
    });
  }

  async createPasswordReset(data: { userId: string; tokenHash: string; expiresAt: Date }) {
    return prisma.passwordReset.create({
      data,
    });
  }

  /** Apagar o pedido é o que o usa: dois envios do mesmo link não passam juntos. */
  async consumePasswordReset(tokenHash: string, tx: PrismaTransaction) {
    const reset = await tx.passwordReset.findUnique({
      where: {
        tokenHash,
      },
    });

    if (!reset || reset.expiresAt <= new Date()) {
      return null;
    }

    const { count } = await tx.passwordReset.deleteMany({
      where: {
        id: reset.id,
      },
    });

    return count > 0 ? reset : null;
  }

  async deletePasswordResets(userId: string, tx: PrismaTransaction = prisma) {
    return tx.passwordReset.deleteMany({
      where: {
        userId,
      },
    });
  }
}

export const authRepository = new AuthRepository();
