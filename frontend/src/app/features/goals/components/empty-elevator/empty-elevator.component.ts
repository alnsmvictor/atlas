import { Component, output } from "@angular/core";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { FitHeightDirective } from "../../../../shared/motion/fit-height.directive";

/** Metas vazio: o elevador parado no térreo, de portas abertas. */
@Component({
  selector: "app-empty-elevator",
  standalone: true,
  hostDirectives: [FitHeightDirective],
  imports: [IconComponent],
  template: `
    <section class="building">
      <div class="total"><span>Guardado em metas</span><strong>R$ 0,00</strong></div>
      <dl><div><dt>Total das metas</dt><dd>R$ 0,00</dd></div><div><dt>Progresso geral</dt><dd>0%</dd></div><div><dt>Concluídas</dt><dd>0 de 0</dd></div></dl>
      <div class="ground"><i></i></div>
      <div class="scene" aria-hidden="true">
        <svg class="dial" viewBox="0 0 336 176">
          <path d="M0 176v-8a168 168 0 0 1 336 0v8z" fill="#22362d" />
          <path d="M11 166a157 157 0 0 1 314 0z" fill="#fdfdfd" />
          @for (mark of marks; track mark) { <line [attr.x1]="mark % 25 ? 26 : 26" y1="168" [attr.x2]="mark % 25 ? 34 : 42" y2="168" stroke="#22362d" [attr.stroke-width]="mark % 25 ? 1.5 : 3" [attr.transform]="'rotate(' + mark * 1.8 + ' 168 168)'" /> }
          <text x="60" y="145" class="is-now">0%</text><text x="92" y="97">25%</text><text x="168" y="65">50%</text><text x="244" y="97">75%</text><text x="276" y="145">100%</text>
          <path class="needle" d="M27 165L168 159v12z" fill="#07804c" />
          <circle cx="168" cy="165" r="14.25" fill="#22362d" />
        </svg>
        <div class="frame"><div class="car"><i class="door"></i><i class="door door--right"></i></div></div>
      </div>
      <div class="text">
        <h2>Nenhuma meta cadastrada</h2>
        <p>Crie sua primeira meta financeira para acompanhar seu progresso.</p>
        <div class="panel"><span><app-icon name="arrow-up-bold" [size]="26" /></span><button type="button" (click)="create.emit()"><app-icon name="plus-bold" [size]="17" />Nova meta</button></div>
        <p class="hint">O elevador está no térreo e sobe conforme você guarda dinheiro.</p>
      </div>
    </section>
  `,
  styleUrl: "./empty-elevator.component.scss",
})
export class EmptyElevatorComponent {
  readonly create = output<void>();
  readonly marks = Array.from({ length: 21 }, (_, index) => index * 5);
}
