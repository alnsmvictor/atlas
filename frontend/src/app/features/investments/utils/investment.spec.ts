import { describe, expect, it } from "vitest";
import { Investment, InvestmentContribution } from "../../../core/models/investment.model";
import { NARROW_PLAN, PackPlan, WIDE_PLAN, caliperScale, caliperTicks, indexName, investmentVisual, pack, radiusOf, ringsOf, signedPercent, trunk } from "./investment";

const entry = (id: string, amount: number, day: string, type = "CONTRIBUTION") => ({ id, amount: String(amount), referenceDate: `${day}T12:00:00Z`, createdAt: "", type }) as InvestmentContribution;
const portfolio = [[11250, 10000], [9630, 9000], [4770, 4500], [3640, 3500], [2260, 2500], [950, 800]].map(([current, invested]) => ({ current, invested }));

const touches = (items: typeof portfolio, plan: PackPlan): boolean => {
  const discs = pack(items, plan);
  return discs.some((a, i) => discs.some((b, j) => j > i && Math.hypot(a.x - b.x, a.y - b.y) < radiusOf(a) + radiusOf(b) + 4)) || discs.some((disc) => disc.x - radiusOf(disc) < plan.box.left - 1 || disc.x + radiusOf(disc) > plan.box.right + 1);
};

describe("investimentos", () => {
  it("mantém a carteira de referência exatamente no lugar", () => {
    const discs = pack(portfolio, WIDE_PLAN);
    expect(discs.map(({ x, y }) => [x, y])).toEqual(WIDE_PLAN.slots.slice(0, 6));
    expect(discs[0].size).toBeCloseTo(339.4, 0);
    expect(discs[4].before).toBeCloseTo(166, 0);
  });

  it("nunca deixa uma fatia em cima da outra", () => {
    const cases = [[1], [5000, 5000], [9e5, 10, 10], Array(6).fill(700), Array(12).fill(1000), [50000, 40000, 30000, 20000, 10000, 9000, 8000, 7000, 500, 20, 5, 1]];
    for (const values of cases) {
      const items = values.map((current: number, index: number) => ({ current, invested: index % 2 ? current * 1.3 : current * 0.9 }));
      expect(touches(items, WIDE_PLAN)).toBe(false);
      expect(touches(items, NARROW_PLAN)).toBe(false);
    }
  });

  it("junta os aportes mais antigos no miolo", () => {
    const investment = { investedAmount: "1000", investmentDate: "2026-01-01" } as Investment;
    const history = [entry("d", 400, "2026-04-01"), entry("a", 100, "2026-01-01"), entry("w", 50, "2026-05-01", "WITHDRAWAL"), entry("c", 300, "2026-03-01"), entry("b", 200, "2026-02-01")];
    expect(ringsOf(investment, history).map(({ label, amount }) => [label, amount])).toEqual([["2 primeiros aportes", 300], ["Aporte de 01/03/2026", 300], ["Aporte de 01/04/2026", 400]]);
    expect(ringsOf(investment, []).map((ring) => ring.amount)).toEqual([1000]);
  });

  it("desenha os anéis pela área", () => {
    const rings = [{ key: "a", label: "", amount: 5000, color: "" }, { key: "b", label: "", amount: 4000, color: "" }];
    expect(trunk(9630, 9000, rings, 204).map((circle) => Math.round(circle.radius))).toEqual([204, 197, 147]);
    expect(trunk(4500, 9000, rings, 204).map((circle) => Math.round(circle.radius))).toEqual([204, 152]);
  });

  it("marca a régua", () => {
    expect(caliperTicks(caliperScale(4320)).filter((tick) => tick.label).map((tick) => tick.label)).toEqual(["0", "1 mil", "2 mil", "3 mil", "4 mil", "6 mil", "8 mil"]);
    expect(caliperTicks(caliperScale(2_000_000)).some((tick) => tick.label === "1 mi")).toBe(true);
  });

  it("escreve taxas e respeita a escolha de cor", () => {
    expect(indexName({ indexType: "IPCA", indexPercent: "6" })).toBe("IPCA + 6%");
    expect(indexName({ indexType: "CDI", indexPercent: "102" })).toBe("102% CDI");
    expect(signedPercent(-0.001)).toBe("0,00%");
    expect(investmentVisual({ type: "TREASURY", color: "#22C55E", icon: "monitoring" }).icon).toBe("bank-fill");
    expect(investmentVisual({ type: "TREASURY", color: "#22c55e", icon: "monitoring" })).toMatchObject({ icon: "chart-line-up-fill", color: "#22c55e" });
  });
});
