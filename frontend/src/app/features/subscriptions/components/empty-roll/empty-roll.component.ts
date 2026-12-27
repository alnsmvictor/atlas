import { Component, output } from "@angular/core";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { chargeWindow } from "../../utils/schedule";
import { FitHeightDirective } from "../../../../shared/motion/fit-height.directive";

/** Assinaturas vazio: o rolo em branco, com o primeiro furo já recortado. */
@Component({
  selector: "app-empty-roll",
  standalone: true,
  hostDirectives: [FitHeightDirective],
  imports: [IconComponent],
  template: `
    <section class="cabinet">
      <div class="total"><span>Assinaturas por mês</span><strong>R$ 0,00</strong></div>
      <dl><div><dt>Por ano</dt><dd>R$ 0,00</dd></div><div><dt>Ativas</dt><dd>0 de 0</dd></div><div><dt>Próxima</dt><dd>Nenhuma</dd></div></dl>
      <div class="roll">
        <i class="roller"></i>
        <div class="paper">
          <div class="places" aria-hidden="true">
            @for (month of months; track month.short) { <div><span>{{ month.short }}</span>@for (row of rows; track row) { <i></i> }</div> }
          </div>
          <div class="first">
            <app-icon name="arrow-down-bold" [size]="62" />
            <strong>Faça o primeiro furo</strong>
            <button type="button" (click)="create.emit()"><app-icon name="plus-bold" [size]="17" />Nova assinatura</button>
          </div>
          <div class="disc">
            <h2>Nenhuma assinatura cadastrada</h2>
            <p>Cadastre suas despesas recorrentes para acompanhar próximas cobranças.</p>
          </div>
          <p class="legend">Cada furo marca uma cobrança no mês</p>
        </div>
        <i class="roller"></i>
      </div>
    </section>
  `,
  styleUrl: "./empty-roll.component.scss",
})
export class EmptyRollComponent {
  readonly create = output<void>();
  readonly months = chargeWindow(new Date(2027, 0, 1));
  readonly rows = Array.from({ length: 10 }, (_, index) => index);
}
