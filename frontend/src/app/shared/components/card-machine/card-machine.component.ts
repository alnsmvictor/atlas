import { Component, ElementRef, computed, effect, inject, input, untracked, viewChild } from "@angular/core";
import { CountUpDirective } from "../../motion/count-up.directive";
import { EASE_OBJECT, MotionService } from "../../motion/motion";
import { money } from "../../utils/finance";
import { SurfaceVisual } from "../../utils/wallet-visual";
import { IconComponent } from "../icon/icon.component";

/** Cartão encaixado na maquininha. O que vem dentro da tag sai impresso pela fenda. */
@Component({
  selector: "app-card-machine",
  standalone: true,
  imports: [IconComponent, CountUpDirective],
  host: { "[class.is-large]": "large()", "[class.is-blank]": "blank()" },
  template: `
    <div class="card" [style.background-image]="blank() ? null : visual().gradient">
      <div class="card__top">
        <span class="card__seal"><app-icon [name]="visual().icon" [size]="24" /></span>
        <span class="card__name"><strong>{{ name() }}</strong><small>{{ subtitle() }}</small></span>
        @if (status(); as text) { <span class="card__status">{{ text }}</span> }
      </div>
      <div class="stripe">
        @if (!blank()) {
          <i class="stripe__used" [style.width.%]="percentage()"></i>
          @if (large() && used() > 0) { <strong class="stripe__value" [class.is-outside]="percentage() < 24" [style.left.%]="percentage() < 24 ? percentage() : 0" [appCountUp]="used()" [countFormat]="asMoney"></strong> }
        }
        <span class="stripe__free"><strong [appCountUp]="limit() - used()" [countFormat]="asMoney"></strong> livres</span>
        @if (percentage() > 40) {
          <!-- A mesma frase em tinta escura, recortada na parte que passa por cima do usado. -->
          <span class="stripe__over" aria-hidden="true" [style.clip-path]="'inset(0 ' + (100 - percentage()) + '% 0 0)'"><span class="stripe__free"><strong [appCountUp]="limit() - used()" [countFormat]="asMoney"></strong> livres</span></span>
        }
      </div>
      <div class="card__limit"><span>{{ usage() }}</span><span>Limite {{ asMoney(limit()) }}</span></div>
    </div>

    <div class="exit"><div class="paper-shadow" #paper><div class="paper"><ng-content /></div></div></div>
    <i class="exit-shadow"></i>
    <div class="slot"><i></i></div>
    <ng-content select="[machine-stamp]" />
  `,
  styleUrl: "./card-machine.component.scss",
})
export class CardMachineComponent {
  private readonly motion = inject(MotionService);
  private readonly paper = viewChild.required<ElementRef<HTMLElement>>("paper");
  private printed: string | null = null;

  readonly visual = input.required<SurfaceVisual>();
  readonly name = input.required<string>();
  readonly subtitle = input("");
  readonly status = input("");
  readonly limit = input(0);
  readonly used = input(0);
  readonly large = input(false);
  readonly blank = input(false);
  /** Quando muda, a maquininha imprime um papel novo. */
  readonly printKey = input("");

  readonly asMoney = money;
  readonly percentage = computed(() => (this.limit() > 0 ? Math.min(100, Math.max(0, (this.used() / this.limit()) * 100)) : 0));
  readonly usage = computed(() => {
    if (this.used() <= 0) return "Nada usado";
    if (!this.large()) return `${money(this.used())} usados`;
    const percentage = Math.round(this.percentage());
    return `${percentage}% usado, ${percentage > 80 ? "alto uso" : percentage > 50 ? "atenção" : "saudável"}`;
  });

  constructor() {
    effect(() => {
      const key = this.printKey();
      const paper = this.paper().nativeElement;
      if (key && key !== this.printed) untracked(() => this.print(paper));
      this.printed = key;
    });
  }

  private print(paper: HTMLElement): void {
    this.motion.play(paper, [{ transform: "translateY(-70%)" }, { transform: "translateY(-32%)", offset: 0.45 }, { transform: "translateY(-30%)", offset: 0.55 }, { transform: "none" }], { duration: 700, easing: EASE_OBJECT });
  }
}
