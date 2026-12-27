import { Component, output } from "@angular/core";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { IconName } from "../../../../shared/components/icon/icons";
import { FitHeightDirective } from "../../../../shared/motion/fit-height.directive";

/** Cartões vazio: a maquininha ligada, esperando o primeiro cartão. */
@Component({
  selector: "app-empty-machine",
  standalone: true,
  hostDirectives: [FitHeightDirective],
  imports: [IconComponent],
  template: `
    <div class="machine">
      <div class="place"><i></i><svg viewBox="0 0 54 54" aria-hidden="true"><path d="M27 3v46M8 31l19 19l19-19" fill="none" stroke="#07804c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" /></svg><strong>Seu cartão entra aqui</strong></div>
      <div class="body">
        <div class="screen">
          <h2>Nenhum cartão cadastrado</h2>
          <p>Cadastre seu primeiro cartão para acompanhar limite e faturas.</p>
          <button type="button" (click)="create.emit()"><app-icon name="plus-bold" [size]="17" />Novo cartão</button>
        </div>
        <h3>Tenha em mãos</h3>
        <ul>
          @for (item of needed; track item.label) { <li><app-icon [name]="item.icon" [size]="22" />{{ item.label }}</li> }
        </ul>
      </div>
      <div class="slot"><i></i></div>
    </div>
  `,
  styleUrl: "./empty-machine.component.scss",
})
export class EmptyMachineComponent {
  readonly create = output<void>();
  readonly needed: { icon: IconName; label: string }[] = [
    { icon: "tag-fill", label: "Nome" },
    { icon: "credit-card-fill", label: "Bandeira" },
    { icon: "coins-fill", label: "Limite" },
    { icon: "lock-simple-fill", label: "Fechamento" },
    { icon: "calendar-blank-fill", label: "Vencimento" },
  ];
}
