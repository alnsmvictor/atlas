import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { finalize } from "rxjs";
import { Subscription } from "../../../../core/models/subscription.model";
import { SubscriptionsService } from "../../../../core/services/subscriptions.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { apiErrorMessage, money, parseDay, toNumber } from "../../../../shared/utils/finance";
import { chargeDays, chargeWindow, cycleLabel, monthlyTotal, subscriptionVisual } from "../../utils/schedule";

/** Excluir: a tira da assinatura só se rasga depois que a API confirma. */
@Component({
  selector: "app-subscription-delete",
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="subscription-delete-title">
      <button class="dialog__backdrop" type="button" tabindex="-1" aria-label="Fechar" data-still (click)="close()"></button>
      <div class="window">
        <header class="top">
          <button class="square square--mobile" type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button>
          <h2 id="subscription-delete-title">Excluir assinatura</h2>
          <button class="square square--desktop" type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button>
        </header>
        <p class="question">Tem certeza que deseja excluir esta assinatura? As cobranças já lançadas continuam em Transações.</p>
        <div class="base" aria-hidden="true">
          <div class="half half--start">
            <div class="half__paper">
              <div class="who"><span class="seal" [style.background]="visual().color"><app-icon [name]="visual().icon" [size]="21" /></span><span><strong>{{ subscription().name }}</strong><small>{{ detail() }}</small></span></div>
              <div class="months">@for (month of months().slice(0, 6); track month.short) { <span>{{ month.short }}<i [class.is-hole]="month.day"></i></span> }</div>
            </div>
          </div>
          <div class="half half--end">
            <div class="half__paper"><div class="months">@for (month of months().slice(6); track month.short) { <span>{{ month.short }}<i [class.is-hole]="month.day"></i></span> }</div></div>
          </div>
        </div>
        <section class="sheet-end">
          <p class="question question--mobile">Tem certeza que deseja excluir esta assinatura? As cobranças já lançadas continuam em Transações.</p>
          @if (errorMessage()) { <p class="alert" role="alert" animate.enter="error-enter">{{ errorMessage() }}</p> }
          <div class="change">
            <span>Assinaturas por mês</span>
            <p>
              @if (after() !== before()) { <s>{{ asMoney(before()) }}</s><app-icon name="arrow-right-bold" [size]="15" /> }
              <strong>{{ asMoney(after()) }}</strong>
              @if (after() === before()) { <small>não muda</small> }
            </p>
          </div>
        </section>
        <div class="actions">
          <button #cancel class="button" type="button" [disabled]="isDeleting()" (click)="close()">Cancelar</button>
          <button class="button button--danger" type="button" [disabled]="isDeleting()" (click)="confirm()">{{ isDeleting() ? "Excluindo…" : "Excluir" }}</button>
        </div>
      </div>
    </div>
  `,
  styleUrl: "./subscription-delete.component.scss",
})
export class SubscriptionDeleteComponent implements AfterViewInit {
  private readonly subscriptionsService = inject(SubscriptionsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly cancel = viewChild.required<ElementRef<HTMLButtonElement>>("cancel");

  readonly subscription = input.required<Subscription>();
  readonly subscriptions = input<Subscription[]>([]);
  readonly closed = output<void>();
  readonly deleted = output<void>();

  readonly isDeleting = signal(false);
  readonly errorMessage = signal("");
  readonly asMoney = money;
  readonly visual = computed(() => subscriptionVisual(this.subscription()));
  readonly detail = computed(() => `${money(toNumber(this.subscription().amount))}, ${cycleLabel(this.subscription().billingCycle).toLowerCase()}`);
  readonly months = computed(() => {
    const { nextBillingDate, billingCycle, billingDay } = this.subscription();
    const months = chargeWindow(parseDay(nextBillingDate));
    const days = chargeDays(nextBillingDate, billingCycle, months, billingDay);
    return months.map((month, index) => ({ short: month.short, day: days[index] }));
  });
  readonly before = computed(() => monthlyTotal(this.subscriptions()));
  readonly after = computed(() => monthlyTotal(this.subscriptions().filter((item) => item.id !== this.subscription().id)));

  ngAfterViewInit(): void {
    this.cancel().nativeElement.focus({ preventScroll: true });
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isDeleting()) this.closed.emit();
  }

  confirm(): void {
    this.isDeleting.set(true);
    this.errorMessage.set("");
    this.subscriptionsService
      .delete(this.subscription().id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => {
          this.host.classList.add("is-finishing");
          this.deleted.emit();
        },
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível excluir a assinatura. Tente de novo.")),
      });
  }
}
