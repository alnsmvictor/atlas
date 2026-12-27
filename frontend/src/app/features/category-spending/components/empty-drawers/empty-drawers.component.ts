import { Component, output } from "@angular/core";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { FitHeightDirective } from "../../../../shared/motion/fit-height.directive";

/** Gastos por categoria sem planejamento: gavetas fechadas e uma aberta com o convite. */
@Component({
  selector: "app-empty-drawers",
  standalone: true,
  hostDirectives: [FitHeightDirective],
  imports: [IconComponent],
  template: `
    <section class="cabinet">
      <i class="mouth"></i>
      <div class="closed" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="drawer">
        <i class="mouth mouth--mobile"></i>
        <div class="invite">
          <app-icon name="chart-pie-slice-fill" [size]="48" />
          <h2>Organize seus gastos por categoria</h2>
          <p>Defina quanto do seu orçamento pode ir para cada categoria e acompanhe ao longo do mês.</p>
        </div>
        <div class="front"><button type="button" (click)="create.emit()">Configurar gastos por categoria</button></div>
      </div>
    </section>
  `,
  styleUrl: "./empty-drawers.component.scss",
})
export class EmptyDrawersComponent {
  readonly create = output<void>();
}
