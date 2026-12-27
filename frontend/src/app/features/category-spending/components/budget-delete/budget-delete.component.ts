import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { finalize } from "rxjs";
import { CategorySpendingPlan } from "../../../../core/models/category-spending.model";
import { CategorySpendingService } from "../../../../core/services/category-spending.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { apiErrorMessage } from "../../../../shared/utils/finance";
import { colorOf } from "../../utils/budget";

@Component({
  selector: "app-budget-delete",
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="budget-delete-title">
      <button class="dialog__backdrop" type="button" tabindex="-1" aria-label="Fechar" data-still (click)="close()"></button>
      <div class="window">
        <header class="top"><button class="square" type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button><strong>Excluir planejamento</strong></header>
        <div class="cabinet" aria-hidden="true">@for (slot of slots(); track slot.id) { <span><app-icon [name]="slot.icon" [size]="24" /></span> }</div>
        <section>
          <h2 id="budget-delete-title">Excluir o planejamento de {{ month() }}?</h2>
          <p>{{ text() }} Suas transações continuam como estão.</p>
          @if (errorMessage()) { <p class="alert" role="alert" animate.enter="error-enter">{{ errorMessage() }}</p> }
        </section>
        <div class="actions">
          <button #cancel type="button" [disabled]="isDeleting()" (click)="close()">Cancelar</button>
          <button class="danger" type="button" [disabled]="isDeleting()" (click)="confirm()">{{ isDeleting() ? "Excluindo…" : "Excluir planejamento" }}</button>
        </div>
      </div>
    </div>
  `,
  styleUrl: "./budget-delete.component.scss",
})
export class BudgetDeleteComponent implements AfterViewInit {
  private readonly spendingService = inject(CategorySpendingService);
  private readonly cancel = viewChild.required<ElementRef<HTMLButtonElement>>("cancel");

  readonly plan = input.required<CategorySpendingPlan>();
  readonly month = input.required<string>();
  readonly closed = output<void>();
  readonly deleted = output<void>();

  readonly isDeleting = signal(false);
  readonly errorMessage = signal("");
  readonly slots = computed(() => this.plan().items.map((item) => ({ id: item.id, icon: colorOf(item.category).icon })));
  readonly text = computed(() => (this.plan().items.length === 1 ? "O limite da categoria será apagado." : `Os limites das ${this.plan().items.length} categorias serão apagados.`));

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
    this.spendingService
      .delete(this.plan().id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => this.deleted.emit(),
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível excluir o planejamento. Tente de novo.")),
      });
  }
}
