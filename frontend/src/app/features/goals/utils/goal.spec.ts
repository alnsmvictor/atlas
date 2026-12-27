import { floorsUntil, goalVisual, perMonth } from "./goal";

const today = new Date(2026, 11, 26);

describe("metas", () => {
  it("divide o que falta pelos meses até o prazo", () => {
    expect(perMonth(11800, 20000, new Date(2027, 11, 31), today)).toBeCloseTo(683.33, 2);
    expect(perMonth(2700, 6000, new Date(2027, 5, 30), today)).toBe(550);
  });

  it("não calcula por mês sem prazo, com prazo vencido ou com a meta batida", () => {
    expect(perMonth(0, 100, null, today)).toBeNull();
    expect(perMonth(0, 100, new Date(2026, 10, 1), today)).toBeNull();
    expect(perMonth(100, 100, new Date(2027, 5, 1), today)).toBeNull();
  });

  it("mostra um andar por mês até o prazo", () => {
    expect(floorsUntil(600, 2400, new Date(2027, 5, 30), today).map((floor) => `${floor.label} ${floor.amount}`)).toEqual(["jan 900", "fev 1200", "mar 1500", "abr 1800", "mai 2100"]);
  });

  it("em prazos longos, os andares não se encostam", () => {
    const levels = floorsUntil(0, 10000, new Date(2036, 11, 31), today).map((floor) => floor.level);
    expect(levels.length).toBeLessThan(12);
    levels.slice(1).forEach((level, index) => expect(level - levels[index]).toBeGreaterThan(0.08));
  });

  it("reconhece a meta pelo nome quando nada foi escolhido", () => {
    expect(goalVisual({ name: "Viagem", icon: "track_changes", color: "#22C55E" })).toMatchObject({ color: "#946500", image: "/images/meta-viagem.webp" });
    expect(goalVisual({ name: "Viagem", icon: "home", color: "#8b5cf6" }).icon).toBe("house-line-fill");
  });
});
