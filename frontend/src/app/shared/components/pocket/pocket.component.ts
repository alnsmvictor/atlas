import { AfterViewInit, Component, ElementRef, OnDestroy, computed, inject, input, signal } from "@angular/core";

/** Bolso da carteira: recorte no meio, costura e a textura verde. Acompanha o tamanho do contêiner. */
@Component({
  selector: "app-pocket",
  standalone: true,
  template: `
    <div class="cloth" [style.clip-path]="clip()"></div>
    <svg aria-hidden="true"><path [attr.d]="seam()" fill="none" [attr.stroke]="seamColor()" stroke-width="1.5" stroke-dasharray="9 7" /></svg>
    <div class="content"><ng-content /></div>
  `,
  styles: `
    :host { position: relative; display: block; filter: drop-shadow(0 -6px 10px #0e1a1540); }
    .cloth, svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    .cloth { background: #067546 url("/images/fundo-cena.webp") center / cover; }
    .content { position: relative; }
  `,
})
export class PocketComponent implements AfterViewInit, OnDestroy {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observer?: ResizeObserver;

  readonly notch = input(76);
  readonly depth = input(22);
  readonly seamColor = input("#c5f7db");

  private readonly size = signal({ width: 380, height: 252 });
  protected readonly clip = computed(() => `path("${this.outline(0)}")`);
  protected readonly seam = computed(() => this.outline(9.5));

  ngAfterViewInit(): void {
    if (typeof ResizeObserver === "undefined") return;
    this.observer = new ResizeObserver(() => this.size.set({ width: this.element.offsetWidth, height: this.element.offsetHeight }));
    this.observer.observe(this.element);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  private outline(inset: number): string {
    const { width, height } = this.size();
    const half = Math.min(this.notch(), width / 2 - 50);
    const depth = this.depth();
    const flat = width / 2 - half - 18 - inset;
    const top = 18 - inset / 6;
    const bottom = 30 - inset / 3;
    const down = height - inset * 2 - top - bottom;

    return [
      `M${inset} ${inset + top}q0-${top} ${top}-${top}h${flat + 18 - top}`,
      `c${half * 0.4} 0 ${half * 0.4} ${depth} ${half} ${depth}`,
      `c${half * 0.6} 0 ${half * 0.6} ${-depth} ${half} ${-depth}`,
      `h${flat + 18 - top}q${top} 0 ${top} ${top}v${down}`,
      `q0 ${bottom} ${-bottom} ${bottom}h${-(width - inset * 2 - bottom * 2)}q${-bottom} 0 ${-bottom} ${-bottom}z`,
    ].join("");
  }
}
