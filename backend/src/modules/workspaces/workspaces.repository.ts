import { prisma } from "../../shared/database/prisma";
type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class WorkspacesRepository {
  async createWorkspace(
    data: {
      ownerId: string;
      name: string;
      type: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.workspace.create({
      data,
    });
  }

  async createMember(
    data: {
      workspaceId: string;
      userId: string;
      role: string;
    },
    tx: PrismaTransaction = prisma
  ) {
    return tx.workspaceMember.create({
      data,
    });
  }

  async findMember(workspaceId: string, userId: string) {
    return prisma.workspaceMember.findFirst({
      where: {
        workspaceId,
        userId,
      },
    });
  }

  async findByUserId(userId: string) {
  return prisma.workspaceMember.findMany({
    where: {
      userId,
    },
    select: {
      role: true,
      workspace: {
        select: {
          id: true,
          name: true,
          type: true,
          createdAt: true,
        },
      },
    },
  });
}
}

export const workspacesRepository = new WorkspacesRepository();