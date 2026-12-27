import { Card } from "../../core/models/card.model";
import { availableBalance, installmentAmount, invoiceDueDate, invoiceMonth, toDateInput } from "./finance";

const card = { closingDay: 28, dueDay: 5 } as Card;

describe("regras de fatura", () => {
  it("coloca a compra depois do fechamento na fatura seguinte", () => {
    expect(toDateInput(invoiceMonth(card, "2026-12-28"))).toBe("2026-12-01");
    expect(toDateInput(invoiceMonth(card, "2026-12-29"))).toBe("2027-01-01");
  });

  it("vence no mês seguinte quando o vencimento vem antes do fechamento", () => {
    expect(toDateInput(invoiceDueDate(card, invoiceMonth(card, "2026-12-10")))).toBe("2027-01-05");
    expect(toDateInput(invoiceDueDate({ closingDay: 10, dueDay: 17 } as Card, new Date(2027, 0, 1)))).toBe("2027-01-17");
  });

  it("reparte os centavos que sobram nas primeiras parcelas", () => {
    expect([0, 1, 2].map((index) => installmentAmount(100, 3, index))).toEqual([33.34, 33.33, 33.33]);
  });
});

describe("saldo em contas", () => {
  it("deixa contas de investimento de fora", () => {
    expect(availableBalance([{ type: "CHECKING", currentBalance: "6842.75" }, { type: "SAVINGS", currentBalance: "11800" }, { type: "INVESTMENT", currentBalance: "32500" }])).toBe(18642.75);
  });
});
