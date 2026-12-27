import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { Router, provideRouter } from "@angular/router";
import { ShoppingItem, ShoppingList } from "../../../../core/models/shopping.model";
import { environment } from "../../../../../environments/environment";
import { routes } from "../../../../app.routes";
import { ShoppingListsPage } from "../shopping-lists/shopping-lists.page";
import { ShoppingPage } from "./shopping.page";

const URL_BASE = `${environment.apiUrl}/shopping-lists`;
const AD = "https://loja.com.br/luminaria";

const item = (id: string, name: string, price: number | null, extra: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id, name, quantity: null, link: null, photo: null, expectedPrice: price, actualPrice: null, status: "PENDING", pickedAt: null, ...extra,
});
const listOf = (id: string, items: ShoppingItem[], remaining: number | null = 100): ShoppingList => ({
  id, name: `Lista ${id}`, category: { id: "c", name: "Mercado", color: null, icon: null }, budget: remaining === null ? null : { limit: 500, spent: 500 - remaining, remaining }, items,
});

describe("lista de compras", () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<unknown>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;
  const text = () => root().textContent!.replace(/\s+/g, " ");
  const button = (label: string) => [...root().querySelectorAll("button")].find((option) => (option.getAttribute("aria-label") ?? option.textContent!.trim()) === label)!;
  const field = (selector: string) => root().querySelector<HTMLInputElement>(selector)!;
  const type = async (selector: string, value: string) => {
    field(selector).value = value;
    field(selector).dispatchEvent(new Event("input"));
    await fixture.whenStable();
  };
  const click = async (label: string) => {
    expect(button(label), label).toBeTruthy();
    button(label).click();
    await fixture.whenStable();
  };
  const open = async (lists: ShoppingList[], page: typeof ShoppingPage | typeof ShoppingListsPage = ShoppingPage) => {
    fixture = TestBed.createComponent<unknown>(page);
    fixture.detectChanges();
    http.expectOne(URL_BASE).flush(lists);
    await fixture.whenStable();
  };

  it("abre a última lista usada e troca pelo seletor", async () => {
    localStorage.setItem("atlas_lista_de_compras", "b");
    await open([listOf("a", []), listOf("b", [item("1", "Arroz", 10)])]);
    expect(root().querySelector(".picker")!.textContent).toContain("Lista b");

    await click("Lista b");
    expect(root().querySelector<HTMLAnchorElement>(".menu a")!.getAttribute("href")).toBe("/app/shopping/lists");
    await click("Lista a");
    expect(localStorage.getItem("atlas_lista_de_compras")).toBe("a");
  });

  it("só fala em comprar, e mostra a loja, quando há item com link", async () => {
    await open([listOf("a", [item("1", "Arroz", 10)])]);
    expect(text()).toContain("Falta pegar");
    expect(text()).not.toContain("Pôr link");

    await open([listOf("a", [item("1", "Arroz", 10), item("2", "Luminária", 20, { link: AD })])]);
    expect(text()).toContain("Falta comprar");
    expect(text()).toContain("Pôr link");
    expect(root().querySelector(".data a")!.getAttribute("href")).toBe(AD);
    expect(text()).toContain("loja.com.br");
  });

  it("acima do limite, sugere o item mais barato que já resolve", async () => {
    await open([listOf("a", [item("1", "Arroz", 60), item("2", "Chocolate", 24, { quantity: "4 pacotes" }), item("3", "Café", 26)])]);
    expect(text()).toContain("Passa do limite de Mercado");
    expect(text()).toContain("4 pacotes. Sem ele, sobram R$ 14,00");
    expect(root().querySelectorAll(".is-falling")).toHaveLength(1);

    await click("Deixar chocolate para depois");
    const request = http.expectOne(`${URL_BASE}/a/items/2`);
    expect(request.request.body).toEqual({ status: "LATER" });
    request.flush(listOf("a", [item("1", "Arroz", 60), item("2", "Chocolate", 24, { status: "LATER" }), item("3", "Café", 26)]));
    await fixture.whenStable();
    expect(text()).toContain("Ainda cabe em Mercado");
    expect(root().querySelector(".is-falling")).toBeNull();
  });

  it("com link, lê o anúncio, deixa conferir e só então adiciona", async () => {
    await open([listOf("a", [])]);
    await type(".quick [name=name]", AD);
    root().querySelector<HTMLButtonElement>(".quick button")!.click();
    await fixture.whenStable();
    http.expectOne(`${URL_BASE}/link-preview`).flush({ link: AD, title: "Kit Luminária", name: "Luminária", price: 89.9, photo: "data:image/webp;base64,AAAA" });
    await fixture.whenStable();
    expect(text()).toContain("Anúncio lido");
    expect(field("app-shopping-link-form [name=name]").value).toBe("Luminária");

    await type("app-shopping-link-form [name=name]", "Luz do quarto");
    await click("Adicionar");
    const request = http.expectOne(`${URL_BASE}/a/items`);
    expect(request.request.body).toEqual({ link: AD, name: "Luz do quarto", quantity: null, expectedPrice: 89.9, photo: "data:image/webp;base64,AAAA" });
    request.flush(listOf("a", [item("1", "Luz do quarto", 89.9, { link: AD })]));
    await fixture.whenStable();
    expect(text()).toContain("Luz do quarto");
    expect(field(".quick [name=name]").value).toBe("");
  });

  it("o anúncio salvo pelo botão passa pelo login e abre pronto para conferir", async () => {
    const seen = { link: AD, title: "Garrafa 100%", price: "1.129,90", photos: ["https://img.com/g.jpg"] };
    localStorage.removeItem("atlas_token");
    await TestBed.inject(Router).navigateByUrl(`/salvar#${encodeURIComponent(JSON.stringify(seen))}`);
    expect(TestBed.inject(Router).url).toBe("/login");

    await open([]);
    expect(root().querySelector("app-shopping-link-form")).toBeNull();
    await open([listOf("a", [])]);
    const request = http.expectOne(`${URL_BASE}/link-preview`);
    expect(request.request.body).toEqual({ link: AD, page: { title: seen.title, price: seen.price, photos: seen.photos } });
    request.flush({ link: AD, title: "Garrafa", name: "Garrafa", price: 1129.9, photo: "data:image/webp;base64,AAAA" });
    await fixture.whenStable();
    expect(field("app-shopping-link-form [name=name]").value).toBe("Garrafa");

    // Só uma vez: recarregar a página não abre de novo.
    await open([listOf("a", [])]);
    http.expectNone(`${URL_BASE}/link-preview`);
  });

  it("ensina a pôr o botão nos favoritos", async () => {
    await open([listOf("a", [])]);
    await click("Lista a");
    await click("Salvar de qualquer loja");
    expect(root().querySelector("app-shopping-save-button a")!.getAttribute("href")).toMatch(/^javascript:/);
  });

  it("dá para abrir a janela sem colar nada, com a lista vazia ou não", async () => {
    for (const items of [[], [item("1", "Arroz", 10)]]) {
      await open([listOf("a", items)]);
      const [add] = [...root().querySelectorAll<HTMLButtonElement>(".tools .add")];
      add.click();
      await fixture.whenStable();
      expect(root().querySelector("app-shopping-item-form")).toBeTruthy();
    }

    await open([listOf("a", [])]);
    root().querySelector<HTMLButtonElement>(".quick button")!.click();
    await fixture.whenStable();
    expect(root().querySelector("app-shopping-item-form")).toBeTruthy();
  });

  it("quando a loja bloqueia, dá para adicionar sem foto", async () => {
    await open([listOf("a", [])]);
    await type(".quick [name=name]", AD);
    root().querySelector<HTMLButtonElement>(".quick button")!.click();
    await fixture.whenStable();
    http.expectOne(`${URL_BASE}/link-preview`).flush({ link: AD, title: null, name: "Luminaria", price: null, photo: null });
    await fixture.whenStable();
    expect(text()).toContain("A loja não enviou a foto");
    expect(button("Usar o botão Salvar no Atlas")).toBeTruthy();
    expect(text()).toContain("Enviar foto");

    await click("Adicionar");
    const request = http.expectOne(`${URL_BASE}/a/items`);
    expect(request.request.body).toEqual({ link: AD, name: "Luminaria", quantity: null, expectedPrice: null });
    request.flush(listOf("a", [item("1", "Luminaria", null, { link: AD })]));
  });

  it("passar pelo campo não lê de novo um anúncio já guardado", async () => {
    await open([listOf("a", [item("1", "Luminária", 20, { link: AD })])]);
    await type(".quick [name=quantity]", "3");
    await click("Trocar o link ou a foto de Luminária");
    expect(field("app-shopping-link-form [name=quantity]").value).toBe("");
    field("app-shopping-link-form [name=link]").dispatchEvent(new Event("blur"));
    http.expectNone(`${URL_BASE}/link-preview`);
  });

  it("depois de pagar, a compra fica na sacola até o próximo item ir para o carrinho", async () => {
    const rice = item("1", "Arroz", 30, { status: "IN_CART", pickedAt: "2026-12-01" });
    const coffee = item("2", "Café", 20);
    await open([listOf("a", [rice, coffee])]);
    await click("Finalizar compra");
    http.expectOne(`${environment.apiUrl}/accounts`).flush([{ id: "k", name: "Conta principal", type: "CHECKING", isActive: true, currentBalance: "500" }]);
    http.expectOne(`${environment.apiUrl}/cards`).flush([]);
    await fixture.whenStable();

    root().querySelector<HTMLFormElement>("app-shopping-checkout form")!.dispatchEvent(new Event("submit"));
    const request = http.expectOne(`${URL_BASE}/a/checkout`);
    expect(request.request.body).toMatchObject({ total: 30, accountId: "k" });
    request.flush({ transactionId: "t", list: listOf("a", [coffee], 70) });
    http.expectOne(URL_BASE).flush([listOf("a", [coffee], 70)]);
    await fixture.whenStable();
    expect(text()).toContain("Na sacola");
    expect(text()).toContain("Ver transação");
    expect(text()).toContain("Saiu de Conta principal.");

    root().querySelector<HTMLButtonElement>(".check")!.click();
    http.expectOne(`${URL_BASE}/a/items/2`).flush(listOf("a", [{ ...coffee, status: "IN_CART", pickedAt: "2026-12-02" }], 70));
    await fixture.whenStable();
    expect(text()).not.toContain("Na sacola");
  });

  it("a lista vazia mostra o campo no balcão e a régua até o limite", async () => {
    await open([listOf("a", [], 102.75)]);
    expect(text()).toContain("O que falta comprar?");
    expect(text()).toContain("Limite 102,75");
    expect([...root().querySelectorAll(".tick")].map((tick) => tick.textContent!.trim())).toEqual(["R$ 0", "R$ 25", "R$ 50", "R$ 75", "Limite 102,75"]);
    expect(root().querySelectorAll(".quick")).toHaveLength(1);
  });

  it("todas as listas somam o que está nelas e avisam a que passa do limite", async () => {
    await open([listOf("a", [item("1", "Arroz", 30, { status: "IN_CART" }), item("2", "Café", 20)]), listOf("b", [item("3", "Tênis", 150)]), listOf("c", [], null)], ShoppingListsPage);
    expect(text()).toContain("Nas 3 listas");
    expect(root().querySelectorAll("article")).toHaveLength(4);
    expect(text()).toContain("Passa do limite");
    expect(text()).toContain("Sem limite");
    expect(text()).toContain("Nenhum item com preço");
  });
});
