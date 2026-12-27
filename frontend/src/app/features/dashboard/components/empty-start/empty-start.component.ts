import { Component, input, output } from "@angular/core";
import { RouterLink } from "@angular/router";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { FitHeightDirective } from "../../../../shared/motion/fit-height.directive";

/** Início sem contas: quatro dominós. Com a primeira conta, a peça "Conta" tomba e derruba as outras. */
@Component({
  selector: "app-empty-start",
  standalone: true,
  hostDirectives: [FitHeightDirective],
  imports: [RouterLink, IconComponent],
  template: `
    <section class="scene" [class.is-falling]="falling()" (click)="falling() && skipped.emit()">
      <div class="stage">
        <dl class="totals">
          <div><dt>Saldo em contas</dt><dd>R$ 0,00</dd></div>
          <div><dt>Fatura em aberto</dt><dd>R$ 0,00</dd></div>
        </dl>

        <div class="call">
          <h2>Comece por uma conta</h2>
          <p>Ela recebe suas transações. Cartões e metas podem vir depois.</p>
          <a class="call__button" routerLink="/app/accounts" [queryParams]="{ nova: 1 }"><app-icon name="plus-bold" [size]="17" />Nova conta</a>
        </div>

        <svg class="push" viewBox="0 0 64 140" aria-hidden="true"><path [attr.d]="pushPath" fill="#8ff0bf" /></svg>
        <div class="table" aria-hidden="true"></div>

        @for (piece of pieces; track piece.name; let i = $index) {
          <div class="domino" [class]="'domino domino--' + piece.key" [style.--i]="i" aria-hidden="true">
            <div class="domino__dots">
              @for (dot of piece.dots; track $index) { <i [style.left.%]="dot[0]" [style.top.%]="dot[1]" [style.background]="piece.color"></i> }
            </div>
            <div class="domino__text"><strong>{{ piece.name }}</strong><span>{{ piece.text }}</span></div>
          </div>
        }

        <p class="hint">Cartões e metas ficam no menu ao lado.</p>
      </div>
    </section>
  `,
  styleUrl: "./empty-start.component.scss",
})
export class EmptyStartComponent {
  readonly falling = input(false);
  readonly skipped = output<void>();

  readonly pieces = [
    { key: "account", name: "Conta", text: "Mostra seu saldo", color: "#08814b", dots: [[50, 50]] },
    { key: "transaction", name: "Transação", text: "Entradas e saídas do mês", color: "#2f62d0", dots: [[28, 28], [72, 72]] },
    { key: "card", name: "Cartão", text: "Fatura e limite", color: "#b45f06", dots: [[25, 25], [50, 50], [75, 75]] },
    { key: "goal", name: "Meta", text: "Quanto falta guardar", color: "#7440d6", dots: [[28, 28], [72, 28], [28, 72], [72, 72]] },
  ];

  readonly pushPath =
    "M16.321 .928q-3.694 9.236-5.98 18.22-2.287 8.985-3.134 17.597-.85 8.638-.241 16.787 .612 8.201 2.695 15.808 2.104 7.684 5.685 14.677 3.634 7.095 8.752 13.409 5.215 6.432 11.923 11.993 6.856 5.683 15.209 10.405 .433 .244 .739 .636 .307 .392 .44 .871 .133 .479 .072 .973-.06 .493-.305 .926-.244 .433-.636 .739-.392 .307-.871 .44-.479 .133-.973 .072-.493-.06-.926-.305-8.741-4.94-15.94-10.908-7.089-5.876-12.616-12.694-5.447-6.718-9.318-14.278-3.817-7.453-6.057-15.636-2.211-8.072-2.859-16.755-.642-8.581 .251-17.65 .884-8.989 3.264-18.34 2.368-9.303 6.184-18.843 .184-.462 .532-.818 .347-.356 .804-.552 .457-.196 .955-.202 .497-.006 .958 .179 .462 .184 .818 .532 .356 .347 .552 .804 .196 .457 .202 .955 .006 .497-.179 .958zM25.713 123.516l26-3 .287 2.484-2.308 .962-10-24q-.191-.459-.192-.957-.001-.497 .188-.957 .19-.46 .541-.812 .35-.352 .809-.544 .459-.191 .957-.192 .497-.001 .957 .188 .46 .19 .812 .541 .352 .35 .544 .809l10 24q.033 .081 .061 .164 .028 .083 .05 .168 .022 .084 .038 .17 .016 .087 .027 .173 .057 .494-.08 .973-.136 .478-.445 .867-.309 .39-.744 .632-.434 .242-.928 .299l-26 3q-.494 .057-.973-.08-.478-.136-.867-.445-.39-.309-.632-.744-.242-.434-.299-.928-.057-.494 .08-.973 .136-.478 .445-.867 .309-.39 .744-.632 .434-.242 .928-.299z";
}
