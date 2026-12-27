import { AppError } from "../../shared/errors/AppError";
import { prisma } from "../../shared/database/prisma";
import { authService } from "../auth/auth.service";
import { usersRepository } from "./users.repository";
import { updateUserProfileSchema } from "./users.schemas";
import { z } from "zod";

type UpdateUserProfileDTO = z.infer<typeof updateUserProfileSchema>;

const PRISMA_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

export class UsersService {
  async me(userId: string) {
    const user = await usersRepository.findById(userId);

    if (!user) {
      throw new AppError("Usuário não encontrado", 404);
    }

    return user;
  }

  async updateProfile(userId: string, data: UpdateUserProfileDTO) {
    const user = await usersRepository.findById(userId);

    if (!user) {
      throw new AppError("Usuário não encontrado", 404);
    }

    const emailOwner = await usersRepository.findByEmail(data.email);

    if (emailOwner && emailOwner.id !== userId) {
      throw new AppError("Já existe uma conta com este e-mail", 409);
    }

    if (data.email !== user.email.toLowerCase()) {
      await authService.checkPassword(userId, data.currentPassword);
    }

    return usersRepository.update(userId, {
      name: data.name,
      email: data.email,
    });
  }

  async deleteAccount(userId: string) {
    const user = await usersRepository.findById(userId);

    if (!user) {
      throw new AppError("Usuário não encontrado", 404);
    }

    await prisma.$transaction(async (tx) => {
      const ownedWorkspaces = await tx.workspace.findMany({
        where: {
          ownerId: userId,
        },
        select: {
          id: true,
        },
      });
      const ownedWorkspaceIds = ownedWorkspaces.map((workspace) => workspace.id);

      if (ownedWorkspaceIds.length > 0) {
        await tx.subscriptionCharge.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.installment.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.cardInvoice.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.subscription.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.transaction.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.goal.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.shoppingList.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        // Os itens de cada planejamento saem junto com ele.
        await tx.categorySpendingPlan.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.investmentContribution.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.investment.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.category.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.card.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.account.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.workspaceMember.deleteMany({
          where: {
            workspaceId: {
              in: ownedWorkspaceIds,
            },
          },
        });
        await tx.workspace.deleteMany({
          where: {
            id: {
              in: ownedWorkspaceIds,
            },
          },
        });
      }

      await tx.workspaceMember.deleteMany({
        where: {
          userId,
        },
      });

      await usersRepository.delete(userId, tx);
    }, PRISMA_TRANSACTION_OPTIONS);

    return {
      message: "Conta removida com sucesso",
    };
  }
}

export const usersService = new UsersService();
