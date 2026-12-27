import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { finalize, forkJoin } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { Card } from "../../../../core/models/card.model";
import { ShoppingList } from "../../../../core/models/shopping.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { CardsService } from "../../../../core/services/cards.service";
import { ShoppingService } from "../../../../core/services/shopping.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { apiErrorMessage, installmentAmount, isInvestment, money, toDateInput, toNumber } from "../../../../shared/utils/finance";
import { itemsIn, priceOf, sumOf } from "../../utils/shopping";

/** O cupom vira despesa: falta dizer de onde sai o dinheiro. */
@Component({
  selector: "app-shopping-checkout",
  standalone: true,
  imports: [FormsModule, IconComponent, SlidingPillDirective],
  templateUrl: "./shopping-checkout.component.html",
  styleUrl: "../shopping-window.scss",
})
export class ShoppingCheckoutComponent implements OnInit {
  private readonly shopping = inject(ShoppingService);
  private readonly accountsService = inject(AccountsService);
  private readonly cardsService = inject(CardsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly list = input.required<ShoppingList>();
  readonly closed = output<void>();
  readonly finished = output<{ list: ShoppingList; total: number }>();

  readonly accounts = signal<Account[]>([]);
  readonly cards = signal<Card[]>([]);
  readonly hasLoaded = signal(false);
  readonly payWith = signal<"account" | "card">("account");
  readonly accountId = signal("");
  readonly cardId = signal("");
  readonly installments = signal(1);
  readonly today = toDateInput(new Date());
  readonly date = signal(this.today);
  readonly wasSubmitted = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal("");
  readonly asMoney = money;

  readonly lines = computed(() => itemsIn(this.list(), "IN_CART").map((item) => ({ id: item.id, name: item.name, price: money(priceOf(item) ?? 0) })));
  readonly total = computed(() => sumOf(itemsIn(this.list(), "IN_CART")));
  readonly options = computed(() => Array.from({ length: 12 }, (_, index) => ({ value: index + 1, label: index ? `${index + 1}x de ${money(installmentAmount(this.total(), index + 1, index))}` : "À vista" })));
  readonly hasSource = computed(() => !!(this.payWith() === "account" ? this.accountId() : this.cardId()));
  readonly dateError = computed(() => (!this.date() ? "Informe a data." : this.date() > this.today ? "A data não pode ser futura." : ""));
  /** Avisa, mas deixa salvar: o mercado já foi pago. */
  readonly warning = computed(() => {
    if (this.payWith() === "account") {
      const account = this.accounts().find((option) => option.id === this.accountId());
      const after = account ? toNumber(account.currentBalance) - this.total() : 0;
      return after < 0 ? `${account!.name} vai ficar com ${money(after)}.` : "";
    }
    const card = this.cards().find((option) => option.id === this.cardId());
    const over = card ? toNumber(card.usedLimit) + this.total() - toNumber(card.limit) : 0;
    return over > 0 ? `Passa ${money(over)} do limite de ${card!.name}.` : "";
  });

  ngOnInit(): void {
    forkJoin([this.accountsService.getAll(), this.cardsService.getAll()])
      .pipe(finalize(() => this.hasLoaded.set(true)))
      .subscribe({
        next: ([accounts, cards]) => {
          this.accounts.set(accounts.filter((account) => account.isActive && !isInvestment(account)));
          this.cards.set(cards.filter((card) => card.status === "ACTIVE"));
          this.accountId.set(this.accounts()[0]?.id ?? "");
          this.cardId.set(this.cards()[0]?.id ?? "");
          if (!this.accounts().length && this.cards().length) this.payWith.set("card");
        },
        error: () => this.errorMessage.set("Não foi possível carregar suas contas e cartões. Feche e abra de novo."),
      });
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.isSaving() || !this.hasSource() || this.dateError()) return;

    const total = this.total();
    this.isSaving.set(true);
    this.shopping
      .checkout(this.list().id, {
        total,
        transactionDate: this.date(),
        ...(this.payWith() === "account" ? { accountId: this.accountId() } : { cardId: this.cardId(), installmentsCount: Number(this.installments()) }),
      })
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: ({ list }) => {
          this.host.classList.add("is-finishing");
          this.finished.emit({ list, total });
        },
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível finalizar a compra. Tente de novo.")),
      });
  }
}
