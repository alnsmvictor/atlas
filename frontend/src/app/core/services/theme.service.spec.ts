import { TestBed } from "@angular/core/testing";
import { ThemeService } from "./theme.service";

describe("tema", () => {
  let change: (event: { matches: boolean }) => void;
  const start = (isSystemDark: boolean) => {
    vi.stubGlobal("matchMedia", () => ({ matches: isSystemDark, addEventListener: (_: string, listener: typeof change) => (change = listener) }));
    const theme = TestBed.inject(ThemeService);
    TestBed.tick();
    return theme;
  };
  const shown = () => {
    TestBed.tick();
    return document.documentElement.dataset["theme"];
  };

  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("sem escolha, acompanha o aparelho, também quando ele muda", () => {
    const theme = start(true);
    expect(theme.choice()).toBe("system");
    expect(shown()).toBe("dark");
    change({ matches: false });
    expect(shown()).toBe("light");
  });

  it("a escolha fica guardada e vale mais que o aparelho", () => {
    const theme = start(false);
    theme.toggle();
    expect(shown()).toBe("dark");
    expect(localStorage.getItem("atlas_tema")).toBe("dark");
    change({ matches: false });
    expect(shown()).toBe("dark");

    theme.choose("system");
    expect(shown()).toBe("light");
    expect(localStorage.getItem("atlas_tema")).toBeNull();
  });

  it("um valor estranho guardado não quebra", () => {
    localStorage.setItem("atlas_tema", "roxo");
    expect(start(false).choice()).toBe("system");
  });
});
