import { DOCUMENT, Injectable, inject } from "@angular/core";

export const EASE_OUT = "cubic-bezier(0.22, 0.8, 0.3, 1)";
export const EASE_OBJECT = "cubic-bezier(0.3, 0.75, 0.2, 1)";

@Injectable({ providedIn: "root" })
export class MotionService {
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly visited = new Set<string>();

  get reduced(): boolean {
    return this.window?.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
  }

  /** A entrada completa de uma tela roda só na primeira visita da sessão. */
  firstVisit(screen: string): boolean {
    const key = `atlas_visita_${screen}`;
    if (this.reduced || this.visited.has(key) || this.read(key)) return false;

    this.visited.add(key);
    this.write(key, "1");
    return true;
  }

  /** Anima com o ritmo do Atlas. Com movimento reduzido, vira um esmaecer curto. */
  play(element: Element | null | undefined, frames: Keyframe[], options: KeyframeAnimationOptions): Animation | null {
    if (!element?.animate) return null;
    if (this.reduced) return element.animate([{ opacity: 0 }, { opacity: 1 }], 120);
    return element.animate(frames, { easing: EASE_OUT, ...options });
  }

  read(key: string): string | null {
    try {
      return this.window?.sessionStorage.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  write(key: string, value: string | null): void {
    try {
      if (value === null) this.window?.sessionStorage.removeItem(key);
      else this.window?.sessionStorage.setItem(key, value);
    } catch {
      // Sem armazenamento, a animação só pode repetir; nada quebra.
    }
  }
}
