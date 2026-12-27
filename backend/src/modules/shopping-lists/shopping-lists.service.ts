import { prisma } from "../../shared/database/prisma";
import { AppError } from "../../shared/errors/AppError";
import { atNoon, today } from "../../shared/utils/dates";
import { fromDataUrl, toItemPhoto } from "../../shared/links/photo";
import { toCents } from "../../shared/utils/money";
import { categoriesRepository } from "../categories/categories.repository";
import { categorySpendingService } from "../category-spending/category-spending.service";
import { dueService } from "../due/due.service";
import { transactionsService } from "../transactions/transactions.service";
import { ShoppingListWithItems, shoppingListsRepository } from "./shopping-lists.repository";
import { CheckoutDTO, CreateShoppingItemDTO, ShoppingListDTO, UpdateShoppingItemDTO } from "./shopping-lists.types";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type Budgets = Map<string, { limit: number; spent: number; remaining: number }>;

const PRISMA_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

const toPrice = (value: unknown) => (value === null || value === undefined ? null : Number(value));

export class ShoppingListsService {
  async findAll(workspaceId: string) {
    await dueService.run(workspaceId);
    const lists = await shoppingListsRepository.findAllByWorkspace(workspaceId);
    const budgets = await this.getBudgets(workspaceId);

    return lists.map((list) => this.toViewModel(list, budgets));
  }

  async create(workspaceId: string, data: ShoppingListDTO) {
    await this.ensureExpenseCategory(data.categoryId, workspaceId);
    const list = await shoppingListsRepository.create({ workspaceId, categoryId: data.categoryId, name: data.name });

    return this.toViewModel(list, await this.getBudgets(workspaceId));
  }

  async update(id: string, workspaceId: string, data: ShoppingListDTO) {
    await this.findList(id, workspaceId);
    await this.ensureExpenseCategory(data.categoryId, workspaceId);
    const list = await shoppingListsRepository.update(id, { categoryId: data.categoryId, name: data.name });

    return this.toViewModel(list, await this.getBudgets(workspaceId));
  }

  /** As compras já lançadas continuam em Transações. */
  async delete(id: string, workspaceId: string) {
    await this.findList(id, workspaceId);
    await shoppingListsRepository.delete(id);

    return { message: "Lista removida com sucesso" };
  }

  async addItem(id: string, workspaceId: string, data: CreateShoppingItemDTO) {
    const photo = data.photo ? await toItemPhoto(fromDataUrl(data.photo)) : null;

    return this.change(id, workspaceId, async (_list, tx) => {
      const item = await shoppingListsRepository.createItem(
        { listId: id, name: data.name, quantity: data.quantity, expectedPrice: data.expectedPrice, link: data.link },
        tx
      );
      if (photo) await shoppingListsRepository.setPhoto(item.id, photo, tx);
    });
  }

  async updateItem(id: string, itemId: string, workspaceId: string, data: UpdateShoppingItemDTO) {
    const photo = data.photo ? await toItemPhoto(fromDataUrl(data.photo)) : null;

    return this.change(id, workspaceId, async (list, tx) => {
      const item = this.findItem(list, itemId);
      const status = data.status ?? item.status;
      const expectedPrice = data.expectedPrice === undefined ? toPrice(item.expectedPrice) : data.expectedPrice;
      let actualPrice = data.actualPrice === undefined ? toPrice(item.actualPrice) : data.actualPrice;

      // O preço da prateleira vale só para o que está no carrinho.
      if (status !== "IN_CART") actualPrice = null;

      if (status === "IN_CART" && actualPrice === null && expectedPrice === null) {
        throw new AppError("Informe o preço para pôr o item no carrinho", 400);
      }

      await shoppingListsRepository.updateItem(
        itemId,
        {
          name: data.name,
          quantity: data.quantity,
          link: data.link,
          expectedPrice,
          actualPrice,
          status,
          pickedAt: status !== "IN_CART" ? null : item.status === "IN_CART" ? undefined : new Date(),
        },
        tx
      );
      if (photo) await shoppingListsRepository.setPhoto(itemId, photo, tx);
      else if (data.photo === null) await shoppingListsRepository.deletePhoto(itemId, tx);
    });
  }

  async deleteItem(id: string, itemId: string, workspaceId: string) {
    return this.change(id, workspaceId, async (list, tx) => {
      this.findItem(list, itemId);
      await shoppingListsRepository.deleteItem(itemId, tx);
    });
  }

