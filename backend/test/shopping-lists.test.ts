import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { categoriesService } from "../src/modules/categories/categories.service";
import { categorySpendingService } from "../src/modules/category-spending/category-spending.service";
import { shoppingListsService } from "../src/modules/shopping-lists/shopping-lists.service";
import { createShoppingItemSchema, updateShoppingItemSchema } from "../src/modules/shopping-lists/shopping-lists.schemas";
import { transactionsService } from "../src/modules/transactions/transactions.service";
import { usersService } from "../src/modules/users/users.service";
import { prisma } from "../src/shared/database/prisma";
import { createSpace, day } from "./helpers";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: day("2026-12-27") });
});
afterEach(() => {
  vi.useRealTimers();
});

/** A lista do desenho: arroz e café no carrinho, sabão por pegar e chocolate para depois. */
async function createMarket() {
  const space = await createSpace(100);
  const category = await categoriesService.create(space.id, { name: "Mercado", type: "EXPENSE" });
  const { id } = await shoppingListsService.create(space.id, { name: "Mercado do mês", categoryId: category.id });
  const add = async (name: string, expectedPrice?: number) => {
    vi.setSystemTime(Date.now() + 1000); // Cada item chega depois do outro, como na vida real.
    return (await shoppingListsService.addItem(id, space.id, { name, quantity: null, expectedPrice })).items.find((item) => item.name === name)!.id;
  };
  const set = (itemId: string, data: Partial<Parameters<typeof shoppingListsService.updateItem>[3]>) =>
    shoppingListsService.updateItem(id, itemId, space.id, { quantity: undefined, ...data });
  const items = { rice: await add("Arroz", 28.9), coffee: await add("Café", 21.5), soap: await add("Sabão em pó", 18.9), chocolate: await add("Chocolate", 14.9) };

  await set(items.rice, { status: "IN_CART" });
  await set(items.coffee, { status: "IN_CART", actualPrice: 22.9 });
  await set(items.chocolate, { status: "LATER" });

  const pay = (total: number, extra = {}) =>
    shoppingListsService.checkout(id, space.id, { total, accountId: space.account.id, transactionDate: day("2026-12-27"), ...extra });

  return { space, category, id, items, add, set, pay };
}

const statuses = (list: { items: { name: string; status: string }[] }) => Object.fromEntries(list.items.map((item) => [item.name, item.status]));

