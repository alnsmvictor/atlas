import { NgTemplateOutlet } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal } from "@angular/core";
import { finalize } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { Card, CardInvoice } from "../../../../core/models/card.model";
import { CardsService } from "../../../../core/services/cards.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { apiErrorMessage, dayMonth, invoiceTotal, money, parseDay, toNumber } from "../../../../shared/utils/finance";
import { accountVisual } from "../../../../shared/utils/wallet-visual";
import { invoiceName } from "../../utils/invoices";

@Component({
  selector: "app-pay-invoice",
  standalone: true,
  imports: [NgTemplateOutlet, IconComponent, CountUpDirective],
  templateUrl: "./pay-invoice.component.html",
  styleUrl: "./pay-invoice.component.scss",
})
export class PayInvoiceComponent implements OnInit {
  private readonly cardsService = inject(CardsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly invoice = input.required<CardInvoice>();
  readonly card = input.required<Card>();
  readonly accounts = input.required<Account[]>();
  readonly closed = output<void>();
  readonly paid = output<string>();

  readonly accountId = signal("");
  readonly isPaying = signal(false);
  readonly errorMessage = signal("");
  readonly asMoney = money;

  readonly total = computed(() => invoiceTotal(this.invoice()));
  readonly month = computed(() => invoiceName(this.invoice()));
  readonly due = computed(() => dayMonth(parseDay(this.invoice().dueDate)));
  readonly options = computed(() =>
    this.accounts().map((account) => ({ account, balance: toNumber(account.currentBalance), visual: accountVisual(account) })),
  );
  readonly selected = computed(() => this.options().find((option) => option.account.id === this.accountId()) ?? null);
  readonly missing = computed(() => Math.max(0, this.total() - (this.selected()?.balance ?? 0)));
  readonly canPay = computed(() => !!this.selected() && this.missing() === 0);
  readonly coverage = computed(() =>
    this.total() > 0 ? Math.min(100, Math.max(0, Math.floor(((this.selected()?.balance ?? 0) / this.total()) * 100))) : 100,
  );

  readonly limit = computed(() => {
    const limit = toNumber(this.card().limit);
    const free = limit - toNumber(this.card().usedLimit);
    const after = Math.min(limit, free + this.total());
    const share = (value: number): number => (limit > 0 ? Math.max(0, (value / limit) * 100) : 0);
    return { free, after, freeShare: share(free), backShare: share(after - free) };
  });

  ngOnInit(): void {
    // Sugere a primeira conta que cobre a fatura.
    const options = this.options();
    this.accountId.set((options.find((option) => option.balance >= this.total()) ?? options[0])?.account.id ?? "");
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isPaying()) this.closed.emit();
  }

  submit(): void {
    if (!this.canPay() || this.isPaying()) return;

    this.isPaying.set(true);
    this.errorMessage.set("");
    this.cardsService
      .payInvoice(this.invoice().id, { accountId: this.accountId() })
      .pipe(finalize(() => this.isPaying.set(false)))
      .subscribe({
        next: () => {
          this.host.classList.add("is-finishing");
          this.paid.emit(this.selected()!.account.name);
        },
        error: (error: HttpErrorResponse) =>
          this.errorMessage.set(apiErrorMessage(error, "Não foi possível pagar esta fatura. Tente de novo.")),
      });
  }
}
