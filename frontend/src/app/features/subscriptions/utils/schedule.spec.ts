import { chargeDays, chargeWindow, monthlyAmount, windowTitle } from "./schedule";

const year = chargeWindow(new Date(2027, 0, 1));
const charged = (days: (number | null)[]): string => days.map((day) => day ?? "-").join(" ");

describe("cobranças do rolo", () => {
  it("fura só os meses do ciclo", () => {
    expect(charged(chargeDays("2027-01-12", "QUARTERLY", year))).toBe("12 - - 12 - - 12 - - 12 - -");
    expect(charged(chargeDays("2027-02-10", "SEMIANNUAL", year))).toBe("- 10 - - - - - 10 - - - -");
  });

  it("no fim do mês, segue a mesma conta da API", () => {
    expect(chargeDays("2027-01-31", "MONTHLY", year).slice(0, 3)).toEqual([31, 28, 28]);
  });

  it("divide cada ciclo pelo número de meses", () => {
    expect(monthlyAmount("180", "SEMIANNUAL")).toBe(30);
    expect(monthlyAmount("96", "ANNUAL")).toBe(8);
  });

  it("nomeia a janela pelo ano quando ela cabe em um só", () => {
    expect(windowTitle(year)).toBe("em 2027");
    expect(windowTitle(chargeWindow(new Date(2027, 5, 1)))).toBe("em 12 meses");
  });
});
