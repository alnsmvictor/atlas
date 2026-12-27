import { Component, computed, input, output } from "@angular/core";
import { TransactionType } from "../../../../core/models/transaction.model";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { money } from "../../../../shared/utils/finance";
import { FitHeightDirective } from "../../../../shared/motion/fit-height.directive";

export interface FirstTransaction {
  type: TransactionType;
  amount: number;
}

/** Transações vazio: uma balança parada. A primeira transação pesa no prato dela. */
@Component({
  selector: "app-empty-scale",
  standalone: true,
  hostDirectives: [FitHeightDirective],
  imports: [IconComponent, CountUpDirective],
  template: `
    <section class="scene" [style.--tilt]="tilt()" [class.is-weighing]="first()" (click)="first() && skipped.emit()">
      <div class="stage">
        <div class="result"><span>Resultado de {{ month() }}</span><strong [appCountUp]="income() - expense()" [countFormat]="asResult"></strong></div>

        <div class="column"></div>
        @for (plate of plates(); track plate.name) {
          <div class="plate" [class]="'plate plate--' + plate.key">
            <svg viewBox="0 0 274 234" preserveAspectRatio="none" aria-hidden="true"><path d="M0 234L137 0L274 234" fill="none" stroke="#c9d6d0" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke" /></svg>
            <i class="plate__rim"></i>
            <div class="plate__bowl"><span>{{ plate.name }}</span><strong [appCountUp]="plate.value" [countFormat]="asMoney"></strong></div>
          </div>
        }
        <svg class="marks" viewBox="0 0 98 30" aria-hidden="true"><path d="M2 14l6 10M25 4l3.400 12.500M49 0v13M73 4l-3.400 12.500M96 14l-6 10" stroke="#fff" stroke-width="2" /></svg>
        <div class="beam"><i class="needle"></i></div>
        <i class="axis"></i>

        <div class="base">
          <h2>{{ first() ? "Primeira transação registrada" : "Nenhuma transação registrada" }}</h2>
          <p>Registre sua primeira movimentação para acompanhar seu fluxo financeiro.</p>
          <button type="button" (click)="create.emit()"><app-icon name="plus-bold" [size]="17" />Nova transação</button>
        </div>
      </div>
    </section>
  `,
  styleUrl: "./empty-scale.component.scss",
})
export class EmptyScaleComponent {
  readonly month = input.required<string>();
  readonly first = input<FirstTransaction | null>(null);
  readonly create = output<void>();
  readonly skipped = output<void>();

  readonly asMoney = money;
  readonly asResult = (value: number): string => (value > 0 ? "+" : "") + money(value);

  readonly income = computed(() => (this.first()?.type === "INCOME" ? this.first()!.amount : 0));
  readonly expense = computed(() => (this.first()?.type === "EXPENSE" ? this.first()!.amount : 0));
  readonly tilt = computed(() => (this.income() ? -5 : this.expense() ? 5 : 0));
  readonly plates = computed(() => [
    { key: "income", name: "Entradas", value: this.income() },
    { key: "expense", name: "Saídas", value: this.expense() },
  ]);
}
