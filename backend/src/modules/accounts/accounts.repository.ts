import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class AccountsRepository {
    async create(
        data: {
            workspaceId: string;
            name: string;
            institution?: string | null;
            type: "CHECKING" | "SAVINGS" | "INVESTMENT" | "CASH";
            currency: string;
            description?: string | null;
            initialBalance: number;
            currentBalance: number;
            color?: string;
            icon?: string;
        },
        tx: PrismaTransaction = prisma
    ) {
        return tx.account.create({
            data,
        });
    }

    async findAllByWorkspace(workspaceId: string) {
        return prisma.account.findMany({
            where: {
                workspaceId,
                isActive: true,
            },
            orderBy: {
                createdAt: "desc",
            },
        });
    }

    async findById(id: string, workspaceId: string, tx: PrismaTransaction = prisma) {
        return tx.account.findFirst({
            where: {
                id,
                workspaceId,
                isActive: true,
            },
        });
    }

    async update(
        id: string,
        data: {
            name: string;
            institution?: string | null;
            type: "CHECKING" | "SAVINGS" | "INVESTMENT" | "CASH";
            currency: string;
            description?: string | null;
            initialBalance: number;
            color?: string;
            icon?: string;
            isActive?: boolean;
        },
        tx: PrismaTransaction = prisma
    ) {
        return tx.account.update({
            where: {
                id,
            },
            data,
        });
    }

    async deactivate(id: string, tx: PrismaTransaction = prisma) {
        return tx.account.update({
            where: {
                id,
            },
            data: {
                isActive: false,
            },
        });
    }

    /** Segura a conta até o fim da transação, para o saldo conferido ser o mesmo que é debitado. */
    async lock(accountId: string, tx: PrismaTransaction) {
        await tx.$queryRaw`SELECT "id" FROM "accounts" WHERE "id" = ${accountId} FOR UPDATE`;
    }

    async increaseBalance( accountId: string, amount: number, tx: PrismaTransaction = prisma) {
        return tx.account.update({
            where: {
                id: accountId,
            },
            data: {
                currentBalance: {
                    increment: amount,
                },
            },
        });
    }

    async decreaseBalance( accountId: string, amount: number, tx: PrismaTransaction = prisma) {
        return tx.account.update({
            where: {
                id: accountId,
            },
            data: {
                currentBalance: {
                    decrement: amount,
                },
            },
        });
    }
}

export const accountsRepository = new AccountsRepository();
