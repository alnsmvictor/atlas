import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { finalize } from "rxjs";
import { Goal } from "../../../../core/models/goal.model";
import { GoalsService } from "../../../../core/services/goals.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { apiErrorMessage, money, toNumber } from "../../../../shared/utils/finance";
import { asPercentage, goalVisual, progressOf, savedIn } from "../../utils/goal";

/** Excluir: o cabo só se solta depois que a API confirma. */
@Component({
  selector: "app-goal-delete",
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="goal-delete-title">
      <button class="dialog__backdrop" type="button" tabindex="-1" aria-label="Fechar" data-still (click)="close()"></button>
      <div class="window">
        <header><button class="square square--mobile" type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button><h2 id="goal-delete-title">Excluir {{ goal().name }}?</h2><button class="square square--desktop" type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button></header>
        <aside aria-hidden="true">
          <div class="shaft">
            <i class="cables"></i>
            <div class="cabin"><div><strong>{{ percentage() }}</strong><span>do caminho</span></div><span class="seal" [style.background]="visual().color"><app-icon [name]="visual().icon" [size]="32" /></span></div>
          </div>
          <i class="beam"></i><i class="pulley"></i>
        </aside>
        <section>
          <p>Tem certeza que deseja excluir esta meta?</p>
          @if (errorMessage()) { <p class="alert" role="alert" animate.enter="error-enter">{{ errorMessage() }}</p> }
          <div class="change"><span>Guardado em metas</span><div>@if (after() !== before()) { <s>{{ asMoney(before()) }}</s><app-icon name="arrow-right-bold" [size]="15" /> }<strong>{{ asMoney(after()) }}</strong>@if (after() === before()) { <small>não muda</small> }</div></div>
        </section>
        <div class="actions">
          <button #cancel class="button" type="button" [disabled]="isDeleting()" (click)="close()">Cancelar</button>
          <button class="button button--danger" type="button" [disabled]="isDeleting()" (click)="confirm()">{{ isDeleting() ? "Excluindo…" : "Excluir" }}</button>
        </div>
      </div>
    </div>
  `,
  styleUrl: "./goal-delete.component.scss",
})
export class GoalDeleteComponent implements AfterViewInit {
  private readonly goalsService = inject(GoalsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly cancel = viewChild.required<ElementRef<HTMLButtonElement>>("cancel");

  readonly goal = input.required<Goal>();
  readonly goals = input<Goal[]>([]);
  readonly closed = output<void>();
  readonly deleted = output<void>();

  readonly isDeleting = signal(false);
  readonly errorMessage = signal("");
  readonly asMoney = money;
  readonly visual = computed(() => goalVisual(this.goal()));
  readonly percentage = computed(() => asPercentage(progressOf(toNumber(this.goal().currentAmount), toNumber(this.goal().targetAmount)) * 100));
  readonly before = computed(() => savedIn(this.goals()));
  readonly after = computed(() => savedIn(this.goals().filter((goal) => goal.id !== this.goal().id)));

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
    this.goalsService
      .delete(this.goal().id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => {
          this.host.classList.add("is-finishing");
          this.deleted.emit();
        },
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível excluir a meta. Tente de novo.")),
      });
  }
}
