import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardsService } from "../src/modules/cards/cards.service";
import { dashboardService } from "../src/modules/dashboard/dashboard.service";
import { subscriptionsService } from "../src/modules/subscriptions/subscriptions.service";
import { transactionsService } from "../src/modules/transactions/transactions.service";
import { prisma } from "../src/shared/database/prisma";
import { createSpace, day } from "./helpers";

const PAID_PURCHASE = /fatura já paga/;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: day("2026-12-27") });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("pagar fatura", () => {
  it("debita uma vez só, mesmo com pedidos repetidos", async () => {
    const space = await createSpace();
    const card = await space.card();
    await space.buy(card.id, 100, "2026-12-10");
    const [invoice] = await space.invoices(card.id);

    const results = await Promise.allSettled([space.pay(invoice.id), space.pay(invoice.id), space.pay(invoice.id)]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await space.balance()).toBe(4900);
    expect(await space.used(card.id)).toBe(0);
  });

  it("reabre a fatura paga antes do fechamento quando entra outra compra, e cobra só a diferença", async () => {
    const space = await createSpace();
    const card = await space.card(30, 10);
    await space.buy(card.id, 100, "2026-12-10");
    const [invoice] = await space.invoices(card.id);
    await space.pay(invoice.id);

    await space.buy(card.id, 80, "2026-12-27");
    expect(await space.invoices(card.id)).toMatchObject([{ status: "OPEN", total: 180, paid: 100 }]);
    expect(await space.used(card.id)).toBe(80);

    await space.pay(invoice.id);
    expect(await space.invoices(card.id)).toMatchObject([{ status: "PAID", total: 180, paid: 180 }]);
    expect(await space.balance()).toBe(4820);
    expect(await space.used(card.id)).toBe(0);
  });

  it("recusa conta sem saldo sem mudar nada", async () => {
    const space = await createSpace(50);
    const card = await space.card();
    await space.buy(card.id, 100, "2026-12-10");
    const [invoice] = await space.invoices(card.id);

    await expect(space.pay(invoice.id)).rejects.toThrow("Saldo insuficiente");
    expect(await space.balance()).toBe(50);
    expect(await space.used(card.id)).toBe(100);
  });

  it("devolve o dinheiro e reabre a fatura ao desfazer o pagamento", async () => {
    const space = await createSpace();
    const card = await space.card();
    const purchase = await space.buy(card.id, 100, "2026-12-10");
    const [invoice] = await space.invoices(card.id);
    await space.pay(invoice.id);
    const payment = await prisma.transaction.findFirstOrThrow({ where: { workspaceId: space.id, kind: "CARD_INVOICE_PAYMENT" } });

    await transactionsService.delete(payment.id, space.id);

    expect(await space.balance()).toBe(5000);
    expect(await space.used(card.id)).toBe(100);
    expect(await space.invoices(card.id)).toMatchObject([{ status: "CLOSED", total: 100, paid: 0 }]);
    // Sem o pagamento, a compra volta a poder ser excluída.
    await transactionsService.delete(purchase.id, space.id);
    expect(await space.used(card.id)).toBe(0);
  });
});

