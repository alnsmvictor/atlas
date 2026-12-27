import { cardInvoicesService } from "../src/modules/card-invoices/card-invoices.service";
import { cardsService } from "../src/modules/cards/cards.service";
import { transactionsService } from "../src/modules/transactions/transactions.service";
import { prisma } from "../src/shared/database/prisma";

export const day = (value: string) => new Date(`${value}T12:00:00`);

let count = 0;

/** Um espaço vazio por teste, com atalhos para o que os testes de cartão repetem. */
export async function createSpace(balance = 5000) {
  const user = await prisma.user.create({ data: { name: "Ana", email: `ana${++count}@teste.com`, passwordHash: "x" } });
  const workspace = await prisma.workspace.create({ data: { ownerId: user.id, name: "Casa", type: "PERSONAL" } });
  const account = await prisma.account.create({
    data: { workspaceId: workspace.id, name: "Conta", type: "CHECKING", initialBalance: balance, currentBalance: balance },
  });
  const id = workspace.id;

  return {
    id,
    account,
    card: (closingDay = 20, dueDay = 5, name = "Cartão") =>
      cardsService.create(id, { name, brand: "VISA", limit: 5000, closingDay, dueDay }),
    buy: (cardId: string, amount: number, date: string, installmentsCount = 1, categoryId?: string) =>
      transactionsService.create(id, {
        type: "EXPENSE",
        description: "Compra",
        amount,
        cardId,
        installmentsCount,
        categoryId,
        transactionDate: day(date),
      }),
    pay: (invoiceId: string) => cardInvoicesService.pay(invoiceId, id, account.id),
    balance: async () => Number((await prisma.account.findUniqueOrThrow({ where: { id: account.id } })).currentBalance),
    used: async (cardId: string) => Number((await prisma.card.findUniqueOrThrow({ where: { id: cardId } })).usedLimit),
    /** Da fatura mais antiga para a mais nova. */
    invoices: async (cardId: string) =>
      (await cardInvoicesService.findAllByCard(cardId, id)).reverse().map((invoice) => ({
        id: invoice.id,
        month: `${invoice.referenceMonth}/${invoice.referenceYear}`,
        status: invoice.status,
        total: Number(invoice.totalAmount),
        paid: Number(invoice.paidAmount),
      })),
  };
}
