import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, HostListener, OnInit, computed, inject, signal, viewChild } from "@angular/core";
import { NgTemplateOutlet } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { Observable, finalize } from "rxjs";
import { ShoppingItem, ShoppingItemStatus, ShoppingList, UpdateShoppingItemRequest } from "../../../../core/models/shopping.model";
import { forgetListing, savedListing } from "../../../../core/services/saved-listing";
import { ShoppingService } from "../../../../core/services/shopping.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { FitHeightDirective } from "../../../../shared/motion/fit-height.directive";
import { getCategoryVisual, inkOf, solidColor } from "../../../../shared/utils/category-visual";
import { apiErrorMessage, dayMonth, money } from "../../../../shared/utils/finance";
import { ShoppingBagComponent } from "../../components/shopping-bag/shopping-bag.component";
import { ShoppingBoxComponent } from "../../components/shopping-box/shopping-box.component";
import { ShoppingThumbComponent } from "../../components/shopping-box/shopping-thumb.component";
import { Purchase, ShoppingCheckoutComponent } from "../../components/shopping-checkout/shopping-checkout.component";
import { ItemFormMode, ShoppingItemFormComponent } from "../../components/shopping-item-form/shopping-item-form.component";
import { LinkStart, ShoppingLinkFormComponent } from "../../components/shopping-link-form/shopping-link-form.component";
import { ShoppingSaveButtonComponent } from "../../components/shopping-save-button/shopping-save-button.component";
import { ShoppingListFormComponent } from "../../components/shopping-list-form/shopping-list-form.component";
import { Slot, beltOf, copiesOf, hostOf, itemCount, itemsIn, lastListId, linkIn, onList, plainMoney, priceOf, rememberList, roomIn, sumOf, ticksUntil, toLeaveForLater } from "../../utils/shopping";

/** Altura do menu de um item: perto do rodapé ele abre para cima. */
const MENU_ROOM = 400;

@Component({
  selector: "app-shopping-page",
  standalone: true,
  imports: [
    FormsModule, NgTemplateOutlet, RouterLink, IconComponent, MoneyInputDirective, CountUpDirective, FitHeightDirective,
    ShoppingBagComponent, ShoppingBoxComponent, ShoppingThumbComponent, ShoppingCheckoutComponent, ShoppingItemFormComponent, ShoppingLinkFormComponent, ShoppingListFormComponent, ShoppingSaveButtonComponent,
  ],
  templateUrl: "./shopping.page.html",
  styleUrl: "./shopping.page.scss",
})
export class ShoppingPage implements OnInit {
  private readonly shopping = inject(ShoppingService);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>("nameInput");

  readonly lists = signal<ShoppingList[]>([]);
  readonly selectedId = signal(lastListId());
  readonly hasLoaded = signal(false);
  readonly loadError = signal("");
  readonly errorMessage = signal("");

  readonly newName = signal("");
  readonly newQuantity = signal("");
  readonly newPrice = signal(0);
  readonly isAdding = signal(false);

  readonly isListMenuOpen = signal(false);
  readonly openMenu = signal<{ id: string; isUp: boolean } | null>(null);
  readonly listForm = signal<{ list: ShoppingList | null } | null>(null);
  readonly itemForm = signal<{ item: ShoppingItem | null; mode: ItemFormMode } | null>(null);
  readonly linkForm = signal<{ item: ShoppingItem | null; start: LinkStart } | null>(null);
  readonly isCheckingOut = signal(false);
  readonly isSaveButtonOpen = signal(false);
  /** Fica na tela até o próximo item ir para o carrinho. */
  readonly purchase = signal<Purchase | null>(null);

  readonly asMoney = money;
  readonly today = new Intl.DateTimeFormat("pt-BR").format(new Date());

  readonly list = computed(() => this.lists().find((list) => list.id === this.selectedId()) ?? this.lists()[0] ?? null);
  readonly others = computed(() =>
    this.lists()
      .filter((list) => list !== this.list())
      .map((list) => {
        const visual = getCategoryVisual(list.category);
        return { list, icon: visual.icon, color: inkOf(solidColor(visual)), background: visual.background, detail: `${itemCount(list.items.length)}, ${list.category.name}`, total: sumOf(onList(list)) };
      }),
  );

