import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { finalize } from "rxjs";
import { ShoppingItem, ShoppingList, UpdateShoppingItemRequest } from "../../../../core/models/shopping.model";
import { ShoppingService } from "../../../../core/services/shopping.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { apiErrorMessage } from "../../../../shared/utils/finance";

/** "pick" abre quando a pessoa marca um item que ainda não tem preço. */
export type ItemFormMode = "edit" | "price" | "pick";

@Component({
  selector: "app-shopping-item-form",
  standalone: true,
  imports: [FormsModule, IconComponent, MoneyInputDirective],
  templateUrl: "./shopping-item-form.component.html",
  styleUrl: "../shopping-window.scss",
})
export class ShoppingItemFormComponent implements OnInit, AfterViewInit {
  private readonly shopping = inject(ShoppingService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly priceInput = viewChild<ElementRef<HTMLInputElement>>("priceInput");

  readonly listId = input.required<string>();
  readonly item = input.required<ShoppingItem>();
  readonly mode = input<ItemFormMode>("edit");
  readonly closed = output<void>();
  readonly saved = output<ShoppingList>();

  readonly name = signal("");
  readonly quantity = signal("");
  readonly expected = signal(0);
  readonly actual = signal(0);
  readonly wasSubmitted = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal("");

  readonly inCart = computed(() => this.mode() === "pick" || this.item().status === "IN_CART");
  readonly title = computed(() => (this.mode() === "pick" ? `Quanto custou ${this.item().name}?` : this.mode() === "price" ? `Preço de ${this.item().name}` : "Editar item"));
  readonly priceError = computed(() =>
    this.inCart() && !this.actual() && !this.expected() ? "Informe o preço para pôr no carrinho." : this.mode() === "price" && !this.expected() ? "Informe o preço." : "",
  );

  ngOnInit(): void {
    const item = this.item();
    this.name.set(item.name);
    this.quantity.set(item.quantity ?? "");
    this.expected.set(item.expectedPrice ?? 0);
    this.actual.set(item.actualPrice ?? (item.status === "IN_CART" ? (item.expectedPrice ?? 0) : 0));
  }

  ngAfterViewInit(): void {
    // O valor já preenchido fica selecionado: digitar troca o preço inteiro.
    if (this.mode() !== "edit") setTimeout(() => this.priceInput()?.nativeElement.select());
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.isSaving() || !this.name().trim() || this.priceError()) return;

    const data: UpdateShoppingItemRequest = {
      name: this.name().trim(),
      quantity: this.quantity().trim() || null,
      expectedPrice: this.expected() || null,
      ...(this.inCart() && { status: "IN_CART", actualPrice: this.actual() || null }),
    };
    this.isSaving.set(true);
    this.shopping.updateItem(this.listId(), this.item().id, data).pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: (list) => {
        this.host.classList.add("is-finishing");
        this.saved.emit(list);
      },
      error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar o item. Tente de novo.")),
    });
  }
}
