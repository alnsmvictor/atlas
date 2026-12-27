import { ShoppingItem, ShoppingList } from "../../../core/models/shopping.model";
import { beltOf, copiesOf, hostOf, itemsIn, linkIn, roomIn, sumOf, ticksUntil, toLeaveForLater, whatStays } from "./shopping";

const item = (id: string, status: ShoppingItem["status"], expectedPrice: number | null, extra: Partial<ShoppingItem> = {}): ShoppingItem => ({ id, name: id, quantity: null, link: null, photo: null, expectedPrice, actualPrice: null, status, pickedAt: null, ...extra });

/** A lista do desenho. */
const list = (remaining: number | null = 102.75, chocolate: ShoppingItem["status"] = "LATER"): ShoppingList => ({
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
    item("chocolate", chocolate, 14.9),
  ],
});

describe("lista de compras", () => {
  it("soma o preço da prateleira e deixa de fora o que é para depois", () => {
    expect(sumOf(itemsIn(list(), "IN_CART"))).toBe(51.8);
    expect(roomIn(list())).toBe(7.25);
    expect(roomIn(list(50))).toBe(-45.5);
    expect(roomIn(list(null))).toBeNull();
  });

  it("dá a cada caixa o espaço do seu preço, na ordem do carrinho", () => {
    const belt = beltOf(list());
    const left = Object.fromEntries(belt.slots.map((slot) => [slot.item.id, Math.round(slot.left)]));
    expect(left).toEqual({ arroz: 0, cafe: 28, guardanapo: 50, sabao: 75 });
    expect(belt.reader).toBeCloseTo(50.4, 1);
    expect(belt.limit).toBe(100);
    expect(belt.isCut).toBe(false);
    expect(belt.free!.left + belt.free!.width).toBeCloseTo(100);
  });

  it("acima do limite, sugere o mais barato que resolve e ele tomba no fim da esteira", () => {
    const over = list(102.75, "PENDING");
    expect(roomIn(over)).toBe(-7.65);
    expect(toLeaveForLater(over)!.id).toBe("chocolate");
    const belt = beltOf(over);
    expect(belt.isCut).toBe(true);
    expect(belt.slots.filter((slot) => slot.isFalling).map((slot) => slot.item.id)).toEqual(["chocolate"]);
    expect(belt.limit).toBeCloseTo(93.07, 1);

    expect(toLeaveForLater(list(85))!.id).toBe("sabao");
    expect(toLeaveForLater(list(60))!.id).toBe("guardanapo");
    expect(toLeaveForLater(list())).toBeNull();
  });

  it("sem limite ou com o carrinho já acima dele, a esteira continua inteira", () => {
    expect(beltOf(list(50, "PENDING")).isCut).toBe(false);
    expect(beltOf(list(-10)).limit).toBe(0);
    expect(beltOf(list(null)).limit).toBeNull();
    expect(beltOf({ ...list(null), items: [] }).reader).toBe(0);
  });

  it("depois de pagar, a sacola guarda o lugar da compra", () => {
    const paid = list(50.95);
    paid.items = paid.items.filter((entry) => entry.status !== "IN_CART");
    const belt = beltOf(paid, 51.8);
    expect(belt.bag).toBeCloseTo(50.4, 1);
    expect(belt.slots.find((slot) => slot.item.id === "guardanapo")!.left).toBeCloseTo(50.4, 1);
    expect(belt.limit).toBeCloseTo(100);
    expect(roomIn(paid)).toBe(7.25);
  });

  it("entende a quantidade escrita à mão", () => {
    expect(["4 pacotes", "2", "12 un", "5 kg", "500g", "1,5 kg", "1 pacote de 5 kg", "um", null].map(copiesOf)).toEqual([4, 2, 4, 1, 1, 1, 1, 1, 1]);
  });

  it("separa link de nome", () => {
    expect(linkIn("Olha que legal! https://shopee.com.br/produto-i.1.2 🛒")).toBe("https://shopee.com.br/produto-i.1.2");
    expect(linkIn("www.amazon.com.br/dp/123")).toBe("https://www.amazon.com.br/dp/123");
    expect(["Leite", "Coca-Cola 2L", "arroz 5kg/feijão", "pilha AA/AAA", "Sr. Clean"].map(linkIn)).toEqual([null, null, null, null, null]);
    expect(hostOf("https://www.lojavidrolar.com.br/kit")).toBe("lojavidrolar.com.br");
  });

  it("marca a esteira vazia em valores redondos", () => {
    expect(ticksUntil(102.75)).toEqual([0, 25, 50, 75]);
    expect(ticksUntil(400)).toEqual([0, 100, 200, 300]);
    expect(ticksUntil(0)).toEqual([]);
  });

  it("diz o que continua na lista", () => {
    const named = (...names: string[]) => names.map((name) => item(name, "PENDING", 1));
    expect(whatStays(named("Guardanapo", "Sabão em pó", "Frango"))).toBe("Guardanapo, sabão em pó e frango continuam na lista.");
    expect(whatStays(named("Leite"))).toBe("Leite continua na lista.");
    expect(whatStays(named("A", "B", "C", "D", "E"))).toContain("mais 2 itens");
    expect(whatStays([])).toBe("");
  });
});
