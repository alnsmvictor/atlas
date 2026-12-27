import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class GoalsRepository {
  async create(
    data: {
      workspaceId: string;
      name: string;
      description?: string | null;
      targetAmount: number;
      currentAmount: number;
      status: "ACTIVE" | "COMPLETED" | "CANCELED";
      dueDate?: Date | null;
      color?: string;
      icon?: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.goal.create({ data });
  }

  async findAllByWorkspace(workspaceId: string) {
    return prisma.goal.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
    });
  }

  async findById(id: string, workspaceId: string) {
    return prisma.goal.findFirst({
      where: { id, workspaceId },
    });
  }

  async update(
    id: string,
    data: {
      name: string;
      description?: string | null;
      targetAmount: number;
      currentAmount: number;
      status: "ACTIVE" | "COMPLETED" | "CANCELED";
      dueDate?: Date | null;
      color?: string;
      icon?: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.goal.update({
      where: { id },
      data,
    });
  }

  async delete(id: string, tx: PrismaTransaction = prisma) {
    return tx.goal.delete({
      where: { id },
    });
  }
}

export const goalsRepository = new GoalsRepository();