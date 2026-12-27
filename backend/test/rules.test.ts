import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { accountsService } from "../src/modules/accounts/accounts.service";
import { updateAccountSchema } from "../src/modules/accounts/accounts.schemas";
import { cardsService } from "../src/modules/cards/cards.service";
import { categoriesService } from "../src/modules/categories/categories.service";
import { dashboardService } from "../src/modules/dashboard/dashboard.service";
import { dueService } from "../src/modules/due/due.service";
import { goalsService } from "../src/modules/goals/goals.service";
import { updateGoalSchema } from "../src/modules/goals/goals.schemas";
import { contributionSchema } from "../src/modules/investments/investments.schemas";
import { subscriptionsService } from "../src/modules/subscriptions/subscriptions.service";
import { createTransactionSchema } from "../src/modules/transactions/transactions.schemas";
import { transactionsService } from "../src/modules/transactions/transactions.service";
import { prisma } from "../src/shared/database/prisma";
import { createSpace, day } from "./helpers";

type Space = Awaited<ReturnType<typeof createSpace>>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: day("2026-12-27") });
});
afterEach(() => {
  vi.useRealTimers();
});

const category = (space: Space, name: string, type: "INCOME" | "EXPENSE" | "TRANSFER") => categoriesService.create(space.id, { name, type });
const income = (space: Space, amount: number, date: string) => ({
  type: "INCOME" as const, description: "Salário", amount, destinationAccountId: space.account.id, transactionDate: day(date),
});

describe("lançamento com data futura", () => {
  it("fica previsto e só entra no saldo quando o dia chega, uma vez", async () => {
    const space = await createSpace(100);
    const created = await transactionsService.create(space.id, income(space, 50, "2026-12-30"));
    await dueService.run(space.id);
    expect(created.status).toBe("PENDING");
    expect(await space.balance()).toBe(100);

    vi.setSystemTime(day("2026-12-30"));
    await Promise.all([1, 2, 3].map(() => dueService.run(space.id)));

    expect(await space.balance()).toBe(150);
    expect((await transactionsService.findAll(space.id))[0].status).toBe("PAID");
  });

  it("editar e excluir respeitam o que já entrou no saldo", async () => {
    const space = await createSpace(100);
    const { id } = await transactionsService.create(space.id, income(space, 50, "2026-12-30"));

    await transactionsService.update(id, space.id, income(space, 60, "2026-12-31"));
    expect(await space.balance()).toBe(100);
    await transactionsService.update(id, space.id, income(space, 60, "2026-12-26"));
    expect(await space.balance()).toBe(160);
    await transactionsService.update(id, space.id, income(space, 60, "2026-12-31"));
    expect(await space.balance()).toBe(100);
    await transactionsService.delete(id, space.id);
    expect(await space.balance()).toBe(100);
  });

  it("excluir duas vezes ao mesmo tempo devolve o valor uma vez", async () => {
    const space = await createSpace(100);
    const { id } = await transactionsService.create(space.id, income(space, 50, "2026-12-26"));
    const results = await Promise.allSettled([1, 2].map(() => transactionsService.delete(id, space.id)));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await space.balance()).toBe(100);
  });

  it("no Dashboard conta como previsto, não como realizado", async () => {
    const space = await createSpace();
    const spend = (amount: number, date: string) =>
      transactionsService.create(space.id, { type: "EXPENSE", description: "Aluguel", amount, sourceAccountId: space.account.id, transactionDate: day(date) });
    await spend(30, "2026-12-10");
    await spend(70, "2026-12-30");

    const { expenseSummary, expensesByCategory, predictedExpensesByCategory } = await dashboardService.overview(space.id, { month: "2026-12" });
    expect(expenseSummary).toEqual({ realized: 30, predicted: 100 });
    expect([expensesByCategory[0].amount, predictedExpensesByCategory[0].amount]).toEqual([30, 100]);
  });

  it("aporte e resgate não aceitam data futura", () => {
    expect(contributionSchema.safeParse({ amount: 1, referenceDate: "2026-12-27" }).success).toBe(true);
    expect(contributionSchema.safeParse({ amount: 1, referenceDate: "2026-12-28" }).success).toBe(false);
  });
});

it("o gráfico mensal soma as faturas no mês do vencimento", async () => {
  const space = await createSpace();
  const card = await space.card();
  await space.buy(card.id, 300, "2026-11-10");
  await transactionsService.create(space.id, income(space, 1000, "2026-12-05"));

  const { monthlyCashFlow, summary } = await dashboardService.overview(space.id, { month: "2026-12" });
  expect(monthlyCashFlow).toEqual([{ month: "2026-12", income: 1000, expense: 300 }]);
  expect(summary.expense).toBe(300);
});

