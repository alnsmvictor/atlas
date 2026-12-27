import { CategorySpendingOverview } from "../../../core/models/category-spending.model";
import { Transaction } from "../../../core/models/transaction.model";
import { buildDrawers, folderShares } from "./budget";

const overview = (spentAmount: number): CategorySpendingOverview =>
  ({ plan: { items: [{ id: "i", category: { id: "m", name: "Mercado", color: null, icon: null }, percentage: 10, limitAmount: 1000, spentAmount }] }, summary: null }) as unknown as CategorySpendingOverview;
const expense = (id: string, amount: number, extra: Partial<Transaction> = {}): Transaction =>
  ({ id, type: "EXPENSE", status: "PAID", kind: "STANDARD", amount: String(amount), categoryId: "m", description: id, transactionDate: "2026-12-10T12:00:00Z", ...extra }) as Transaction;

describe("gavetas", () => {
  it("empilha só as despesas do mês e da categoria", () => {
    const [drawer] = buildDrawers(overview(300), [expense("a", 200), expense("b", 100), expense("c", 50, { status: "CANCELED" }), expense("d", 70, { transactionDate: "2026-11-30T12:00:00Z" })], "2026-12");
    expect(drawer.folders.map((folder) => folder.id)).toEqual(["a", "b"]);
    expect(drawer.left).toBe(700);
  });

  it("junta em uma pasta o que a API somou além das transações", () => {
    const [drawer] = buildDrawers(overview(500), [expense("a", 200)], "2026-12");
    expect(drawer.folders[1]).toMatchObject({ title: "Faturas e reservas", amount: 300 });
  });

  it("aperta as pastas quando o gasto passa muito do limite", () => {
    const [drawer] = buildDrawers(overview(4000), [expense("a", 4000)], "2026-12");
    expect(folderShares(drawer)[0]).toBeCloseTo(1.25);
  });
});
