import { NgTemplateOutlet } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, computed, inject, input, output, signal } from "@angular/core";
import { finalize } from "rxjs";
import { Card, CardInvoice } from "../../../../core/models/card.model";
import { CardsService } from "../../../../core/services/cards.service";
import { CardMachineComponent } from "../../../../shared/components/card-machine/card-machine.component";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { apiErrorMessage, dayMonth, invoiceDue, money, parseDay, toNumber } from "../../../../shared/utils/finance";
import { cardVisual } from "../../../../shared/utils/wallet-visual";
import { cardSubtitle, invoiceTitle } from "../../utils/invoices";

@Component({
  selector: "app-card-delete",
  standalone: true,
  imports: [NgTemplateOutlet, IconComponent, CardMachineComponent],
  template: `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="card-delete-title">
      <button class="dialog__backdrop" type="button" tabindex="-1" aria-label="Fechar" data-still (click)="close()"></button>
      <div class="window">
        <header class="mobile-top">
          <button class="square" type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button>
          <strong>Excluir cartão</strong>
        </header>
        <section class="sheet">
          <header class="sheet__top">
            <h2 id="card-delete-title">Excluir cartão</h2>
            <button class="square" type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button>
          </header>
          <p class="sheet__question">Tem certeza que deseja excluir este cartão? As assinaturas pagas por ele ficam pausadas.</p>
          @if (errorMessage()) { <p class="alert" role="alert" animate.enter="error-enter">{{ errorMessage() }}</p> }
          <ng-container [ngTemplateOutlet]="actions" />
        </section>
        <app-card-machine class="object is-ejecting" [visual]="visual()" [name]="card().name" [subtitle]="subtitle()" [limit]="limit()" [used]="used()">
          @if (paper(); as invoice) {
            <h3>{{ invoice.title }}</h3>
            <strong class="paper__total">{{ asMoney(invoice.total) }}</strong>
            <dl class="paper__dates">
              <div><dt>Fechamento</dt><dd>{{ invoice.closing }}</dd></div>
              <div><dt>Vencimento</dt><dd>{{ invoice.due }}</dd></div>
            </dl>
          } @else {
            <h3>Nenhuma fatura aberta</h3>
          }
        </app-card-machine>
        <div class="mobile-actions"><ng-container [ngTemplateOutlet]="actions" /></div>
      </div>
    </div>
    <ng-template #actions>
      <div class="actions">
        <button class="button" data-cancel type="button" [disabled]="isDeleting()" (click)="close()">Cancelar</button>
        <button class="button button--danger" type="button" [disabled]="isDeleting()" (click)="confirm()">{{ isDeleting() ? "Excluindo…" : "Excluir" }}</button>
      </div>
    </ng-template>
  `,
  styleUrl: "./card-delete.component.scss",
})
export class CardDeleteComponent implements AfterViewInit {
  private readonly cardsService = inject(CardsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly card = input.required<Card>();
  readonly invoice = input<CardInvoice | null>(null);
  readonly closed = output<void>();
  readonly deleted = output<void>();

  readonly isDeleting = signal(false);
  readonly errorMessage = signal("");
  readonly asMoney = money;
  readonly visual = computed(() => cardVisual(this.card()));
  readonly subtitle = computed(() => cardSubtitle(this.card()));
  readonly limit = computed(() => toNumber(this.card().limit));
  readonly used = computed(() => toNumber(this.card().usedLimit));
  readonly paper = computed(() => {
    const invoice = this.invoice();
    return invoice && {
      title: invoiceTitle(invoice.status),
      total: invoiceDue(invoice),
      closing: dayMonth(parseDay(invoice.closingDate)),
      due: dayMonth(parseDay(invoice.dueDate)),
    };
  });

  ngAfterViewInit(): void {
    [...this.host.querySelectorAll<HTMLElement>("[data-cancel]")].find((button) => button.offsetWidth)?.focus({ preventScroll: true });
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isDeleting()) this.closed.emit();
  }

  confirm(): void {
    this.isDeleting.set(true);
    this.errorMessage.set("");
    this.cardsService
      .delete(this.card().id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => this.deleted.emit(),
        error: (error: HttpErrorResponse) =>
          this.errorMessage.set(apiErrorMessage(error, "Não foi possível excluir o cartão. Tente de novo.")),
      });
  }
}
