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
import { apiErrorMessage, dayMonth, findInvoice, installmentAmount, invoiceDue, invoiceDueDate, invoiceMonth, isInvestment, money, parseDay, toDateInput, toNumber } from "../../../../shared/utils/finance";
import { itemsIn, plainMoney, priceOf, sumOf, whatStays } from "../../utils/shopping";
import { BagLine, ShoppingBagComponent } from "../shopping-bag/shopping-bag.component";

/** O que a tela mostra logo depois de pagar. */
export interface Purchase {
  listId: string;
  title: string;
  total: number;
  lines: BagLine[];
  date: Date;
  source: string;
  note: string;
}

/** O carrinho vai para a sacola: falta dizer de onde sai o dinheiro. */
@Component({
  selector: "app-shopping-checkout",
  standalone: true,
  imports: [FormsModule, IconComponent, SlidingPillDirective, ShoppingBagComponent],
  templateUrl: "./shopping-checkout.component.html",
  styleUrls: ["../shopping-window.scss", "./shopping-checkout.component.scss"],
})
export class ShoppingCheckoutComponent implements OnInit {
  private readonly shopping = inject(ShoppingService);
  private readonly accountsService = inject(AccountsService);
  private readonly cardsService = inject(CardsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly list = input.required<ShoppingList>();
  readonly closed = output<void>();
  readonly finished = output<{ list: ShoppingList; purchase: Purchase }>();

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
  readonly asPlain = plainMoney;

  readonly cart = computed(() => itemsIn(this.list(), "IN_CART"));
  readonly lines = computed(() => this.cart().map((item) => ({ id: item.id, name: item.name, price: plainMoney(priceOf(item) ?? 0) })));
  readonly total = computed(() => sumOf(this.cart()));
  readonly staying = computed(() => whatStays(this.list().items.filter((item) => item.status !== "IN_CART")));
  readonly options = computed(() => Array.from({ length: 12 }, (_, index) => ({ value: index + 1, label: index ? `${index + 1}x de ${money(installmentAmount(this.total(), index + 1, index))}` : "1x" })));
  readonly account = computed(() => this.accounts().find((option) => option.id === this.accountId()));
  readonly card = computed(() => this.cards().find((option) => option.id === this.cardId()));
  readonly hasSource = computed(() => !!(this.payWith() === "account" ? this.account() : this.card()));
  readonly dateError = computed(() => (!this.date() ? "Informe a data." : this.date() > this.today ? "A data não pode ser futura." : ""));

  /** O que muda no mês, na conta ou na fatura. */
  readonly effects = computed(() => {
    const total = this.total();
    const date = this.date();
    const rows: { label: string; before: number; after: number }[] = [];
    const { budget, category } = this.list();

    if (budget && date.slice(0, 7) === this.today.slice(0, 7)) rows.push({ label: `Resta em ${category.name}`, before: budget.remaining, after: budget.remaining - total });

    const account = this.account();
    const card = this.card();
    if (this.payWith() === "account" && account) {
      const balance = toNumber(account.currentBalance);
      rows.push({ label: `Saldo em ${account.name}`, before: balance, after: balance - total });
    }
    if (this.payWith() === "card" && card && date) {
      const month = invoiceMonth(card, date);
      const invoice = findInvoice(card.invoices ?? [], card.id, month);
      const before = invoice ? invoiceDue(invoice) : 0;
      rows.push({ label: `Fatura que vence em ${dayMonth(invoiceDueDate(card, month))}`, before, after: before + installmentAmount(total, Number(this.installments()), 0) });
    }
    return rows;
  });

  /** Avisa, mas deixa salvar: a compra já foi paga. */
  readonly warning = computed(() => {
    const account = this.account();
    if (this.payWith() === "account") return account && toNumber(account.currentBalance) < this.total() ? `${account.name} vai ficar no vermelho.` : "";
    const card = this.card();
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

    const purchase = this.toPurchase();
    this.isSaving.set(true);
    this.shopping
      .checkout(this.list().id, {
        total: purchase.total,
        transactionDate: this.date(),
        ...(this.payWith() === "account" ? { accountId: this.accountId() } : { cardId: this.cardId(), installmentsCount: Number(this.installments()) }),
      })
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: ({ list }) => {
          this.host.classList.add("is-finishing");
          this.finished.emit({ list, purchase });
        },
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível finalizar a compra. Tente de novo.")),
      });
  }

  private toPurchase(): Purchase {
    const card = this.payWith() === "card" ? this.card()! : null;
    const source = card?.name ?? this.account()!.name;

    return {
      listId: this.list().id,
      title: this.list().name,
      total: this.total(),
      lines: this.lines(),
      date: parseDay(this.date()),
      source,
      note: card ? `${source}, ${this.installments()}x, vence em ${dayMonth(invoiceDueDate(card, invoiceMonth(card, this.date())))}.` : `Saiu de ${source}.`,
    };
  }
}