  async findPhoto(id: string, itemId: string, workspaceId: string) {
    const photo = await shoppingListsRepository.findPhoto(itemId, id, workspaceId);

    if (!photo) {
      throw new AppError("Foto não encontrada", 404);
    }

    return photo.data;
  }

  /** O carrinho vira uma despesa na categoria da lista. O que falta pegar continua na lista. */
  async checkout(id: string, workspaceId: string, data: CheckoutDTO) {
    const { categoryId, name } = await this.findList(id, workspaceId);

    if (atNoon(data.transactionDate) > today()) {
      throw new AppError("A data da compra não pode ser futura", 400);
    }

    const expense = {
      type: "EXPENSE" as const,
      description: name,
      categoryId,
      sourceAccountId: data.accountId,
      cardId: data.cardId,
      installmentsCount: data.installmentsCount,
      transactionDate: data.transactionDate,
    };
    await transactionsService.validate(workspaceId, { ...expense, amount: data.total });

    let transactionId = "";
    const list = await this.change(id, workspaceId, async (current, tx) => {
      const cart = current.items.filter((item) => item.status === "IN_CART");
      const cents = cart.reduce((total, item) => total + toCents(item.actualPrice ?? item.expectedPrice), 0);

      if (!cart.length || cents !== toCents(data.total) || current.categoryId !== categoryId) {
        throw new AppError("O carrinho mudou. Confira os itens e finalize de novo.", 409);
      }

      const transaction = await transactionsService.createInTransaction(
        workspaceId,
        { ...expense, amount: cents / 100, notes: cart.map((item) => item.name).join(", ") },
        tx
      );
      transactionId = transaction.id;
      await shoppingListsRepository.markAsPurchased(cart.map((item) => item.id), transactionId, tx);
    });

    return { transactionId, list };
  }

  /** Toda mudança nos itens espera a vez na mesma lista e devolve a lista já atualizada. */
  private async change(
    id: string,
    workspaceId: string,
    action: (list: ShoppingListWithItems, tx: PrismaTransaction) => Promise<void>
  ) {
    const list = await prisma.$transaction(async (tx) => {
      await shoppingListsRepository.lock(id, tx);
      await action(await this.findList(id, workspaceId, tx), tx);

      return this.findList(id, workspaceId, tx);
    }, PRISMA_TRANSACTION_OPTIONS);

    return this.toViewModel(list, await this.getBudgets(workspaceId));
  }

  private async findList(id: string, workspaceId: string, tx?: PrismaTransaction) {
    const list = await shoppingListsRepository.findById(id, workspaceId, tx);

    if (!list) {
      throw new AppError("Lista não encontrada", 404);
    }

    return list;
  }

  private findItem(list: ShoppingListWithItems, itemId: string) {
    const item = list.items.find(({ id }) => id === itemId);

    if (!item) {
      throw new AppError("Item não encontrado nesta lista", 404);
    }

    return item;
  }

  private async ensureExpenseCategory(categoryId: string, workspaceId: string) {
    const category = await categoriesRepository.findById(categoryId, workspaceId);

    if (!category) {
      throw new AppError("Categoria não encontrada", 404);
    }

    if (category.type !== "EXPENSE") {
      throw new AppError("Escolha uma categoria de despesa para a lista", 400);
    }
  }

  /** O que resta no mês atual em cada categoria do planejamento, pela mesma conta de Gastos por categoria. */
  private async getBudgets(workspaceId: string): Promise<Budgets> {
    const now = today();
    const { plan } = await categorySpendingService.findByPeriod(workspaceId, now.getMonth() + 1, now.getFullYear());

    return new Map(
      (plan?.items ?? []).map((item) => [
        item.category.id,
        { limit: item.limitAmount, spent: item.spentAmount, remaining: item.remainingAmount },
      ])
    );
  }

  private toViewModel(list: ShoppingListWithItems, budgets: Budgets) {
    return {
      id: list.id,
      name: list.name,
      category: list.category,
      budget: budgets.get(list.categoryId) ?? null,
      items: list.items.map((item) => ({
        id: item.id,
        name: item.name,
        quantity: item.quantity,
        link: item.link,
        photo: item.photo?.version ?? null,
        expectedPrice: toPrice(item.expectedPrice),
        actualPrice: toPrice(item.actualPrice),
        status: item.status,
        pickedAt: item.pickedAt,
      })),
    };
  }
}

export const shoppingListsService = new ShoppingListsService();
