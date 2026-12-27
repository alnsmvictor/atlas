import { ShoppingItem, ShoppingItemStatus, ShoppingList } from "../../../core/models/shopping.model";
import { joinWords, money } from "../../../shared/utils/finance";

const cents = (value: number): number => Math.round(value * 100);
const normalize = (value: string): string => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const LAST_LIST = "atlas_lista_de_compras";

/** O menu abre sempre a última lista usada neste aparelho. */
export function lastListId(): string {
  try {
    return localStorage.getItem(LAST_LIST) ?? "";
  } catch {
    return "";
  }
}

export function rememberList(id: string): void {
  try {
    localStorage.setItem(LAST_LIST, id);
  } catch {
    // Sem armazenamento, o menu abre a primeira lista.
  }
}

/** "4 pacotes" são quatro caixas na esteira; "5 kg" é uma só. */
export function copiesOf(quantity: string | null): number {
  const [, amount, unit] = /^\s*(\d+)(?![\d.,])\s*([a-z]*)/.exec(normalize(quantity ?? "")) ?? [];
  if (!amount || /^(k|kg|quilos?|g|gr|gramas?|mg|l|lt|litros?|ml|m|cm)$/.test(unit)) return 1;
  return Math.min(4, Math.max(1, Number(amount)));
}

/** Acha o link no que foi colado, mesmo no meio do texto que o celular manda ao compartilhar. */
export function linkIn(text: string): string | null {
  const [link] = /https?:\/\/[^\s"'<>]+/i.exec(text) ?? [];
  if (link) return link;
  const [bare] = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\/\S*$/i.exec(text.trim()) ?? [];
  return bare ? `https://${bare}` : null;
}

export function hostOf(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export const priceOf = (item: ShoppingItem): number | null => (item.status === "IN_CART" ? (item.actualPrice ?? item.expectedPrice) : item.expectedPrice);

export const sumOf = (items: ShoppingItem[]): number => items.reduce((total, item) => total + cents(priceOf(item) ?? 0), 0) / 100;

/** O carrinho na ordem em que a pessoa pegou; o resto na ordem em que anotou. */
export function itemsIn(list: ShoppingList, status: ShoppingItemStatus): ShoppingItem[] {
  const items = list.items.filter((item) => item.status === status);
  return status === "IN_CART" ? items.sort((first, second) => (first.pickedAt ?? "").localeCompare(second.pickedAt ?? "")) : items;
}

export const onList = (list: ShoppingList): ShoppingItem[] => list.items.filter((item) => item.status !== "LATER");

/** Quanto ainda cabe no mês depois da lista; negativo quando ela passa do limite. */
export const roomIn = (list: ShoppingList): number | null => list.budget && (cents(list.budget.remaining) - cents(sumOf(onList(list)))) / 100;

/** O item mais barato que, sozinho, traz a lista de volta ao limite. Se nenhum resolve, o mais caro. */
export function toLeaveForLater(list: ShoppingList): ShoppingItem | null {
  const room = roomIn(list);
  if (room === null || room >= 0) return null;

  const items = itemsIn(list, "PENDING")
    .filter((item) => priceOf(item))
    .sort((first, second) => priceOf(first)! - priceOf(second)!);
  return items.find((item) => cents(priceOf(item)!) >= -cents(room)) ?? items.at(-1) ?? null;
}

export interface Slot {
  item: ShoppingItem;
  price: number;
  left: number;
  width: number;
  /** Passou do fim da esteira. */
  isFalling: boolean;
}

export interface Belt {
  slots: Slot[];
  later: Slot[];
  /** Quanto da esteira fica com o que é para depois. */
  laterShare: number;
  /** O espaço da compra que acabou de ser paga, já na sacola. */
  bag: number;
  reader: number;
  free: { left: number; width: number } | null;
  /** Onde fica o limite do mês; vazio quando a categoria não tem limite. */
  limit: number | null;
  /** A esteira acaba no limite, e o que não cabe tomba. */
  isCut: boolean;
}

/** Cada item ocupa o espaço do seu preço. A esteira inteira é o que resta no mês, ou a lista, se ela passar disso. */
export function beltOf(list: ShoppingList, paid = 0): Belt {
  const cart = itemsIn(list, "IN_CART").filter((item) => priceOf(item));
  const last = toLeaveForLater(list);
  const pending = itemsIn(list, "PENDING").filter((item) => priceOf(item) && item !== last);
  const items = [...cart, ...pending, ...(last ? [last] : [])];
  const total = paid + sumOf(items);
  const remaining = list.budget && Math.max(0, list.budget.remaining) + paid;
  const size = Math.max(total, remaining ?? 0) || 1;
  const limit = remaining === null ? null : (remaining / size) * 100;
  const reader = ((paid + sumOf(cart)) / size) * 100;

  const later = itemsIn(list, "LATER").filter((item) => priceOf(item));
  const laterTotal = sumOf(later);
  const laterShare = later.length ? Math.min(0.3, Math.max(0.125, laterTotal / (size + laterTotal))) : 0;
  // Na mesma escala da lista, a menos que não caiba.
  const laterBase = Math.max(laterTotal, (size * laterShare) / (1 - laterShare));
  const isCut = !!last && !later.length && limit !== null && limit > Math.max(reader, 20);

  const place = (placed: ShoppingItem[], base: number, start = 0): Slot[] => {
    let left = start;
    return placed.map((item) => {
      const price = priceOf(item) ?? 0;
      const width = (price / base) * 100;
      const slot = { item, price, left, width, isFalling: isCut && base === size && left + width > limit! + 0.01 };
      left += width;
      return slot;
    });
  };

  return {
    // A ordem no documento não muda: assim cada caixa desliza até o lugar novo.
    slots: place(items, size, (paid / size) * 100).sort((first, second) => first.item.id.localeCompare(second.item.id)),
    later: place(later, laterBase),
    laterShare,
    bag: (paid / size) * 100,
    reader,
    free: remaining !== null && remaining > total ? { left: (total / size) * 100, width: ((remaining - total) / size) * 100 } : null,
    limit,
    isCut,
  };
}

/** As marcas de preço da esteira vazia: de três a cinco, sem encostar no limite. */
export function ticksUntil(limit: number): number[] {
  if (limit <= 0) return [];
  const scale = 10 ** Math.floor(Math.log10(limit / 4));
  const step = [1, 2, 2.5, 5, 10].map((unit) => unit * scale).find((unit) => limit / unit <= 5)!;
  return Array.from({ length: 6 }, (_, index) => index * step).filter((value) => value < limit * 0.88);
}

/** "Guardanapo, sabão em pó e chocolate continuam na lista." */
export function whatStays(items: ShoppingItem[]): string {
  if (!items.length) return "";
  const names = items.map((item, index) => (index && /^[A-ZÀ-Ú][^A-ZÀ-Ú]*$/.test(item.name) ? item.name.toLowerCase() : item.name));
  const words = names.length > 4 ? [...names.slice(0, 3), `mais ${names.length - 3} itens`] : names;
  return `${joinWords(words)} ${items.length === 1 ? "continua" : "continuam"} na lista.`;
}

export const plainMoney = (value: number): string => money(value).replace("R$", "").trim();

export const itemCount = (count: number): string => `${count} ${count === 1 ? "item" : "itens"}`;
