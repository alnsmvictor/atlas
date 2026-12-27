import { Component, output } from "@angular/core";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { FitHeightDirective } from "../../../../shared/motion/fit-height.directive";

/** Investimentos vazio: a semente plantada e o tamanho que a fatia terá em quatro valores. */
@Component({
  selector: "app-empty-ground",
  standalone: true,
  hostDirectives: [FitHeightDirective],
  imports: [IconComponent],
  template: `
    <section class="ground">
      <svg class="earth" viewBox="0 0 1128 436" preserveAspectRatio="none" aria-hidden="true">
        <defs><pattern id="earth-texture" width="1128" height="436" patternUnits="userSpaceOnUse"><image href="/images/fundo-terra.webp" y="5" width="1128" height="431" preserveAspectRatio="none" /></pattern></defs>
        @for (fill of ["#4a3020", "url(#earth-texture)"]; track fill) { <path [attr.d]="earth" [attr.fill]="fill" /> }
      </svg>
      <div class="total"><span>Vale hoje</span><strong>R$ 0,00</strong></div>
      <dl><div><dt>Investido</dt><dd>R$ 0,00</dd></div><div><dt>Rendeu</dt><dd>R$ 0,00</dd></div><div><dt>Rentabilidade</dt><dd>0,00%</dd></div></dl>
      <div class="seed" aria-hidden="true">
        @for (size of sizes; track size.label; let i = $index) { <p [style.--d]="size.wide" [style.--m]="size.narrow" [style.--i]="i"><span>{{ size.label }}</span></p> }
        <i></i><b></b>
      </div>
      <div class="sign">
        <i class="stake"></i><i class="stake stake--right"></i>
        <div class="board">
          <h2>Você ainda não possui investimentos</h2>
          <p>Cadastre seus investimentos para acompanhar patrimônio, rendimento e evolução da carteira.</p>
          <button type="button" (click)="create.emit()"><app-icon name="plus-bold" [size]="17" />Adicionar primeiro investimento</button>
        </div>
      </div>
      <div class="hint"><strong>Cada investimento vira uma fatia de tronco</strong><p>Quanto maior o valor, maior a fatia. O tracejado mostra o tamanho para quatro valores.</p></div>
      <p class="hint hint--narrow">Quanto maior o valor investido, maior a fatia na sua carteira.</p>
    </section>
  `,
  styleUrl: "./empty-ground.component.scss",
})
export class EmptyGroundComponent {
  readonly create = output<void>();
  readonly earth =
    "M0 14v-2l47 6.4 47-3 47 1.6 47 .5 47-8.9 47-2.2 47 2.6 47-3.5 47 3.7 47 8.3 47-1.6 47 .3 47 2.6 47-7.6 47-4.9 47 2.8 47-3.1 47 .8 47 9 47 .7 47-1.1 47 3.9 47-5.4 47-7.1v429.2h-1128z";
  readonly sizes = [
    { label: "R$ 1 mil", wide: "148.6px", narrow: "83.5px" },
    { label: "R$ 5 mil", wide: "332.3px", narrow: "186.7px" },
    { label: "R$ 10 mil", wide: "470px", narrow: "264px" },
    { label: "R$ 15 mil", wide: "575.6px", narrow: "323.3px" },
  ];
}
