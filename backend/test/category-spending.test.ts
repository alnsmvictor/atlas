import { expect, it } from "vitest";
import { categorySpendingService } from "../src/modules/category-spending/category-spending.service";
import { dashboardService } from "../src/modules/dashboard/dashboard.service";
import { transactionsService } from "../src/modules/transactions/transactions.service";
import { prisma } from "../src/shared/database/prisma";
import { createSpace, day } from "./helpers";

it("soma cada gasto na sua categoria, no mês da compra, pela conta ou pelo cartão", async () => {
  const space = await createSpace();
  const card = await space.card(5, 12);
  const savings = await prisma.account.create({ data: { workspaceId: space.id, name: "Poupança", type: "SAVINGS" } });
  const [market, essential, reserve, leisure] = await Promise.all(
    ["Mercado", "Essencial", "Reserva", "Lazer"].map((name) => prisma.category.create({ data: { workspaceId: space.id, name, type: "EXPENSE" } }))
  );
  const spend = (amount: number, categoryId?: string) =>
    transactionsService.create(space.id, { type: "EXPENSE", description: "Compra", amount, categoryId, sourceAccountId: space.account.id, transactionDate: day("2026-12-10") });
  const transfer = (amount: number, categoryId?: string) =>
    transactionsService.create(space.id, { type: "TRANSFER", description: "Guardar", amount, categoryId, sourceAccountId: space.account.id, destinationAccountId: savings.id, transactionDate: day("2026-12-10") });

  // Fecha dia 5: esta compra é da fatura de janeiro, mas o gasto foi em dezembro.
  const purchase = await space.buy(card.id, 300, "2026-12-10", 3, market.id);
  await spend(50, market.id);
  await spend(30, leisure.id);
  await space.buy(card.id, 20, "2026-12-11");
  await transfer(400);
  await transfer(100, reserve.id);

  const plan = (referenceMonth: number) =>
    categorySpendingService.create(space.id, {
      referenceMonth, referenceYear: 2026, baseAmount: 1000,
      categories: [market, essential, reserve].map(({ id }) => ({ categoryId: id, percentage: 30 })),
    });
  const december = await plan(12);
  const november = await plan(11);

  expect(december.plan.items.map((item) => item.spentAmount)).toEqual([350, 0, 100]);
  expect(december.summary.unplannedSpentAmount).toBe(50);
  expect(november.plan.items.map((item) => item.spentAmount)).toEqual([0, 0, 0]);

  // O Dashboard compara com os mesmos limites, então mostra os mesmos valores.
  const { predictedExpensesByCategory } = await dashboardService.overview(space.id, { month: "2026-12" });
  const shown = Object.fromEntries(predictedExpensesByCategory.map((item) => [item.categoryName, item.amount]));
  expect(shown).toEqual({ Mercado: 350, Reserva: 100, Lazer: 30, "Sem categoria": 20 });

  const details = await categorySpendingService.getCategoryDetails(december.plan.id, market.id, space.id);
  expect(details).toMatchObject({ spentAmount: 350, transactionCount: 2, averageTransactionAmount: 175, largestTransactionAmount: 300 });
  expect(details.transactions.map((item) => item.id)).toContain(purchase.id);
});
