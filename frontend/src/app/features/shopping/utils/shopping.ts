import { ShoppingItem, ShoppingItemStatus, ShoppingList } from "../../../core/models/shopping.model";

const cents = (value: number): number => Math.round(value * 100);
const normalize = (value: string): string => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Fotos do desenho, para os itens que têm uma. A altura é a do objeto em cima da esteira. */
const PHOTOS: [RegExp, { src: string; height: number }][] = [
  [/\barroz\b/, { src: "/images/compra-arroz.webp", height: 166 }],
  [/\bcafe\b/, { src: "/images/compra-cafe.webp", height: 149 }],
  [/\bguardanapos?\b/, { src: "/images/compra-guardanapo.webp", height: 64 }],
  [/\b(sabao|detergente) em po\b/, { src: "/images/compra-sabao-em-po.webp", height: 145 }],
  [/\bchocolates?\b/, { src: "/images/compra-chocolate.webp", height: 104 }],
];

export const photoOf = (name: string): { src: string; height: number } | null => PHOTOS.find(([pattern]) => pattern.test(normalize(name)))?.[1] ?? null;

/** "4 pacotes" são quatro objetos na esteira; "5 kg" é um só. */
export function copiesOf(quantity: string | null): number {
  const [, amount, unit] = /^\s*(\d+)(?![\d.,])\s*([a-z]*)/.exec(normalize(quantity ?? "")) ?? [];
  if (!amount || /^(k|kg|quilos?|g|gr|gramas?|mg|l|lt|litros?|ml|m|cm)$/.test(unit)) return 1;
  return Math.min(4, Math.max(1, Number(amount)));
}

export const priceOf = (item: ShoppingItem): number | null => (item.status === "IN_CART" ? (item.actualPrice ?? item.expectedPrice) : item.expectedPrice);

export const sumOf = (items: ShoppingItem[]): number => items.reduce((total, item) => total + cents(priceOf(item) ?? 0), 0) / 100;

/** O carrinho na ordem em que a pessoa pegou; o resto na ordem em que anotou. */
export function itemsIn(list: ShoppingList, status: ShoppingItemStatus): ShoppingItem[] {
  const items = list.items.filter((item) => item.status === status);
  return status === "IN_CART" ? items.sort((first, second) => (first.pickedAt ?? "").localeCompare(second.pickedAt ?? "")) : items;
}

export interface Slot {
  item: ShoppingItem;
  price: number;
  left: number;
  width: number;
}

export interface Belt {
  slots: Slot[];
  later: Slot[];
  /** Quanto da esteira fica com o que é para depois. */
  laterShare: number;
  reader: number;
  free: { left: number; width: number } | null;
  /** Onde fica o limite do mês; vazio quando a categoria não tem limite. */
  limit: number | null;
}

/** Cada produto ocupa o espaço do seu preço. A esteira inteira é o que resta no mês, ou a lista, se ela passar disso. */
export function beltOf(list: ShoppingList): Belt {
  const cart = itemsIn(list, "IN_CART");
  const onList = [...cart, ...itemsIn(list, "PENDING")].filter((item) => priceOf(item));
  const total = sumOf(onList);
  const remaining = list.budget && Math.max(0, list.budget.remaining);
  const size = Math.max(total, remaining ?? 0) || 1;

  const place = (items: ShoppingItem[], base: number): Slot[] => {
    let left = 0;
    return items.map((item) => {
      const price = priceOf(item) ?? 0;
      const slot = { item, price, left, width: (price / base) * 100 };
      left += slot.width;
      return slot;
    });
  };

  const later = itemsIn(list, "LATER").filter((item) => priceOf(item));
  const laterTotal = sumOf(later);
  const laterShare = later.length ? Math.min(0.3, Math.max(0.125, laterTotal / (size + laterTotal))) : 0;
  // Na mesma escala da lista, a menos que não caiba.
  const laterBase = Math.max(laterTotal, (size * laterShare) / (1 - laterShare));

  return {
    // A ordem no documento não muda: assim cada produto desliza até o lugar novo.
    slots: place(onList, size).sort((first, second) => first.item.id.localeCompare(second.item.id)),
    later: place(later, laterBase),
    laterShare,
    reader: (sumOf(cart) / size) * 100,
    free: remaining !== null && remaining > total ? { left: (total / size) * 100, width: ((remaining - total) / size) * 100 } : null,
    limit: remaining === null ? null : (remaining / size) * 100,
  };
}

/** Quanto ainda cabe no mês depois da lista; negativo quando ela passa do limite. */
export function roomIn(list: ShoppingList): number | null {
  return list.budget && (cents(list.budget.remaining) - cents(sumOf(list.items.filter((item) => item.status !== "LATER")))) / 100;
}

export const itemCount = (count: number): string => `${count} ${count === 1 ? "item" : "itens"}`;
