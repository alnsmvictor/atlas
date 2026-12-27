import { Injector, afterNextRender } from "@angular/core";
import { EASE_OUT, MotionService } from "./motion";

const items = (container: HTMLElement): Map<string, HTMLElement> =>
  new Map([...container.querySelectorAll<HTMLElement>("[data-flip]")].map((item) => [item.dataset["flip"]!, item]));

/** Quem sai some, quem fica se reorganiza e quem chega aparece. Use em volta da mudança de dados. */
export function flipList(container: HTMLElement | undefined, motion: MotionService, injector: Injector, change: () => void): void {
  if (!container || motion.reduced) {
    change();
    return;
  }

  const height = window.innerHeight;
  const before = new Map(
    [...items(container)].map(([key, element]) => [key, { element, box: element.getBoundingClientRect() }]),
  );
  const origin = container.getBoundingClientRect();
  change();

  afterNextRender(
    () => {
      if (!container.isConnected) return;
      const after = items(container);

      for (const [key, element] of after) {
        const box = element.getBoundingClientRect();
        const old = before.get(key)?.box;
        if (box.top > height && (!old || old.top > height)) continue;

        if (!old) element.animate([{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: EASE_OUT });
        else if (Math.abs(old.top - box.top) > 1) element.animate([{ transform: `translateY(${old.top - box.top}px)` }, { transform: "none" }], { duration: 220, easing: EASE_OUT });
      }

      for (const [key, { element, box }] of before) {
        if (after.has(key) || box.top > height || box.bottom < 0) continue;
        const ghost = element.cloneNode(true) as HTMLElement;
        ghost.removeAttribute("data-flip");
        ghost.setAttribute("aria-hidden", "true");
        ghost.inert = true;
        Object.assign(ghost.style, { position: "absolute", top: `${box.top - origin.top}px`, left: `${box.left - origin.left}px`, width: `${box.width}px`, pointerEvents: "none" });
        container.append(ghost);
        ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: EASE_OUT, fill: "forwards" }).finished.finally(() => ghost.remove());
      }
    },
    { injector },
  );
}
