import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, HostListener, OnInit, computed, inject, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { Observable, finalize } from "rxjs";
import { ShoppingItem, ShoppingItemStatus, ShoppingList, UpdateShoppingItemRequest } from "../../../../core/models/shopping.model";
import { ShoppingService } from "../../../../core/services/shopping.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { FitHeightDirective } from "../../../../shared/motion/fit-height.directive";
import { MotionService } from "../../../../shared/motion/motion";
import { getCategoryVisual, solidColor } from "../../../../shared/utils/category-visual";
import { apiErrorMessage, money } from "../../../../shared/utils/finance";
import { ShoppingCheckoutComponent } from "../../components/shopping-checkout/shopping-checkout.component";
import { ItemFormMode, ShoppingItemFormComponent } from "../../components/shopping-item-form/shopping-item-form.component";
import { ShoppingListFormComponent } from "../../components/shopping-list-form/shopping-list-form.component";
import { Slot, beltOf, copiesOf, itemCount, itemsIn, photoOf, priceOf, roomIn, sumOf } from "../../utils/shopping";

const LAST_LIST = "atlas_lista_de_compras";
const GROUPS: { status: ShoppingItemStatus; title: string }[] = [
  { status: "PENDING", title: "Falta pegar" },
  { status: "IN_CART", title: "No carrinho" },
  { status: "LATER", title: "Para depois" },
];
/** Altura do menu de um item: perto do rodapé ele abre para cima. */
const MENU_ROOM = 330;

@Component({
  selector: "app-shopping-page",
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, MoneyInputDirective, CountUpDirective, FitHeightDirective, ShoppingCheckoutComponent, ShoppingItemFormComponent, ShoppingListFormComponent],
  templateUrl: "./shopping.page.html",
  styleUrl: "./shopping.page.scss",
})
export class ShoppingPage implements OnInit {
  private readonly shopping = inject(ShoppingService);
  private readonly motion = inject(MotionService);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>("nameInput");

  readonly lists = signal<ShoppingList[]>([]);
  readonly selectedId = signal(this.motion.read(LAST_LIST) ?? "");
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
  readonly itemForm = signal<{ item: ShoppingItem; mode: ItemFormMode } | null>(null);
  readonly isCheckingOut = signal(false);
  readonly lastPurchase = signal("");

  readonly asMoney = money;
  readonly today = new Intl.DateTimeFormat("pt-BR").format(new Date());

  readonly list = computed(() => this.lists().find((list) => list.id === this.selectedId()) ?? this.lists()[0] ?? null);
  readonly others = computed(() =>
    this.lists()
      .filter((list) => list !== this.list())
      .map((list) => {
        const visual = getCategoryVisual(list.category);
        const items = list.items.filter((item) => item.status !== "LATER");
        return { list, icon: visual.icon, color: solidColor(visual), background: visual.background, detail: `${itemCount(items.length)}, ${list.category.name}`, total: sumOf(items) };
      }),
  );

