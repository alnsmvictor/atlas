import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { accountsService } from "../src/modules/accounts/accounts.service";
import { cardsService } from "../src/modules/cards/cards.service";
import { subscriptionsService } from "../src/modules/subscriptions/subscriptions.service";
import { prisma } from "../src/shared/database/prisma";
import { createSpace, day } from "./helpers";

type Space = Awaited<ReturnType<typeof createSpace>>;
type Data = Parameters<typeof subscriptionsService.create>[1];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: day("2026-12-27") });
});
afterEach(() => {
  vi.useRealTimers();
});

const music = (space: Space, data: Partial<Data> = {}): Data => ({
  name: "Música", amount: 20, billingCycle: "MONTHLY", nextBillingDate: day("2026-12-20"), accountId: space.account.id, ...data,
});
const dayOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const chargeDays = async (space: Space) =>
  (await prisma.transaction.findMany({ where: { workspaceId: space.id }, orderBy: { transactionDate: "asc" } })).map((item) => dayOf(item.transactionDate));
const list = async (space: Space) =>
  (await subscriptionsService.findAll(space.id)).map((item) => ({ status: item.status, next: dayOf(item.nextBillingDate), billingDay: item.billingDay }));

describe("cobranças", () => {
  it("lança uma vez só quando várias telas abrem juntas", async () => {
    const space = await createSpace();
    await subscriptionsService.create(space.id, music(space));

    await Promise.all([1, 2, 3].map(() => subscriptionsService.findAll(space.id)));

    expect(await chargeDays(space)).toEqual(["2026-12-20"]);
    expect(await space.balance()).toBe(4980);
  });

  it("volta ao dia 31 depois dos meses mais curtos", async () => {
    const space = await createSpace();
    await subscriptionsService.create(space.id, music(space, { nextBillingDate: day("2026-08-31") }));

    expect(await list(space)).toEqual([{ status: "ACTIVE", next: "2026-12-31", billingDay: 31 }]);
    expect(await chargeDays(space)).toEqual(["2026-08-31", "2026-09-30", "2026-10-31", "2026-11-30"]);
  });

  it("guarda o dia original ao editar, e troca quando a data muda", async () => {
    const space = await createSpace();
    const { id } = await subscriptionsService.create(space.id, music(space, { nextBillingDate: day("2026-11-30") }));
    await prisma.subscription.update({ where: { id }, data: { billingDay: 31, nextBillingDate: day("2027-02-28") } });

    const same = await subscriptionsService.update(id, space.id, { ...music(space, { nextBillingDate: day("2027-02-28") }), status: "ACTIVE" });
    expect(same.billingDay).toBe(31);
    const other = await subscriptionsService.update(id, space.id, { ...music(space, { nextBillingDate: day("2027-02-10") }), status: "ACTIVE" });
    expect(other.billingDay).toBe(10);
  });

  it("não cobra o tempo em que ficou pausada", async () => {
    const space = await createSpace();
    const data = music(space, { nextBillingDate: day("2026-12-28") });
    const { id } = await subscriptionsService.create(space.id, data);
    await subscriptionsService.update(id, space.id, { ...data, status: "PAUSED" });
    vi.setSystemTime(day("2027-04-10"));

    await subscriptionsService.update(id, space.id, { ...data, status: "ACTIVE" });

    expect(await list(space)).toEqual([{ status: "ACTIVE", next: "2027-04-28", billingDay: 28 }]);
    expect(await space.balance()).toBe(5000);
  });

  it("cobra no próprio dia quando volta no dia do vencimento", async () => {
    const space = await createSpace();
    const data = music(space, { nextBillingDate: day("2026-10-27") });
    const { id } = await subscriptionsService.create(space.id, data);
    await prisma.subscription.update({ where: { id }, data: { status: "PAUSED" } });

    await subscriptionsService.update(id, space.id, { ...data, status: "ACTIVE" });

    expect((await list(space))[0].next).toBe("2027-01-27");
    expect(await chargeDays(space)).toEqual(["2026-12-27"]);
  });
});

describe("conta ou cartão que não serve mais", () => {
  it("excluir a conta pausa as assinaturas dela, sem cobrar", async () => {
    const space = await createSpace();
    await subscriptionsService.create(space.id, music(space, { nextBillingDate: day("2026-12-28") }));
    await accountsService.delete(space.account.id, space.id);
    vi.setSystemTime(day("2027-02-01"));

    expect((await list(space))[0].status).toBe("PAUSED");
    expect(await chargeDays(space)).toEqual([]);
  });

  it("cartão excluído ou bloqueado também pausa", async () => {
    const space = await createSpace();
    const [removed, blocked] = [await space.card(20, 5, "Roxo"), await space.card(20, 5, "Azul")];
    await subscriptionsService.create(space.id, music(space, { accountId: undefined, cardId: removed.id }));
    await subscriptionsService.create(space.id, music(space, { accountId: undefined, cardId: blocked.id }));
    await cardsService.delete(removed.id, space.id);
    await prisma.card.update({ where: { id: blocked.id }, data: { status: "BLOCKED" } });

    expect((await list(space)).map((item) => item.status)).toEqual(["PAUSED", "PAUSED"]);
    expect(await chargeDays(space)).toEqual([]);
  });
});

it("excluir uma assinatura já cobrada mantém as cobranças em Transações", async () => {
  const space = await createSpace();
  const { id } = await subscriptionsService.create(space.id, music(space));
  await subscriptionsService.findAll(space.id);

  await subscriptionsService.delete(id, space.id);

  expect(await list(space)).toEqual([]);
  expect(await chargeDays(space)).toEqual(["2026-12-20"]);
  expect(await space.balance()).toBe(4980);
});

describe("horário de Brasília", () => {
  it("às 22h30 ainda é o mesmo dia", async () => {
    vi.setSystemTime(new Date("2027-01-06T01:30:00Z"));
    const space = await createSpace();
    const card = await space.card(20, 5);
    await space.buy(card.id, 100, "2026-12-10");
    await subscriptionsService.create(space.id, music(space, { nextBillingDate: day("2027-01-06") }));

    expect(await space.invoices(card.id)).toMatchObject([{ status: "CLOSED" }]);
    expect((await cardsService.findAll(space.id))[0].currentInvoice).toMatchObject({ status: "CLOSED" });
    await subscriptionsService.findAll(space.id);
    expect(await space.balance()).toBe(5000);

    await accountsService.update(space.account.id, space.id, { name: "Conta", type: "CHECKING", currency: "BRL", initialBalance: 0, currentBalance: 4000 });
    await space.pay((await space.invoices(card.id))[0].id);
    expect(await chargeDays(space)).toEqual(["2026-12-10", "2027-01-05", "2027-01-05"]);
  });

  it("depois da meia-noite, cobra e marca o atraso", async () => {
    vi.setSystemTime(new Date("2027-01-06T03:30:00Z"));
    const space = await createSpace();
    const card = await space.card(20, 5);
    await space.buy(card.id, 100, "2026-12-10");
    await subscriptionsService.create(space.id, music(space, { nextBillingDate: day("2027-01-06") }));
    await subscriptionsService.findAll(space.id);

    expect(await space.invoices(card.id)).toMatchObject([{ status: "OVERDUE" }]);
    expect(await space.balance()).toBe(4980);
  });
});
