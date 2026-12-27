import { expect, it } from "vitest";
import { categorySpendingService } from "../src/modules/category-spending/category-spending.service";
import { goalsService } from "../src/modules/goals/goals.service";
import { investmentsService } from "../src/modules/investments/investments.service";
import { subscriptionsService } from "../src/modules/subscriptions/subscriptions.service";
import { usersService } from "../src/modules/users/users.service";
import { prisma } from "../src/shared/database/prisma";
import { createSpace, day } from "./helpers";

it("exclui a conta com tudo que ela tem, sem tocar nas outras", async () => {
  const [space, other] = [await createSpace(), await createSpace()];

  for (const { id, account, card, buy, invoices, pay } of [space, other]) {
    const category = await prisma.category.create({ data: { workspaceId: id, name: "Casa", type: "EXPENSE" } });
    const { id: cardId } = await card();
    await buy(cardId, 100, "2026-01-10", 2, category.id);
    await pay((await invoices(cardId))[0].id);
    await subscriptionsService.create(id, { name: "Música", amount: 20, billingCycle: "ANNUAL", nextBillingDate: day("2026-01-20"), accountId: account.id, categoryId: category.id });
    await subscriptionsService.findAll(id);
    await investmentsService.create(id, { name: "CDB", type: "FIXED_INCOME", investedAmount: 100, indexType: "NONE", investmentDate: day("2026-01-01"), accountId: account.id });
    await categorySpendingService.create(id, { referenceMonth: 1, referenceYear: 2026, baseAmount: 1000, categories: [{ categoryId: category.id, percentage: 50 }] });
    await goalsService.create(id, { name: "Viagem", targetAmount: 100, currentAmount: 0 });
  }
  const { ownerId } = await prisma.workspace.findUniqueOrThrow({ where: { id: space.id } });

  await usersService.deleteAccount(ownerId);

  expect(await prisma.user.count({ where: { id: ownerId } })).toBe(0);
  expect(await prisma.workspace.findMany({ select: { id: true } })).toEqual([{ id: other.id }]);
  expect(await prisma.transaction.count({ where: { workspaceId: other.id } })).toBe(3);
  expect(await prisma.investment.count()).toBe(1);
});
