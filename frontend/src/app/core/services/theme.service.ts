import { Injectable, computed, effect, signal } from "@angular/core";

export type ThemeChoice = "light" | "dark" | "system";

// As mesmas chaves do trecho em index.html, que pinta a página antes de o Angular carregar.
const KEY = "atlas_tema";
const PAGE_COLOR = { light: "#f1f4f3", dark: "#0a110e" };

function savedChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

/** O tema é deste aparelho. Sem escolha, acompanha o do sistema e muda junto com ele. */
@Injectable({ providedIn: "root" })
export class ThemeService {
  private readonly system = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
  private readonly isSystemDark = signal(this.system?.matches ?? false);

  readonly choice = signal<ThemeChoice>(savedChoice());
  readonly isDark = computed(() => (this.choice() === "system" ? this.isSystemDark() : this.choice() === "dark"));

  constructor() {
    this.system?.addEventListener("change", ({ matches }) => this.isSystemDark.set(matches));
    // Outra aba do Atlas trocou o tema.
    addEventListener("storage", ({ key }) => {
      if (key === KEY || key === null) this.choice.set(savedChoice());
    });
    effect(() => {
      const theme = this.isDark() ? "dark" : "light";
      document.documentElement.dataset["theme"] = theme;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", PAGE_COLOR[theme]);
    });
  }

  choose(choice: ThemeChoice): void {
    this.choice.set(choice);
    try {
      if (choice === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, choice);
    } catch {
      // Sem armazenamento, a escolha vale até fechar a página.
    }
  }

  toggle(): void {
    this.choose(this.isDark() ? "light" : "dark");
  }
}
