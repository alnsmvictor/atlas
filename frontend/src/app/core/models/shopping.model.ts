export type ShoppingItemStatus = "PENDING" | "IN_CART" | "LATER";

export interface ShoppingItem {
  id: string;
  name: string;
  quantity: string | null;
  /** O anúncio na loja. */
  link: string | null;
  /** Versão da foto guardada; muda quando ela é trocada. */
  photo: string | null;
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
  link?: string | null;
  /** Imagem em data URL. */
  photo?: string | null;
}

/** O que o botão Salvar no Atlas leu na página da loja, do jeito que estava escrito. */
export interface SeenListing {
  link: string;
  title: string | null;
  price: string | null;
  photos: string[];
}

/** O que a API conseguiu ler do anúncio. Loja que bloqueia a leitura vem sem foto e sem preço. */
export interface LinkPreview {
  link: string;
  title: string | null;
  name: string | null;
  price: number | null;
  photo: string | null;
}

export type UpdateShoppingItemRequest = Partial<Pick<ShoppingItem, "name" | "quantity" | "link" | "expectedPrice" | "actualPrice" | "status">> & { photo?: string | null };

export interface CheckoutRequest {
  total: number;
  accountId?: string;
  cardId?: string;
  installmentsCount?: number;
  transactionDate: string;
}
