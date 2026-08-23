"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.usersService = exports.UsersService = void 0;
const AppError_1 = require("../../shared/errors/AppError");
const prisma_1 = require("../../shared/database/prisma");
const users_repository_1 = require("./users.repository");
const PRISMA_TRANSACTION_OPTIONS = {
    maxWait: 10000,
    timeout: 30000,
};
class UsersService {
    async me(userId) {
        const user = await users_repository_1.usersRepository.findById(userId);
        if (!user) {
            throw new AppError_1.AppError("Usuário não encontrado", 404);
        }
        return user;
    }
    async updateProfile(userId, data) {
        const user = await users_repository_1.usersRepository.findById(userId);
        if (!user) {
            throw new AppError_1.AppError("Usuario nao encontrado", 404);
        }
        const emailOwner = await users_repository_1.usersRepository.findByEmail(data.email);
        if (emailOwner && emailOwner.id !== userId) {
            throw new AppError_1.AppError("Email ja cadastrado", 409);
        }
        return users_repository_1.usersRepository.update(userId, {
            name: data.name,
            email: data.email,
        });
    }
    async deleteAccount(userId) {
        const user = await users_repository_1.usersRepository.findById(userId);
        if (!user) {
            throw new AppError_1.AppError("Usuario nao encontrado", 404);
        }
        await prisma_1.prisma.$transaction(async (tx) => {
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
            await users_repository_1.usersRepository.delete(userId, tx);
        }, PRISMA_TRANSACTION_OPTIONS);
        return {
            message: "Conta removida com sucesso",
        };
    }
}
exports.UsersService = UsersService;
exports.usersService = new UsersService();
//# sourceMappingURL=users.service.js.map