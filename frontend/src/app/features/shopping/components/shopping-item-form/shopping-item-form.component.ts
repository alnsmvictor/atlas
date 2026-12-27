import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { finalize } from "rxjs";
import { ShoppingItem, ShoppingList } from "../../../../core/models/shopping.model";
import { ShoppingService } from "../../../../core/services/shopping.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { apiErrorMessage, money } from "../../../../shared/utils/finance";
import { copiesOf, itemsIn, linkIn, onList, plainMoney, priceOf, roomIn, sumOf } from "../../utils/shopping";
import { ShoppingBoxComponent } from "../shopping-box/shopping-box.component";

/** "pick" abre quando a pessoa marca um item que ainda não tem preço. */
export type ItemFormMode = "add" | "edit" | "price" | "pick";

/** A prateleira: o item é a etiqueta de preço, e os vizinhos são os outros da lista. */
@Component({
  selector: "app-shopping-item-form",
  standalone: true,
  imports: [FormsModule, IconComponent, MoneyInputDirective, CountUpDirective, ShoppingBoxComponent],
  templateUrl: "./shopping-item-form.component.html",
  styleUrls: ["../shopping-window.scss", "./shopping-item-form.component.scss"],
})
export class ShoppingItemFormComponent implements OnInit, AfterViewInit {
  private readonly shopping = inject(ShoppingService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>("nameInput");
  private readonly priceInput = viewChild.required<ElementRef<HTMLInputElement>>("priceInput");

  readonly list = input.required<ShoppingList>();
  readonly item = input<ShoppingItem | null>(null);
  readonly mode = input<ItemFormMode>("add");
  readonly closed = output<void>();
  readonly saved = output<ShoppingList>();
  /** A pessoa colou um link no lugar do nome. */
  readonly linkPasted = output<string>();

  readonly name = signal("");
  readonly quantity = signal("");
  /** Na prateleira para o que está no carrinho; previsto para o resto. */
  readonly price = signal(0);
  readonly wasSubmitted = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal("");
  readonly asMoney = money;

  readonly inCart = computed(() => this.mode() === "pick" || this.item()?.status === "IN_CART");
  readonly title = computed(() => ({ add: "Adicionar item", edit: "Editar item", price: this.inCart() ? "Preço na prateleira" : "Pôr preço", pick: `Quanto custou ${this.item()?.name}?` })[this.mode()]);
  readonly priceLabel = computed(() => (this.inCart() ? "Preço na prateleira" : "Preço previsto"));
  readonly expected = computed(() => (this.inCart() && this.item()?.expectedPrice ? plainMoney(this.item()!.expectedPrice!) : ""));
  readonly priceError = computed(() => {
    if (this.price()) return "";
    if (this.inCart()) return "Informe o preço para pôr no carrinho.";
    return this.mode() === "price" ? "Informe o preço." : "";
  });
  readonly copies = computed(() => Array.from({ length: Math.min(3, copiesOf(this.quantity())) }, (_, index) => index));

  readonly neighbors = computed(() =>
    onList(this.list())
      .filter((item) => item.id !== this.item()?.id && priceOf(item))
      .slice(0, 2)
      .map((item) => ({ item, price: plainMoney(priceOf(item)!), copies: Array.from({ length: Math.min(2, copiesOf(item.quantity)) }, (_, index) => index) })),
  );

  /** O que muda na lista quando salvar. */
  readonly effect = computed(() => {
    const list = this.list();
    const item = this.item();
    const isLater = item?.status === "LATER" && this.mode() !== "pick";
    const difference = isLater ? 0 : this.price() - (item && item.status !== "LATER" ? (priceOf(item) ?? 0) : 0);
    const room = roomIn(list);
    const cart = sumOf(itemsIn(list, "IN_CART"));
    const total = this.inCart() ? cart : sumOf(onList(list));
    const wasInCart = item?.status === "IN_CART";
    const change = this.inCart() && !wasInCart ? this.price() : difference;

    return {
      after: this.mode() === "add" ? "Depois de adicionar" : "Depois de salvar",
      totalLabel: this.inCart() ? "No carrinho" : "Na lista",
      total,
      totalAfter: Math.round((total + change) * 100) / 100,
      room,
      roomAfter: room === null ? null : Math.round((room - difference) * 100) / 100,
    };
  });

  ngOnInit(): void {
    const item = this.item();
    if (!item) return;
    this.name.set(item.name);
    this.quantity.set(item.quantity ?? "");
    this.price.set(priceOf(item) ?? 0);
  }

  ngAfterViewInit(): void {
    // O valor já preenchido fica selecionado: digitar troca o preço inteiro.
    if (this.mode() === "add") this.nameInput().nativeElement.focus({ preventScroll: true });
    else if (this.mode() !== "edit") setTimeout(() => this.priceInput().nativeElement.select());
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  onPaste(event: ClipboardEvent): void {
    const link = linkIn(event.clipboardData?.getData("text") ?? "");
    if (!link || this.mode() !== "add") return;
    event.preventDefault();
    this.linkPasted.emit(link);
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    const name = this.name().trim();
    if (this.isSaving() || !name || this.priceError()) return;

    const link = this.mode() === "add" ? linkIn(name) : null;
    if (link) return this.linkPasted.emit(link);

    const price = this.price() || null;
    const quantity = this.quantity().trim() || null;
    const item = this.item();

    this.isSaving.set(true);
    (item
      ? this.shopping.updateItem(this.list().id, item.id, { name, quantity, ...(this.inCart() ? { status: "IN_CART", actualPrice: price } : { expectedPrice: price }) })
      : this.shopping.addItem(this.list().id, { name, quantity, expectedPrice: price })
    )
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: (list) => {
          this.host.classList.add("is-finishing");
          this.saved.emit(list);
        },
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar o item. Tente de novo.")),
      });
  }
}