describe("lista de compras", () => {
  it("finalizar cria a despesa do que está no carrinho e deixa o resto", async () => {
    const { space, category, pay } = await createMarket();

    const { list, transactionId } = await pay(51.8);

    expect(statuses(list)).toEqual({ "Sabão em pó": "PENDING", Chocolate: "LATER" });
    expect(await space.balance()).toBe(48.2);
    const [expense] = await transactionsService.findAll(space.id);
    expect(expense).toMatchObject({ id: transactionId, type: "EXPENSE", kind: "STANDARD", status: "PAID", description: "Mercado do mês", notes: "Arroz, Café", categoryId: category.id });
    expect(Number(expense.amount)).toBe(51.8);
    expect(await prisma.shoppingItem.count({ where: { transactionId, status: "PURCHASED" } })).toBe(2);
  });

  it("dois aparelhos finalizando juntos lançam uma compra só", async () => {
    const { space, pay } = await createMarket();
    const results = await Promise.allSettled([pay(51.8), pay(51.8), pay(51.8)]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.transaction.count({ where: { workspaceId: space.id } })).toBe(1);
    expect(await space.balance()).toBe(48.2);
  });

  it("não lança se o carrinho mudou, está vazio, tem data futura ou não diz como pagar", async () => {
    const { space, items, set, pay } = await createMarket();

    await expect(pay(51.79)).rejects.toThrow("O carrinho mudou");
    await expect(pay(51.8, { transactionDate: day("2026-12-28") })).rejects.toThrow("não pode ser futura");
    await expect(pay(51.8, { accountId: undefined })).rejects.toThrow("conta de origem ou cartão");
    await set(items.rice, { status: "PENDING" });
    await set(items.coffee, { status: "PENDING" });
    await expect(pay(51.8)).rejects.toThrow("O carrinho mudou");
    expect(await space.balance()).toBe(100);
  });

  it("no cartão a compra vai para a fatura", async () => {
    const { space, pay } = await createMarket();
    const card = await space.card();

    await pay(51.8, { accountId: undefined, cardId: card.id, installmentsCount: 2 });

    expect(await space.balance()).toBe(100);
    expect((await space.invoices(card.id)).map((invoice) => invoice.total)).toEqual([25.9, 25.9]);
  });

  it("resta no mês segue Gastos por categoria e cai depois da compra", async () => {
    const { space, category, id, pay } = await createMarket();
    const budget = async () => (await shoppingListsService.findAll(space.id)).find((list) => list.id === id)!.budget;
    expect(await budget()).toBeNull();

    await categorySpendingService.create(space.id, { referenceMonth: 12, referenceYear: 2026, baseAmount: 1000, categories: [{ categoryId: category.id, percentage: 10 }] });
    expect(await budget()).toEqual({ limit: 100, spent: 0, remaining: 100 });
    expect((await pay(51.8)).list.budget!.remaining).toBeCloseTo(48.2);
  });

  it("item sem preço não entra no carrinho, e o preço da prateleira sai junto com ele", async () => {
    const { add, set, items } = await createMarket();
    const chicken = await add("Frango");

    await expect(set(chicken, { status: "IN_CART" })).rejects.toThrow("Informe o preço");
    expect((await set(chicken, { status: "IN_CART", actualPrice: 12 })).items.find((item) => item.id === chicken)).toMatchObject({ actualPrice: 12, expectedPrice: null });
    await expect(set(items.rice, { expectedPrice: null })).rejects.toThrow("Informe o preço");

    const coffee = (await set(items.coffee, { status: "PENDING" })).items.find((item) => item.id === items.coffee);
    expect(coffee).toMatchObject({ actualPrice: null, expectedPrice: 21.5, pickedAt: null });
  });

  it("um espaço não alcança as listas do outro", async () => {
    const { id, items, category } = await createMarket();
    const other = await createSpace();

    expect(await shoppingListsService.findAll(other.id)).toEqual([]);
    await expect(shoppingListsService.delete(id, other.id)).rejects.toThrow("Lista não encontrada");
    await expect(shoppingListsService.deleteItem(id, items.rice, other.id)).rejects.toThrow("Lista não encontrada");
    await expect(shoppingListsService.create(other.id, { name: "Invasora", categoryId: category.id })).rejects.toThrow("Categoria não encontrada");
  });

  it("só aceita categoria de despesa, que depois não muda de tipo", async () => {
    const { space, category } = await createMarket();
    const income = await categoriesService.create(space.id, { name: "Salário", type: "INCOME" });

    await expect(shoppingListsService.create(space.id, { name: "Errada", categoryId: income.id })).rejects.toThrow("categoria de despesa");
    await expect(categoriesService.update(category.id, space.id, { name: "Mercado", type: "INCOME" })).rejects.toThrow("em uso");
  });

  it("excluir a transação, a lista ou a conta não deixa nada preso", async () => {
    const { space, id, pay } = await createMarket();
    const { transactionId } = await pay(51.8);

    await transactionsService.delete(transactionId, space.id);
    expect(await space.balance()).toBe(100);
    await shoppingListsService.delete(id, space.id);
    expect(await prisma.shoppingItem.count({ where: { listId: id } })).toBe(0);

    const second = await createMarket();
    await second.pay(51.8);
    const { ownerId } = await prisma.workspace.findUniqueOrThrow({ where: { id: second.space.id } });
    await usersService.deleteAccount(ownerId);
    expect(await prisma.shoppingList.count({ where: { workspaceId: second.space.id } })).toBe(0);
  });

  it("limpa a quantidade vazia e recusa nome vazio e preço zero", () => {
    expect(createShoppingItemSchema.parse({ name: " Pão ", quantity: " " })).toMatchObject({ name: "Pão", quantity: null });
    expect(updateShoppingItemSchema.parse({ status: "LATER" }).quantity).toBeUndefined();
    expect(createShoppingItemSchema.safeParse({ name: " " }).success).toBe(false);
    expect(createShoppingItemSchema.safeParse({ name: "Pão", expectedPrice: 0 }).success).toBe(false);
  });
});
