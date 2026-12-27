import { Component, output } from "@angular/core";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { PocketComponent } from "../../../../shared/components/pocket/pocket.component";
import { FitHeightDirective } from "../../../../shared/motion/fit-height.directive";

/** Contas vazio: a carteira aberta, com o lugar de cada tipo de conta. */
@Component({
  selector: "app-empty-wallet",
  standalone: true,
  hostDirectives: [FitHeightDirective],
  imports: [IconComponent, PocketComponent],
  template: `
    <div class="wallet">
      <div class="wallet__back"></div>
      @for (place of places; track place; let i = $index) { <div class="place" [style.--i]="i"><span>{{ place }}</span></div> }
      <div class="first">
        <h2>Nenhuma conta cadastrada</h2>
        <p>Crie sua primeira conta para começar a organizar suas finanças.</p>
        <button type="button" (click)="create.emit()"><app-icon name="plus-bold" [size]="17" />Nova conta</button>
      </div>
      <app-pocket class="pocket pocket--wide" [notch]="153" [depth]="38" seamColor="#ffffff80" />
      <app-pocket class="pocket pocket--narrow" [notch]="61" [depth]="20" seamColor="#ffffff80" />
      <dl>
        <div><dt>Saldo em contas</dt><dd>R$ 0,00</dd></div>
        <div><dt>Com investimentos</dt><dd>R$ 0,00</dd></div>
      </dl>
    </div>
  `,
  styleUrl: "./empty-wallet.component.scss",
})
export class EmptyWalletComponent {
  readonly create = output<void>();
  readonly places = ["Dinheiro", "Investimento", "Poupança", "Conta corrente"];
}
