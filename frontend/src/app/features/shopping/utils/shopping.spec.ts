import { ShoppingItem, ShoppingList } from "../../../core/models/shopping.model";
import { beltOf, copiesOf, itemsIn, photoOf, roomIn, sumOf } from "./shopping";

const item = (id: string, status: ShoppingItem["status"], expectedPrice: number | null, extra: Partial<ShoppingItem> = {}): ShoppingItem => ({ id, name: id, quantity: null, expectedPrice, actualPrice: null, status, pickedAt: null, ...extra });

/** A lista do desenho. */
const list = (remaining: number | null = 102.75): ShoppingList => ({
  id: "l",
  name: "Mercado do mês",
  category: { id: "c", name: "Mercado", color: null, icon: null },
  budget: remaining === null ? null : { limit: 1200, spent: 1200 - remaining, remaining },
  items: [
    item("guardanapo", "PENDING", 24.8),
    item("sabao", "PENDING", 18.9),
    item("frango", "PENDING", null),
    item("cafe", "IN_CART", 21.5, { actualPrice: 22.9, pickedAt: "2" }),
    item("arroz", "IN_CART", 28.9, { pickedAt: "1" }),
    item("chocolate", "LATER", 14.9),
  ],
});

describe("lista de compras", () => {
  it("soma o preço da prateleira e deixa de fora o que é para depois", () => {
    expect(sumOf(itemsIn(list(), "IN_CART"))).toBe(51.8);
    expect(roomIn(list())).toBe(7.25);
    expect(roomIn(list(50))).toBe(-45.5);
    expect(roomIn(list(null))).toBeNull();
  });

  it("dá a cada produto o espaço do seu preço, na ordem do carrinho", () => {
    const belt = beltOf(list());
    const left = Object.fromEntries(belt.slots.map((slot) => [slot.item.id, Math.round(slot.left)]));
    expect(left).toEqual({ arroz: 0, cafe: 28, guardanapo: 50, sabao: 75 });
    expect(belt.reader).toBeCloseTo(50.4, 1);
    expect(belt.limit).toBe(100);
    expect(belt.free!.left + belt.free!.width).toBeCloseTo(100);
  });

  it("quando passa do limite, a barra entra no meio dos produtos", () => {
    const belt = beltOf(list(50));
    expect(belt.free).toBeNull();
    expect(belt.limit).toBeCloseTo(52.4, 1);
    expect(beltOf(list(-10)).limit).toBe(0);
    expect(beltOf(list(null)).limit).toBeNull();
    expect(beltOf({ ...list(null), items: [] }).reader).toBe(0);
  });

  it("entende a quantidade escrita à mão", () => {
    expect(["4 pacotes", "2", "12 un", "5 kg", "500g", "1,5 kg", "1 pacote de 5 kg", "um", null].map(copiesOf)).toEqual([4, 2, 4, 1, 1, 1, 1, 1, 1]);
  });

  it("só usa foto quando o item é o da foto", () => {
    expect(photoOf("Café torrado")?.src).toContain("cafe");
    expect(photoOf("Sabão em pó")?.src).toContain("sabao");
    expect(photoOf("Sabão em barra")).toBeNull();
    expect(photoOf("Cafeteira")).toBeNull();
  });
});
