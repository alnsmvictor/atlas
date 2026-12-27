import { NgTemplateOutlet } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, computed, inject, input, output, signal } from "@angular/core";
import { finalize } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { PocketComponent } from "../../../../shared/components/pocket/pocket.component";
import { apiErrorMessage, availableBalance, isInvestment, money, toNumber } from "../../../../shared/utils/finance";
import { accountTypeLabel, accountVisual } from "../../../../shared/utils/wallet-visual";

@Component({
  selector: "app-account-delete",
  standalone: true,
  imports: [NgTemplateOutlet, IconComponent, PocketComponent],
  template: `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="account-delete-title">
      <button class="dialog__backdrop" type="button" tabindex="-1" aria-label="Fechar" data-still (click)="close()"></button>
      <div class="window">
        <header class="mobile-top">
          <button class="square" type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button>
          <strong>Excluir conta?</strong>
        </header>
        <section class="sheet">
          <header class="sheet__top">
            <h2 id="account-delete-title">Excluir conta?</h2>
            <button class="square" type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button>
          </header>
          <p class="sheet__question">Tem certeza que deseja excluir {{ account().name }}? Ela deixa de aparecer nas listas, e as assinaturas pagas por ela ficam pausadas.</p>
          @if (errorMessage()) { <p class="alert" role="alert" animate.enter="error-enter">{{ errorMessage() }}</p> }
          <ng-container [ngTemplateOutlet]="actions" />
        </section>
        <div class="object wallet">
          <div class="wallet__back"></div>
          <div class="wallet__card" [style.background-image]="visual().gradient">
            <div>
              <span class="wallet__seal"><app-icon [name]="visual().icon" [size]="23" /></span>
              <span class="wallet__name"><strong>{{ account().name }}</strong><small>{{ subtitle() }}</small></span>
            </div>
            <p><strong>{{ asMoney(balance()) }}</strong></p>
          </div>
          <app-pocket class="wallet__pocket">
            <div class="wallet__total">
              <span>{{ total().label }}, depois de excluir</span>
              <strong>{{ asMoney(total().today - balance()) }}</strong>
              <dl>
                <div><dt>Hoje</dt><dd>{{ asMoney(total().today) }}</dd></div>
                <div><dt>Sai</dt><dd>{{ balance() < 0 ? "+" : "−" }} {{ asMoney(absolute()) }}</dd></div>
              </dl>
            </div>
          </app-pocket>
        </div>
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
  styleUrl: "./account-delete.component.scss",
})
export class AccountDeleteComponent implements AfterViewInit {
  private readonly accountsService = inject(AccountsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly account = input.required<Account>();
  readonly accounts = input.required<Account[]>();
  readonly closed = output<void>();
  readonly deleted = output<void>();

  readonly isDeleting = signal(false);
  readonly errorMessage = signal("");
  readonly asMoney = money;
  readonly visual = computed(() => accountVisual(this.account()));
  readonly balance = computed(() => toNumber(this.account().currentBalance));
  readonly absolute = computed(() => Math.abs(this.balance()));
  readonly subtitle = computed(() => [accountTypeLabel(this.account().type), this.account().institution].filter(Boolean).join(", "));
  readonly total = computed(() =>
    isInvestment(this.account())
      ? { label: "Total com investimentos", today: this.accounts().reduce((sum, account) => sum + toNumber(account.currentBalance), 0) }
      : { label: "Saldo em contas", today: availableBalance(this.accounts()) },
  );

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
    this.accountsService
      .delete(this.account().id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => {
          this.host.classList.add("is-finishing");
          this.deleted.emit();
        },
        error: (error: HttpErrorResponse) =>
          this.errorMessage.set(apiErrorMessage(error, "Não foi possível excluir a conta. Tente de novo.")),
      });
  }
}
