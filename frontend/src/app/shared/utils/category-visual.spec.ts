import { getCategoryVisual, markAsChosen, stampChoice } from "./category-visual";

describe("getCategoryVisual", () => {
  it("usa o nome quando a categoria ficou com o visual padrão antigo", () => {
    expect(getCategoryVisual({ name: "Mercado", icon: "category", color: "#22C55E" }).icon).toBe("shopping-cart-fill");
  });

  it("respeita o ícone e a cor escolhidos no carimbo", () => {
    const visual = getCategoryVisual({ name: "Mercado", icon: "flight", color: "#8b5cf6" });
    expect(visual).toEqual({ icon: "airplane-fill", color: "#8b5cf6", background: "#8b5cf61f" });
  });

  it("respeita o padrão quando ele foi escolhido no carimbo novo", () => {
    const visual = getCategoryVisual({ name: "Mercado", icon: "category", color: markAsChosen("#22C55E") });
    expect(visual.icon).toBe("squares-four-fill");
  });

  it("abre a edição com o visual que já aparece nas telas", () => {
    expect(stampChoice(getCategoryVisual({ name: "Saúde", icon: "category", color: "#22C55E" }))).toEqual({ icon: "medical_services", color: "#d34a8c" });
  });
});
