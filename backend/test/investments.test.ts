import { describe, expect, it } from "vitest";
import { investmentsService } from "../src/modules/investments/investments.service";
import { transactionsService } from "../src/modules/transactions/transactions.service";
import { prisma } from "../src/shared/database/prisma";
import { createSpace, day } from "./helpers";

type Space = Awaited<ReturnType<typeof createSpace>>;

const date = day("2026-12-10");
const create = (space: Space, investedAmount = 1000, movementAccountId?: string) =>
  investmentsService.create(space.id, { name: "CDB", type: "FIXED_INCOME", indexType: "NONE", investedAmount, investmentDate: date, movementAccountId });
const read = async (space: Space, id: string) => {
  const item = await investmentsService.findById(id, space.id);
  return { invested: Number(item.investedAmount), current: Number(item.currentAmount), rate: item.profitability, realized: item.realizedYield, status: item.status };
};
const movements = (space: Space) => prisma.transaction.findMany({ where: { workspaceId: space.id, kind: "INVESTMENT" }, orderBy: { createdAt: "asc" } });

describe("aporte e resgate na conta", () => {
  it("o dinheiro sai da conta e volta para ela", async () => {
    const space = await createSpace(1000);
    const { id } = await create(space, 600, space.account.id);
    expect(await space.balance()).toBe(400);

    await investmentsService.addContribution(id, space.id, { amount: 100, referenceDate: date, movementAccountId: space.account.id });
    expect(await space.balance()).toBe(300);

    await investmentsService.withdraw(id, space.id, { amount: 200, referenceDate: date, movementAccountId: space.account.id });
    expect(await space.balance()).toBe(500);
    expect(await read(space, id)).toMatchObject({ invested: 500, current: 500, rate: 0 });
    expect((await movements(space)).map((item) => item.description)).toEqual(["Aporte em CDB", "Aporte em CDB", "Resgate de CDB"]);
  });

  it("o que já estava investido não mexe em conta nenhuma", async () => {
    const space = await createSpace(1000);
    const { id } = await create(space);
    await investmentsService.withdraw(id, space.id, { amount: 200, referenceDate: date });

    expect(await space.balance()).toBe(1000);
    expect(await movements(space)).toHaveLength(0);
  });

  it("sem saldo, nada é gravado", async () => {
    const space = await createSpace(50);
    await expect(create(space, 100, space.account.id)).rejects.toThrow("Saldo insuficiente em Conta");
    expect(await investmentsService.findAll(space.id)).toHaveLength(0);
    expect(await space.balance()).toBe(50);
  });
});

describe("resgate", () => {
  it("não vira prejuízo e guarda o lucro que saiu", async () => {
    const space = await createSpace();
    const { id } = await create(space);
    await investmentsService.updateValue(id, space.id, { currentAmount: 1200 });

    await investmentsService.withdraw(id, space.id, { amount: 300, referenceDate: date });
    expect(await read(space, id)).toEqual({ invested: 750, current: 900, rate: 20, realized: 50, status: "ACTIVE" });

    await investmentsService.withdraw(id, space.id, { amount: 900, referenceDate: date });
    expect(await read(space, id)).toEqual({ invested: 0, current: 0, rate: 0, realized: 200, status: "REDEEMED" });
  });

  it("um aporte novo reabre o que estava resgatado, mas não o encerrado", async () => {
    const space = await createSpace();
    const { id } = await create(space);
    await investmentsService.withdraw(id, space.id, { amount: 1000, referenceDate: date });
    await investmentsService.addContribution(id, space.id, { amount: 10, referenceDate: date });
    expect(await read(space, id)).toMatchObject({ invested: 10, current: 10, status: "ACTIVE" });

    await prisma.investment.update({ where: { id }, data: { status: "CLOSED" } });
    await expect(investmentsService.addContribution(id, space.id, { amount: 10, referenceDate: date })).rejects.toThrow("encerrado");
  });
});

describe("desfazer em Transações", () => {
  it("volta a conta e o investimento ao que eram", async () => {
    const space = await createSpace(1000);
    const { id } = await create(space, 600, space.account.id);
    await investmentsService.updateValue(id, space.id, { currentAmount: 900 });
    await investmentsService.withdraw(id, space.id, { amount: 900, referenceDate: date, movementAccountId: space.account.id });
    const [contribution, withdrawal] = await movements(space);

    await expect(transactionsService.delete(contribution.id, space.id)).rejects.toThrow("Desfaça o resgate antes");
    expect(await space.balance()).toBe(1300);

    await transactionsService.delete(withdrawal.id, space.id);
    expect(await space.balance()).toBe(400);
    expect(await read(space, id)).toEqual({ invested: 600, current: 900, rate: 50, realized: 0, status: "ACTIVE" });

    await transactionsService.delete(contribution.id, space.id);
    expect(await space.balance()).toBe(1000);
    expect(await read(space, id)).toMatchObject({ invested: 0, current: 300 });
  });

  it("depois de excluir o investimento, ainda devolve o dinheiro à conta", async () => {
    const space = await createSpace(1000);
    const { id } = await create(space, 600, space.account.id);
    await investmentsService.delete(id, space.id);
    expect(await space.balance()).toBe(400);

    await transactionsService.delete((await movements(space))[0].id, space.id);
    expect(await space.balance()).toBe(1000);
  });
});