  readonly view = computed(() => {
    const list = this.list();
    if (!list) return null;

    const purchase = this.purchase()?.listId === list.id ? this.purchase() : null;
    const cart = sumOf(itemsIn(list, "IN_CART"));
    const pending = sumOf(itemsIn(list, "PENDING"));
    const later = sumOf(itemsIn(list, "LATER"));
    const total = Math.round((cart + pending) * 100) / 100;
    const room = roomIn(list);
    const belt = beltOf(list, purchase?.total);
    const withoutPrice = list.items.filter((item) => !priceOf(item)).length;
    const category = list.category.name;
    const hasLinks = list.items.some((item) => item.link);
    const extra = toLeaveForLater(list);
    const missing = hasLinks ? "Falta comprar" : "Falta pegar";

    return {
      cart,
      pending,
      later,
      total,
      purchase: purchase && { ...purchase, day: new Intl.DateTimeFormat("pt-BR").format(purchase.date), short: `${dayMonth(purchase.date)}, ${purchase.source}` },
      remaining: list.budget?.remaining ?? 0,
      hasLimit: room !== null,
      hasLinks,
      missing,
      category,
      isEmpty: !list.items.length && !purchase,
      main: room === null ? { label: "Na lista", suffix: "", value: total } : room < 0 ? { label: "Passa do limite", suffix: ` de ${category}`, value: -room } : { label: `Ainda cabe em ${category}`, suffix: "", value: room },
      room: Math.max(0, room ?? 0),
      over: room !== null && room < 0 ? -room : 0,
      extra,
      extraName: extra?.name.replace(/^[A-ZÀ-Ú](?=[^A-ZÀ-Ú]*$)/, (letter) => letter.toLowerCase()),
      ticks: ticksUntil(list.budget?.remaining ?? 0).map((value) => ({ value, label: `R$ ${value.toLocaleString("pt-BR")}`, left: (value / list.budget!.remaining) * 100 })),
      limitLabel: plainMoney(list.budget?.remaining ?? 0),
      count: itemCount(list.items.length) + (withoutPrice ? `, ${withoutPrice} sem preço` : ""),
      belt: { ...belt, slots: belt.slots.map((slot) => this.toObject(slot)), later: belt.later.map((slot) => this.toObject(slot)) },
      coupon: itemsIn(list, "IN_CART").map((item) => ({ id: item.id, name: item.name, price: money(priceOf(item) ?? 0) })),
      groups: ([["PENDING", missing], ["IN_CART", "No carrinho"], ["LATER", "Para depois"]] as [ShoppingItemStatus, string][])
        .map(([status, title]) => {
          const items = itemsIn(list, status);
          return { status, title, total: sumOf(items), rows: items.map((item) => this.toRow(item, room, item === extra)) };
        })
        .filter((group) => group.rows.length),
    };
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loadError.set("");
    this.shopping
      .getAll()
      .pipe(finalize(() => this.hasLoaded.set(true)))
      .subscribe({
        next: (lists) => {
          this.lists.set(lists);
          this.openSaved();
        },
        error: () => this.loadError.set("Não foi possível carregar suas listas."),
      });
  }

  @HostListener("document:click")
  @HostListener("document:keydown.escape")
  closeMenus(): void {
    this.isListMenuOpen.set(false);
    this.openMenu.set(null);
  }

  toggleListMenu(event: Event): void {
    event.stopPropagation();
    this.openMenu.set(null);
    this.isListMenuOpen.update((isOpen) => !isOpen);
  }

  toggleItemMenu(event: Event, id: string): void {
    event.stopPropagation();
    this.isListMenuOpen.set(false);
    const { bottom } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.openMenu.update((open) => (open?.id === id ? null : { id, isUp: window.innerHeight - bottom < MENU_ROOM }));
  }

  select(list: ShoppingList): void {
    this.selectedId.set(list.id);
    rememberList(list.id);
    this.errorMessage.set("");
    this.purchase.set(null);
  }

  hostOf(item: ShoppingItem): string {
    return hostOf(item.link ?? "");
  }

  openLink(link: string, item: ShoppingItem | null = null): void {
    this.itemForm.set(null);
    this.linkForm.set({ item, start: item ? { link } : { link, quantity: this.newQuantity().trim(), price: this.newPrice() } });
  }

  /** O anúncio que veio do botão Salvar no Atlas. Sem nenhuma lista, ele espera a primeira ser criada. */
  private openSaved(): void {
    const seen = savedListing();
    if (!seen || !this.list()) return;
    forgetListing();
    this.linkForm.set({ item: null, start: { link: seen.link, seen } });
  }

  askSaveButton(): void {
    this.linkForm.set(null);
    this.isSaveButtonOpen.set(true);
  }

  onPaste(event: ClipboardEvent): void {
    const link = linkIn(event.clipboardData?.getData("text") ?? "");
    if (!link) return;
    event.preventDefault();
    this.openLink(link);
  }

  add(): void {
    const list = this.list();
    const name = this.newName().trim();
    if (!list || this.isAdding()) return;
    // O + com o campo vazio abre a janela: no celular ele é o único botão de adicionar.
    if (!name) return this.itemForm.set({ item: null, mode: "add" });

    const link = linkIn(name);
    if (link) return this.openLink(link);

    this.isAdding.set(true);
    this.errorMessage.set("");
    this.shopping
      .addItem(list.id, { name: name.slice(0, 80), quantity: this.newQuantity().trim() || null, expectedPrice: this.newPrice() || null })
      .pipe(finalize(() => this.isAdding.set(false)))
      .subscribe({
        next: (updated) => {
          this.replace(updated);
          this.clearNew();
          // Na lista vazia o campo muda de lugar depois do primeiro item.
          setTimeout(() => this.nameInput()?.nativeElement.focus({ preventScroll: true }));
        },
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível adicionar o item. Tente de novo.")),
      });
  }

  toggle(item: ShoppingItem): void {
    if (item.status === "IN_CART") this.move(item, "PENDING");
    else if (priceOf(item)) this.move(item, "IN_CART");
    else this.itemForm.set({ item, mode: "pick" });
  }

  move(item: ShoppingItem, status: ShoppingItemStatus): void {
    if (status === "IN_CART") this.purchase.set(null);
    this.change((list) => this.shopping.updateItem(list.id, item.id, { status }), item.id, { status });
  }

  remove(item: ShoppingItem): void {
    this.change((list) => this.shopping.deleteItem(list.id, item.id), item.id, null);
  }

  onItemSaved(list: ShoppingList): void {
    if (this.itemForm()?.mode === "pick") this.purchase.set(null);
    this.itemForm.set(null);
    this.replace(list);
  }

  onLinkSaved(list: ShoppingList): void {
    if (!this.linkForm()?.item) this.clearNew();
    this.linkForm.set(null);
    this.replace(list);
  }

  onListSaved(list: ShoppingList): void {
    this.listForm.set(null);
    this.replace(list);
    this.select(list);
    this.openSaved();
  }

  onListDeleted(id: string): void {
    this.listForm.set(null);
    this.purchase.set(null);
    this.lists.update((lists) => lists.filter((list) => list.id !== id));
  }

  onFinished({ list, purchase }: { list: ShoppingList; purchase: Purchase }): void {
    this.isCheckingOut.set(false);
    this.errorMessage.set("");
    this.replace(list);
    this.purchase.set(purchase);
    // Outras listas da mesma categoria também perderam espaço no mês.
    this.shopping.getAll().subscribe({ next: (lists) => this.lists.set(lists), error: () => undefined });
  }

  private clearNew(): void {
    this.newName.set("");
    this.newQuantity.set("");
    this.newPrice.set(0);
  }

  private waiting = 0;

  /** No mercado o sinal é ruim: a tela responde no toque e a API confirma depois. */
  private change(request: (list: ShoppingList) => Observable<ShoppingList>, itemId: string, data: Pick<UpdateShoppingItemRequest, "status"> | null): void {
    const list = this.list()!;
    const items = data
      ? list.items.map((item) => (item.id === itemId ? { ...item, ...data, actualPrice: data.status === "IN_CART" ? item.actualPrice : null, pickedAt: data.status === "IN_CART" ? new Date().toISOString() : null } : item))
      : list.items.filter((item) => item.id !== itemId);

    this.errorMessage.set("");
    this.replace({ ...list, items });
    this.waiting++;
    request(list)
      .pipe(finalize(() => this.waiting--))
      .subscribe({
        // Com outro toque ainda no caminho, esta resposta já está velha.
        next: (updated) => { if (this.waiting === 1) this.replace(updated); },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar a mudança. Confira a lista e tente de novo."));
          this.shopping.getAll().subscribe({ next: (lists) => this.lists.set(lists), error: () => this.replace(list) });
        },
      });
  }

