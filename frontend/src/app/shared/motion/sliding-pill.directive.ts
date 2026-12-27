import { AfterViewInit, Directive, ElementRef, OnDestroy, inject, input } from "@angular/core";

/**
 * Um único fundo que desliza até o item ativo.
 * O contêiner precisa de position: relative; a cor e o raio vêm de --pill-color e --pill-radius.
 */
@Directive({ selector: "[appSlidingPill]", standalone: true, host: { "data-pill": "" } })
export class SlidingPillDirective implements AfterViewInit, OnDestroy {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Seletor do item ativo. */
  readonly appSlidingPill = input.required<string>();

  private mutations?: MutationObserver;
  private sizes?: ResizeObserver;
  private frame = 0;

  ngAfterViewInit(): void {
    if (typeof ResizeObserver === "undefined") return;

    this.mutations = new MutationObserver(() => this.move());
    this.mutations.observe(this.element, { subtree: true, childList: true, attributeFilter: ["class", "aria-pressed"] });
    this.sizes = new ResizeObserver(() => this.move());
    this.sizes.observe(this.element);
    this.move();
  }

  ngOnDestroy(): void {
    this.mutations?.disconnect();
    this.sizes?.disconnect();
    cancelAnimationFrame(this.frame);
  }

  private move(): void {
    const active = this.element.querySelector<HTMLElement>(this.appSlidingPill());
    const { style } = this.element;

    if (!active || !active.offsetWidth) {
      style.setProperty("--pill-opacity", "0");
      this.element.dataset["pill"] = "";
      return;
    }

    let x = 0;
    let y = 0;
    for (let node: HTMLElement | null = active; node && node !== this.element; node = node.offsetParent as HTMLElement | null) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }

    style.setProperty("--pill-x", `${x}px`);
    style.setProperty("--pill-y", `${y}px`);
    style.setProperty("--pill-w", `${active.offsetWidth}px`);
    style.setProperty("--pill-h", `${active.offsetHeight}px`);
    style.setProperty("--pill-opacity", "1");

    // Na primeira vez o fundo já nasce no lugar; só depois passa a deslizar.
    if (this.element.dataset["pill"] !== "ready") {
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame(() => {
        this.frame = requestAnimationFrame(() => (this.element.dataset["pill"] = "ready"));
      });
    }
  }
}
