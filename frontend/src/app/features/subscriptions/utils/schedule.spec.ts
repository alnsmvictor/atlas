import { chargeDays, chargeWindow, monthlyAmount, resumeDate, windowTitle } from "./schedule";

const year = chargeWindow(new Date(2027, 0, 1));
const charged = (days: (number | null)[]): string => days.map((day) => day ?? "-").join(" ");

describe("cobranças do rolo", () => {
  it("fura só os meses do ciclo", () => {
    expect(charged(chargeDays("2027-01-12", "QUARTERLY", year))).toBe("12 - - 12 - - 12 - - 12 - -");
    expect(charged(chargeDays("2027-02-10", "SEMIANNUAL", year))).toBe("- 10 - - - - - 10 - - - -");
  });

  it("no fim do mês, segue a mesma conta da API", () => {
    expect(chargeDays("2027-01-31", "MONTHLY", year).slice(0, 4)).toEqual([31, 28, 31, 30]);
    expect(chargeDays("2027-02-28", "MONTHLY", year, 31).slice(1, 4)).toEqual([28, 31, 30]);
  });

  it("retoma no próximo vencimento, sem cobrar o tempo parado", () => {
    const today = new Date(2027, 3, 10);
    expect(resumeDate("2026-12-28", "MONTHLY", 28, today)).toBe("2027-04-28");
    expect(resumeDate("2027-02-28", "MONTHLY", 31, today)).toBe("2027-04-30");
    expect(resumeDate("2027-04-10", "MONTHLY", null, today)).toBe("2027-04-10");
    expect(resumeDate("2027-06-01", "MONTHLY", null, today)).toBe("2027-06-01");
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
