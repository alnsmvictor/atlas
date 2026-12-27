import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../shared/database/prisma";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** O que já foi comprado fica guardado, mas não volta para a lista. */
const include = {
  category: { select: { id: true, name: true, color: true, icon: true } },
  items: { where: { status: { not: "PURCHASED" } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { photo: { select: { version: true } } } },
} satisfies Prisma.ShoppingListInclude;

export type ShoppingListWithItems = Prisma.ShoppingListGetPayload<{ include: typeof include }>;

export class ShoppingListsRepository {
  async findAllByWorkspace(workspaceId: string) {
    return prisma.shoppingList.findMany({ where: { workspaceId }, include, orderBy: { createdAt: "asc" } });
  }

  async findById(id: string, workspaceId: string, tx: PrismaTransaction = prisma) {
    return tx.shoppingList.findFirst({ where: { id, workspaceId }, include });
  }

  /** Segura a lista enquanto a compra é lançada, para dois aparelhos não lançarem o mesmo carrinho. */
  async lock(id: string, tx: PrismaTransaction) {
    await tx.$queryRaw`SELECT "id" FROM "shopping_lists" WHERE "id" = ${id} FOR UPDATE`;
  }

  async create(data: { workspaceId: string; categoryId: string; name: string }) {
    return prisma.shoppingList.create({ data, include });
  }

  async update(id: string, data: { categoryId: string; name: string }) {
    return prisma.shoppingList.update({ where: { id }, data, include });
  }

  async delete(id: string) {
    await prisma.shoppingList.deleteMany({ where: { id } });
  }

  async createItem(data: Prisma.ShoppingItemUncheckedCreateInput, tx: PrismaTransaction) {
    return tx.shoppingItem.create({ data });
  }

  async updateItem(id: string, data: Prisma.ShoppingItemUncheckedUpdateInput, tx: PrismaTransaction) {
    return tx.shoppingItem.update({ where: { id }, data });
  }

  async deleteItem(id: string, tx: PrismaTransaction) {
    await tx.shoppingItem.deleteMany({ where: { id } });
  }

  async setPhoto(itemId: string, data: Buffer, tx: PrismaTransaction) {
    const photo = { data: new Uint8Array(data), version: randomUUID() };
    await tx.shoppingItemPhoto.upsert({ where: { itemId }, create: { itemId, ...photo }, update: photo });
  }

  async deletePhoto(itemId: string, tx: PrismaTransaction) {
    await tx.shoppingItemPhoto.deleteMany({ where: { itemId } });
  }

  async findPhoto(itemId: string, listId: string, workspaceId: string) {
    return prisma.shoppingItemPhoto.findFirst({ where: { itemId, item: { listId, list: { workspaceId } } } });
  }

  async markAsPurchased(ids: string[], transactionId: string, tx: PrismaTransaction) {
    await tx.shoppingItem.updateMany({ where: { id: { in: ids } }, data: { status: "PURCHASED", transactionId } });
  }
}

export const shoppingListsRepository = new ShoppingListsRepository();
