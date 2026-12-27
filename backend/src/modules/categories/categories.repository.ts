import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export class CategoriesRepository {
    async create(
        data: {
            workspaceId: string;
            name: string;
            type: "INCOME" | "EXPENSE" | "TRANSFER";
            color?: string;
            icon?: string;
        },
        tx: PrismaTransaction = prisma
    ) {
        return tx.category.create({
            data,
        });
    }

    async findAllByWorkspace(workspaceId: string) {
        return prisma.category.findMany({
            where: {
                workspaceId,
            },
            orderBy: {
                name: "asc",
            },
        });
    }

    async findById(id: string, workspaceId: string) {
        return prisma.category.findFirst({
            where: {
                id,
                workspaceId,
            },
        });
    }

    async findByName(workspaceId: string, name: string) {
        return prisma.category.findFirst({
            where: {
                workspaceId,
                name,
            },
        });
    }

    async update(
        id: string,
        data: {
            name: string;
            type: "INCOME" | "EXPENSE" | "TRANSFER";
            color?: string;
            icon?: string;
        },
        tx: PrismaTransaction = prisma
    ) {
        return tx.category.update({
            where: {
                id,
            },
            data,
        });
    }

    async isInUse(id: string) {
        const category = await prisma.category.findUnique({
            where: {
                id,
            },
            select: {
                _count: {
                    select: {
                        transactions: true,
                        subscriptions: true,
                        spendingPlanItems: true,
                        shoppingLists: true,
                    },
                },
            },
        });

        return Object.values(category?._count ?? {}).some((count) => count > 0);
    }
}

export const categoriesRepository = new CategoriesRepository();