  private replace(updated: ShoppingList): void {
    this.lists.update((lists) => (lists.some((list) => list.id === updated.id) ? lists.map((list) => (list.id === updated.id ? updated : list)) : [...lists, updated]));
  }

  private toObject(slot: Slot) {
    return { ...slot, copies: Array.from({ length: copiesOf(slot.item.quantity) }, (_, index) => index), inCart: slot.item.status === "IN_CART", label: money(slot.price) };
  }

  private toRow(item: ShoppingItem, room: number | null, isExtra: boolean) {
    const price = priceOf(item);
    const isPriceless = !price;
    const quantity = item.quantity ?? "";
    let detail = quantity || (isPriceless ? "Fora da conta" : "");
    let shortDetail = detail;

    if (item.status === "LATER" && price && room !== null) {
      const over = price - Math.max(0, room);
      detail = over > 0.004 ? `Passaria ${money(over)} do limite` : "Cabe no limite do mês";
      shortDetail = over > 0.004 ? `Passa ${money(over)}` : "Cabe no limite";
    } else if (isPriceless && quantity) {
      detail = `${quantity}, fora da conta`;
    } else if (item.status === "PENDING" && price && room !== null && room < 0 && price + room > -0.004) {
      detail = `${quantity && `${quantity}. `}Sem ele, sobram ${money(price + room)}`;
    }

    return {
      item,
      isExtra,
      price: price ? money(price) : null,
      expected: item.status === "IN_CART" && item.expectedPrice && price !== item.expectedPrice ? `Previsto ${plainMoney(item.expectedPrice)}` : "",
      detail,
      shortDetail,
    };
  }
}