  readonly view = computed(() => {
    const list = this.list();
    if (!list) return null;

    const cart = sumOf(itemsIn(list, "IN_CART"));
    const pending = sumOf(itemsIn(list, "PENDING"));
    const later = sumOf(itemsIn(list, "LATER"));
    const onList = Math.round((cart + pending) * 100) / 100;
    const room = roomIn(list);
    const belt = beltOf(list);
    const withoutPrice = list.items.filter((item) => !priceOf(item)).length;
    const category = list.category.name;

    return {
      cart,
      pending,
      later,
      onList,
      remaining: list.budget?.remaining ?? 0,
      hasLimit: room !== null,
      category,
      main: room === null ? { label: "Na lista", suffix: "", value: onList } : room < 0 ? { label: "Passa do limite", suffix: ` em ${category}`, value: -room } : { label: `Ainda cabe em ${category}`, suffix: "", value: room },
      room: Math.max(0, room ?? 0),
      count: itemCount(list.items.length) + (withoutPrice ? `, ${withoutPrice} sem preço` : ""),
      belt: { ...belt, slots: belt.slots.map((slot) => this.toObject(slot)), later: belt.later.map((slot) => this.toObject(slot)) },
      coupon: itemsIn(list, "IN_CART").map((item) => ({ id: item.id, name: item.name, price: money(priceOf(item) ?? 0) })),
      groups: GROUPS.map((group) => {
        const items = itemsIn(list, group.status);
        return { ...group, total: sumOf(items), rows: items.map((item) => this.toRow(item, room)) };
      }).filter((group) => group.rows.length),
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
        next: (lists) => this.lists.set(lists),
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
    this.motion.write(LAST_LIST, list.id);
    this.errorMessage.set("");
    this.lastPurchase.set("");
  }

  focusNew(): void {
    this.nameInput()?.nativeElement.focus();
  }

  add(): void {
    const list = this.list();
    const name = this.newName().trim();
    if (!list || this.isAdding()) return;
    if (!name) return this.focusNew();

    this.isAdding.set(true);
    this.errorMessage.set("");
    this.shopping
      .addItem(list.id, { name, quantity: this.newQuantity().trim() || null, expectedPrice: this.newPrice() || null })
      .pipe(finalize(() => this.isAdding.set(false)))
      .subscribe({
        next: (updated) => {
          this.replace(updated);
          this.newName.set("");
          this.newQuantity.set("");
          this.newPrice.set(0);
          this.focusNew();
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
    this.lastPurchase.set("");
    this.change((list) => this.shopping.updateItem(list.id, item.id, { status }), item.id, { status });
  }

  remove(item: ShoppingItem): void {
    this.change((list) => this.shopping.deleteItem(list.id, item.id), item.id, null);
  }

  onItemSaved(list: ShoppingList): void {
    this.itemForm.set(null);
    this.replace(list);
  }

  onListSaved(list: ShoppingList): void {
    this.listForm.set(null);
    this.replace(list);
    this.select(list);
  }

  onListDeleted(id: string): void {
    this.listForm.set(null);
    this.lists.update((lists) => lists.filter((list) => list.id !== id));
  }

  onFinished({ list, total }: { list: ShoppingList; total: number }): void {
    this.isCheckingOut.set(false);
    this.errorMessage.set("");
    this.replace(list);
    this.lastPurchase.set(`Compra de ${money(total)} lançada em ${list.category.name}.`);
    // Outras listas da mesma categoria também perderam espaço no mês.
    this.shopping.getAll().subscribe({ next: (lists) => this.lists.set(lists), error: () => undefined });
  }

  private waiting = 0;

  /** No mercado o sinal é ruim: a tela responde no toque e a API confirma depois. */
  private change(request: (list: ShoppingList) => Observable<ShoppingList>, itemId: string, data: UpdateShoppingItemRequest | null): void {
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
    const photo = photoOf(slot.item.name);
    return { ...slot, photo, copies: Array.from({ length: copiesOf(slot.item.quantity) }, (_, index) => index), inCart: slot.item.status === "IN_CART", label: money(slot.price) };
  }

  private toRow(item: ShoppingItem, room: number | null) {
    const price = priceOf(item);
    const over = item.status === "LATER" && price && room !== null ? price - Math.max(0, room) : null;
    const isPriceless = !price;

    return {
      item,
      photo: photoOf(item.name),
      price: price ? money(price) : null,
      expected: item.status === "IN_CART" && item.expectedPrice && price !== item.expectedPrice ? `Previsto ${money(item.expectedPrice).replace("R$", "").trim()}` : "",
      detail: over !== null ? (over > 0.004 ? `Passaria ${money(over)} do limite` : "Cabe no limite do mês") : (item.quantity ?? (isPriceless ? "Fora da conta" : "")),
      shortDetail: over !== null ? (over > 0.004 ? `Passa ${money(over)}` : "Cabe no limite") : (item.quantity ?? (isPriceless ? "Fora da conta" : "")),
      suffix: isPriceless && item.quantity ? ", fora da conta" : "",
    };
  }
}