describe("mudar uma compra", () => {
  it("não deixa excluir compra de fatura paga", async () => {
    const space = await createSpace();
    const card = await space.card();
    const purchase = await space.buy(card.id, 100, "2026-12-10");
    await space.pay((await space.invoices(card.id))[0].id);

    await expect(transactionsService.delete(purchase.id, space.id)).rejects.toThrow(PAID_PURCHASE);
    expect(await space.invoices(card.id)).toMatchObject([{ status: "PAID", total: 100, paid: 100 }]);
    expect(await space.used(card.id)).toBe(0);
  });

  it("protege a parcelada que já tem parcela paga, mas deixa corrigir o texto", async () => {
    const space = await createSpace();
    const card = await space.card();
    const purchase = await space.buy(card.id, 300, "2026-12-10", 3);
    await space.pay((await space.invoices(card.id))[0].id);
    expect(await space.used(card.id)).toBe(200);
    const data = { type: "EXPENSE" as const, description: "Notebook", amount: 300, cardId: card.id, installmentsCount: 3, transactionDate: day("2026-12-10") };

    await expect(transactionsService.delete(purchase.id, space.id)).rejects.toThrow(PAID_PURCHASE);
    await expect(transactionsService.update(purchase.id, space.id, { ...data, amount: 150 })).rejects.toThrow(PAID_PURCHASE);

    const updated = await transactionsService.update(purchase.id, space.id, data);
    expect(updated).toMatchObject({ description: "Notebook", status: "PENDING", installmentsCount: 3 });
    expect((await space.invoices(card.id)).map((invoice) => invoice.status)).toEqual(["PAID", "OPEN", "OPEN"]);
    expect(await space.used(card.id)).toBe(200);
  });

  it("marca a parcelada como paga só depois da última parcela", async () => {
    const space = await createSpace();
    const card = await space.card();
    const purchase = await space.buy(card.id, 200, "2026-12-10", 2);
    const status = async () => (await prisma.transaction.findUniqueOrThrow({ where: { id: purchase.id } })).status;
    const [first, second] = await space.invoices(card.id);

    await space.pay(first.id);
    expect(await status()).toBe("PENDING");
    await space.pay(second.id);
    expect(await status()).toBe("PAID");
  });

  it("leva a compra de um cartão para o outro", async () => {
    const space = await createSpace();
    const [first, second] = [await space.card(20, 5, "Roxo"), await space.card(20, 5, "Azul")];
    const purchase = await space.buy(first.id, 100, "2026-12-10");

    await transactionsService.update(purchase.id, space.id, {
      type: "EXPENSE", description: "Compra", amount: 120, cardId: second.id, transactionDate: day("2026-12-10"),
    });

    expect(await space.used(first.id)).toBe(0);
    expect(await space.used(second.id)).toBe(120);
  });

  it("exclui a cobrança de uma assinatura e devolve o valor", async () => {
    const space = await createSpace();
    await subscriptionsService.create(space.id, { name: "Música", amount: 20, billingCycle: "MONTHLY", nextBillingDate: day("2026-12-20"), accountId: space.account.id });
    await subscriptionsService.findAll(space.id);
    expect(await space.balance()).toBe(4980);
    const charge = await prisma.transaction.findFirstOrThrow({ where: { workspaceId: space.id } });

    await transactionsService.delete(charge.id, space.id);
    await subscriptionsService.findAll(space.id);

    expect(await space.balance()).toBe(5000);
    expect(await prisma.transaction.count({ where: { workspaceId: space.id } })).toBe(0);
  });
});

describe("mês da fatura", () => {
  it.each([
    ["2027-01-31", "2/2027"],
    ["2027-01-28", "2/2027"],
    ["2027-01-25", "1/2027"],
    ["2026-12-31", "1/2027"],
  ])("compra de %s, com fechamento no dia 25, entra em %s", async (date, month) => {
    const space = await createSpace();
    const card = await space.card(25, 5);
    await space.buy(card.id, 100, date);
    expect(await space.invoices(card.id)).toMatchObject([{ month }]);
  });
});

describe("telas", () => {
  it("entrega a fatura fechada que ainda não foi paga", async () => {
    const space = await createSpace();
    const card = await space.card();
    await space.buy(card.id, 300, "2026-12-10");
    await space.buy(card.id, 50, "2026-12-22");

    const [listed] = await cardsService.findAll(space.id);

    expect(listed.currentInvoice).toMatchObject({ status: "CLOSED", referenceMonth: 12 });
    expect(listed.invoices).toHaveLength(2);
  });

  it("conta cada fatura uma vez, no mês do vencimento, com as parcelas nas categorias", async () => {
    const space = await createSpace();
    const card = await space.card();
    const category = await prisma.category.create({ data: { workspaceId: space.id, name: "Casa", type: "EXPENSE" } });
    await space.buy(card.id, 100, "2026-11-10");
    await space.buy(card.id, 300, "2026-12-10", 3, category.id);

    const totals: Record<string, number[]> = {};
    for (const month of ["2026-11", "2026-12", "2027-01", "2027-02", "2027-03"]) {
      const overview = await dashboardService.overview(space.id, { month });
      totals[month] = [overview.summary.expense, overview.predictedExpensesByCategory.reduce((sum, item) => sum + item.amount, 0)];
    }

    expect(totals).toEqual({ "2026-11": [0, 0], "2026-12": [100, 100], "2027-01": [100, 100], "2027-02": [100, 100], "2027-03": [100, 100] });
  });
});

describe("excluir cartão", () => {
  it("só depois de pagar as faturas", async () => {
    const space = await createSpace();
    const card = await space.card();
    await space.buy(card.id, 100, "2026-12-10");

    await expect(cardsService.delete(card.id, space.id)).rejects.toThrow(/100,00 a pagar/);
    await expect(
      cardsService.update(card.id, space.id, { name: "Cartão", brand: "VISA", limit: 5000, closingDay: 20, dueDay: 5, status: "INACTIVE" })
    ).rejects.toThrow(/a pagar/);

    await space.pay((await space.invoices(card.id))[0].id);
    await cardsService.delete(card.id, space.id);
    expect(await cardsService.findAll(space.id)).toHaveLength(0);
  });
});
