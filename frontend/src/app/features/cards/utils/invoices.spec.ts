import { CardInvoice } from "../../../core/models/card.model";
import { currentInvoice, startOfToday } from "./invoices";
import { toDateInput } from "../../../shared/utils/finance";

const invoice = (id: string, days: number, status: CardInvoice["status"]): CardInvoice => {
  const due = startOfToday();
  due.setDate(due.getDate() + days);
  return { id, status, dueDate: `${toDateInput(due)}T12:00:00Z` } as CardInvoice;
};

describe("currentInvoice", () => {
  it("mostra a próxima a vencer e ignora as pagas", () => {
    expect(currentInvoice([invoice("futura", 40, "OPEN"), invoice("paga", 2, "PAID"), invoice("proxima", 10, "OPEN")])?.id).toBe("proxima");
  });

  it("sem nenhuma a vencer, mostra a atrasada mais recente", () => {
    expect(currentInvoice([invoice("antiga", -60, "OVERDUE"), invoice("recente", -3, "OVERDUE")])?.id).toBe("recente");
    expect(currentInvoice([invoice("paga", -3, "PAID")])).toBeNull();
  });
});