describe("lançamentos inválidos", () => {
  it("recusa transferência para a mesma conta e categoria de outro tipo", async () => {
    const space = await createSpace();
    const salary = await category(space, "Salário", "INCOME");
    const base = { description: "Teste", amount: 10, transactionDate: day("2026-12-10"), sourceAccountId: space.account.id };

    await expect(transactionsService.create(space.id, { ...base, type: "TRANSFER", destinationAccountId: space.account.id })).rejects.toThrow("contas diferentes");
    await expect(transactionsService.create(space.id, { ...base, type: "EXPENSE", categoryId: salary.id })).rejects.toThrow("outro tipo");
  });

  it("arredonda para centavos e recusa o que vira zero", () => {
    const parse = (amount: number) => createTransactionSchema.safeParse({ type: "EXPENSE", amount, description: "Teste", transactionDate: "2026-12-10" });
    expect(parse(10.456).data?.amount).toBe(10.46);
    expect(parse(0.001).success).toBe(false);
  });

  it("não troca o tipo de uma categoria em uso", async () => {
    const space = await createSpace();
    const [used, free] = [await category(space, "Mercado", "EXPENSE"), await category(space, "Outros", "EXPENSE")];
    await transactionsService.create(space.id, { type: "EXPENSE", description: "Teste", amount: 10, transactionDate: day("2026-12-10"), sourceAccountId: space.account.id, categoryId: used.id });

    await expect(categoriesService.update(used.id, space.id, { name: "Mercado", type: "INCOME" })).rejects.toThrow("em uso");
    await categoriesService.update(used.id, space.id, { name: "Feira", type: "EXPENSE" });
    expect((await categoriesService.update(free.id, space.id, { name: "Outros", type: "INCOME" })).type).toBe("INCOME");
  });
});

it("esvazia os campos opcionais que não vieram", async () => {
  const space = await createSpace();
  const kind = await category(space, "Lazer", "EXPENSE");
  const goal = await goalsService.create(space.id, { name: "Viagem", description: "Praia", targetAmount: 100, currentAmount: 0, dueDate: day("2027-05-10") });
  const subscriptionData = { name: "Música", amount: 10, billingCycle: "MONTHLY" as const, nextBillingDate: day("2027-01-10"), accountId: space.account.id };
  const subscription = await subscriptionsService.create(space.id, { ...subscriptionData, categoryId: kind.id, description: "Plano família" });
  const cardData = { name: "Roxo", brand: "VISA" as const, limit: 100, closingDay: 1, dueDay: 10 };
  const card = await cardsService.create(space.id, { ...cardData, accountId: space.account.id, institution: "Nu" });
  await prisma.account.update({ where: { id: space.account.id }, data: { institution: "Nu", description: "Principal" } });

  expect(await goalsService.update(goal.id, space.id, updateGoalSchema.parse({ name: "Viagem", targetAmount: 100, currentAmount: 0, status: "ACTIVE", dueDate: null }))).toMatchObject({ dueDate: null, description: null });
  expect(await subscriptionsService.update(subscription.id, space.id, { ...subscriptionData, status: "ACTIVE" })).toMatchObject({ categoryId: null, description: null });
  expect(await cardsService.update(card.id, space.id, { ...cardData, status: "ACTIVE" })).toMatchObject({ accountId: null, institution: null });
  expect(await accountsService.update(space.account.id, space.id, updateAccountSchema.parse({ name: "Conta", type: "CHECKING" }))).toMatchObject({ institution: null, description: null });
});

it("conclui a meta que chega ao valor, sem mexer na cancelada", async () => {
  const space = await createSpace();
  const data = { name: "Viagem", targetAmount: 100, currentAmount: 20 };
  const goal = await goalsService.create(space.id, data);
  expect(goal).toMatchObject({ status: "ACTIVE", progress: 20 });

  const save = async (currentAmount: number, status: "ACTIVE" | "CANCELED") => (await goalsService.update(goal.id, space.id, { ...data, currentAmount, status })).status;
  expect(await save(100, "CANCELED")).toBe("CANCELED");
  expect(await save(100, "ACTIVE")).toBe("COMPLETED");
  expect(await save(50, "ACTIVE")).toBe("ACTIVE");
});
