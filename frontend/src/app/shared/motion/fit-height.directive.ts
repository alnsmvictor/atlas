import { AfterViewInit, Directive, ElementRef, OnDestroy, inject } from "@angular/core";

/** Respiro entre a cena e o fim da janela, igual ao da página. */
const BOTTOM = 32;
/** Abaixo desta largura vale o desenho de celular, que rola normalmente. */
const DESKTOP = 901;

/**
 * Encolhe uma cena até caber na altura da janela, sem gerar rolagem.
 * --up devolve parte do tamanho aos textos pequenos quando a redução é grande.
 */
@Directive({ selector: "[appFitHeight]", standalone: true, host: { "(window:resize)": "fit()" } })
export class FitHeightDirective implements AfterViewInit, OnDestroy {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observer?: ResizeObserver;

  ngAfterViewInit(): void {
    this.fit();
    if (typeof ResizeObserver === "undefined" || !this.element.parentElement) return;
    this.observer = new ResizeObserver(() => this.fit());
    this.observer.observe(this.element.parentElement);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  protected fit(): void {
    const { style } = this.element;
    style.removeProperty("zoom");
    style.removeProperty("--up");
    if (window.innerWidth < DESKTOP) return;

    const room = window.innerHeight - (this.element.getBoundingClientRect().top + window.scrollY) - BOTTOM;
    if (room <= 0) return;

    // Algumas cenas também crescem com a largura, então a escala é ajustada em poucos passos.
    // Devolver tamanho aos textos também muda a altura, por isso os dois andam juntos.
    let scale = 1;
    for (let step = 0; step < 10; step++) {
      const { height } = this.element.getBoundingClientRect();
      if (height <= room) break;
      scale *= (room / height) * 0.999;
      style.setProperty("zoom", String(scale));
      if (scale < 0.86) style.setProperty("--up", String(Math.min(1.45, 0.86 / scale)));
    }
  }
}
