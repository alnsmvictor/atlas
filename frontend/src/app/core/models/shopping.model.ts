export type ShoppingItemStatus = "PENDING" | "IN_CART" | "LATER";

export interface ShoppingItem {
  id: string;
  name: string;
  quantity: string | null;
  /** Os preços são da linha inteira, não da unidade. */
  expectedPrice: number | null;
  /** O preço da prateleira, só para o que está no carrinho. */
  actualPrice: number | null;
  status: ShoppingItemStatus;
  pickedAt: string | null;
}

export interface ShoppingList {
  id: string;
  name: string;
  category: { id: string; name: string; color: string | null; icon: string | null };
  /** O mês atual da categoria em Gastos por categoria; vazio quando ela não tem limite. */
  budget: { limit: number; spent: number; remaining: number } | null;
  items: ShoppingItem[];
}

export interface ShoppingListRequest {
  name: string;
  categoryId: string;
}

export interface CreateShoppingItemRequest {
  name: string;
  quantity?: string | null;
  expectedPrice?: number | null;
}

export type UpdateShoppingItemRequest = Partial<Pick<ShoppingItem, "name" | "quantity" | "expectedPrice" | "actualPrice" | "status">>;

export interface CheckoutRequest {
  total: number;
  accountId?: string;
  cardId?: string;
  installmentsCount?: number;
  transactionDate: string;
}
