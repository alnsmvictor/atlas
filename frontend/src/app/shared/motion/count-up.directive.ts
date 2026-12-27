import { Directive, ElementRef, OnDestroy, effect, inject, input, untracked } from "@angular/core";
import { MotionService } from "./motion";

/** O número corre do valor antigo ao novo: <strong [appCountUp]="total()" [countFormat]="money"></strong> */
@Directive({
  selector: "[appCountUp]",
  standalone: true,
  host: { style: "font-variant-numeric: tabular-nums" },
})
export class CountUpDirective implements OnDestroy {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly motion = inject(MotionService);

  readonly appCountUp = input.required<number>();
  readonly countFormat = input.required<(value: number) => string>();
  /** Na primeira visita o número parte do zero; nas outras já aparece pronto. */
  readonly countFromZero = input(false);
  readonly countDuration = input(500);

  private shown: number | null = null;
  private frame = 0;

  constructor() {
    effect(() => {
      const target = this.appCountUp();
      const format = this.countFormat();
      untracked(() => this.run(target, format));
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
  }

  private run(target: number, format: (value: number) => string): void {
    cancelAnimationFrame(this.frame);
    const from = this.shown ?? (this.countFromZero() ? 0 : target);

    if (from === target || this.motion.reduced) {
      this.show(target, format);
      return;
    }

    const start = performance.now();
    const step = (now: number): void => {
      const progress = Math.min(1, Math.max(0, now - start) / this.countDuration());
      const eased = 1 - (1 - progress) ** 3;
      this.show(progress === 1 ? target : from + (target - from) * eased, format);
      if (progress < 1) this.frame = requestAnimationFrame(step);
    };
    this.show(from, format);
    this.frame = requestAnimationFrame(step);
  }

  private show(value: number, format: (value: number) => string): void {
    this.shown = value;
    this.element.textContent = format(value);
  }
}
