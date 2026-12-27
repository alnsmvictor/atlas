import { Prisma, TransactionStatus } from "@prisma/client";
import { prisma } from "../../shared/database/prisma";
import { AppError } from "../../shared/errors/AppError";
import { accountsRepository } from "../accounts/accounts.repository";
import { cardsRepository } from "../cards/cards.repository";
import { transactionsRepository } from "../transactions/transactions.repository";
import { cardInvoicesRepository } from "./card-invoices.repository";

type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type InvoiceStatus = "OPEN" | "CLOSED" | "PAID" | "OVERDUE";

const PRISMA_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

const cardBalanceSelect = {
  id: true,
  usedLimit: true,
  invoices: {
    select: {
      id: true,
      closingDate: true,
      dueDate: true,
      totalAmount: true,
      paidAmount: true,
      status: true,
      installments: {
        select: {
          amount: true,
          transactionId: true,
        },
      },
    },
  },
} satisfies Prisma.CardSelect;

type CardBalanceRecord = Prisma.CardGetPayload<{ select: typeof cardBalanceSelect }> & {
  /** Situação de cada compra, pelo id. */
  purchases: Map<string, TransactionStatus>;
};

/** Valores em centavos, para somar sem erro de arredondamento. */
export interface InvoiceBalance {
  id: string;
  total: number;
  paid: number;
  status: InvoiceStatus;
  isOutdated: boolean;
}

const toCents = (value: unknown) => Math.round(Number(value ?? 0) * 100);

export class CardInvoicesService {
  /**
   * Refaz as contas do cartão a partir das parcelas e do que já foi pago: total e situação das faturas,
   * situação das compras e limite usado. Quem chama precisa ter segurado o cartão com `cardsRepository.lock`.
   */
  async syncCard(cardId: string, workspaceId: string, tx: PrismaTransaction) {
    const [card] = await this.findCardBalances({ workspaceId, id: cardId }, tx);

    if (!card) {
      throw new AppError("Cartão não encontrado", 404);
    }

    const balance = this.calculateBalance(card);

    for (const invoice of balance.invoices) {
      if (invoice.isOutdated) {
        await cardInvoicesRepository.updateBalance(
          invoice.id,
          { totalAmount: invoice.total / 100, status: invoice.status },
          tx
        );
      }
    }

    for (const status of ["PAID", "PENDING"] as const) {
      const ids = balance.transactions.filter((item) => item.status === status && item.isOutdated).map((item) => item.id);

      if (ids.length > 0) {
        await tx.transaction.updateMany({ where: { id: { in: ids }, workspaceId }, data: { status } });
      }
    }

    if (balance.isLimitOutdated) {
      await cardsRepository.setUsedLimit(cardId, balance.debt / 100, tx);
    }

    return { invoices: balance.invoices, debt: balance.debt / 100 };
  }

  /** Depois de tirar ou mudar uma compra, nenhuma fatura pode valer menos do que já foi pago por ela. */
  ensurePaymentsCovered(before: InvoiceBalance[], after: InvoiceBalance[]) {
    const previousTotals = new Map(before.map((invoice) => [invoice.id, invoice.total]));
    const isUncovered = after.some(
      (invoice) => invoice.total < invoice.paid && invoice.total < (previousTotals.get(invoice.id) ?? 0)
    );

    if (isUncovered) {
      throw new AppError(
        "Esta compra está em uma fatura já paga. Em Transações, desfaça o pagamento da fatura e tente de novo.",
        409
      );
    }
  }

  async findAllByCard(cardId: string, workspaceId: string) {
    await this.getCardOrThrow(cardId, workspaceId, prisma);
    await this.refreshCards(workspaceId, cardId);

    return cardInvoicesRepository.findAllByCard(cardId, workspaceId);
  }

  async pay(invoiceId: string, workspaceId: string, accountId: string) {
    return prisma.$transaction(async (tx) => {
      const target = await cardInvoicesRepository.findById(invoiceId, workspaceId, tx);

      if (!target) {
        throw new AppError("Fatura não encontrada", 404);
      }

      await cardsRepository.lock(target.cardId, tx);
      await accountsRepository.lock(accountId, tx);

      const { invoices } = await this.syncCard(target.cardId, workspaceId, tx);
      const invoice = invoices.find((item) => item.id === invoiceId)!;
      const due = invoice.total - invoice.paid;

      if (due <= 0) {
        throw new AppError(invoice.paid > 0 ? "Esta fatura já foi paga" : "Esta fatura não tem valor a pagar", 400);
      }

      const account = await accountsRepository.findById(accountId, workspaceId, tx);

      if (!account) {
        throw new AppError("Conta de pagamento não encontrada", 404);
      }

      if (toCents(account.currentBalance) < due) {
        throw new AppError("Saldo insuficiente para pagar a fatura", 400);
      }

      await accountsRepository.decreaseBalance(accountId, due / 100, tx);
      await transactionsRepository.create(
        {
          workspaceId,
          type: "EXPENSE",
          status: "PAID",
          kind: "CARD_INVOICE_PAYMENT",
          amount: due / 100,
          description: `Pagamento de fatura ${target.card.name}`,
          sourceAccountId: accountId,
          cardInvoiceId: invoiceId,
          transactionDate: this.startOfLocalDay(new Date()),
          notes: `Pagamento da fatura ${target.referenceMonth}/${target.referenceYear}`,
        },
        tx
      );
      await cardInvoicesRepository.updatePayment(
        invoiceId,
        { paidAmount: (invoice.paid + due) / 100, paidAt: new Date() },
        tx
      );
      await this.syncCard(target.cardId, workspaceId, tx);

      return cardInvoicesRepository.findById(invoiceId, workspaceId, tx);
    }, PRISMA_TRANSACTION_OPTIONS);
  }

  /** O dinheiro volta para a conta e a fatura volta a ficar em aberto. */
  async undoPayment(transactionId: string, workspaceId: string, tx: PrismaTransaction) {
    const payment = await transactionsRepository.findById(transactionId, workspaceId, tx);
    const target = payment?.cardInvoiceId
      ? await cardInvoicesRepository.findById(payment.cardInvoiceId, workspaceId, tx)
      : null;

    if (!target) {
      throw new AppError("Este pagamento é antigo e não guarda de qual fatura ele é, por isso não pode ser desfeito.", 409);
    }

    await cardsRepository.lock(target.cardId, tx);

    // Lidos de novo porque outro pedido pode ter mudado os dois enquanto este esperava.
    const current = await transactionsRepository.findById(transactionId, workspaceId, tx);
    const invoice = await cardInvoicesRepository.findById(target.id, workspaceId, tx);

    if (!current || !invoice) {
      throw new AppError("Este pagamento já foi desfeito", 404);
    }

    const amount = toCents(current.amount);
    const paid = Math.max(0, toCents(invoice.paidAmount) - amount);

    if (current.sourceAccountId) {
      await accountsRepository.increaseBalance(current.sourceAccountId, amount / 100, tx);
    }

    await transactionsRepository.delete(transactionId, tx);
    await cardInvoicesRepository.updatePayment(
      invoice.id,
      { paidAmount: paid / 100, paidAt: paid > 0 ? invoice.paidAt : null },
      tx
    );
    await this.syncCard(target.cardId, workspaceId, tx);
  }

  getInvoiceReferenceForTransactionDate(date: Date, closingDay: number) {
    // Parte do dia 1: somar um mês ao dia 31 pularia o mês seguinte quando ele é mais curto.
    const monthsAhead = date.getDate() > closingDay ? 1 : 0;
    const referenceDate = new Date(date.getFullYear(), date.getMonth() + monthsAhead, 1);

    return {
      referenceMonth: referenceDate.getMonth() + 1,
      referenceYear: referenceDate.getFullYear(),
    };
  }

  getNextInvoiceReference(referenceMonth: number, referenceYear: number, offset: number) {
    const date = new Date(referenceYear, referenceMonth - 1 + offset, 1);

    return {
      referenceMonth: date.getMonth() + 1,
      referenceYear: date.getFullYear(),
    };
  }

  buildInvoiceClosingDate(referenceYear: number, referenceMonth: number, closingDay: number) {
    return new Date(referenceYear, referenceMonth - 1, this.getValidDay(referenceYear, referenceMonth, closingDay));
  }

  buildInvoiceOpeningDate(closingDate: Date) {
    return new Date(
      closingDate.getFullYear(),
      closingDate.getMonth() - 1,
      closingDate.getDate() + 1
    );
  }

  buildInvoiceDueDate(closingDate: Date, dueDay: number) {
    const dueMonth = dueDay <= closingDate.getDate() ? closingDate.getMonth() + 1 : closingDate.getMonth();
    const normalizedDate = new Date(closingDate.getFullYear(), dueMonth, 1);

    return new Date(
      normalizedDate.getFullYear(),
      normalizedDate.getMonth(),
      this.getValidDay(normalizedDate.getFullYear(), normalizedDate.getMonth() + 1, dueDay)
    );
  }

  async refreshInvoiceStatuses(workspaceId: string) {
    await this.refreshCards(workspaceId);
  }

  /** As telas só leem; o cartão é segurado e gravado apenas quando alguma conta está desatualizada. */
  private async refreshCards(workspaceId: string, cardId?: string) {
    const cards = await this.findCardBalances({ workspaceId, id: cardId }, prisma);

    for (const card of cards) {
      if (!this.calculateBalance(card).isOutdated) {
        continue;
      }

      await prisma.$transaction(async (tx) => {
        await cardsRepository.lock(card.id, tx);
        await this.syncCard(card.id, workspaceId, tx);
      }, PRISMA_TRANSACTION_OPTIONS);
    }
  }

  /**
   * As compras vêm em uma consulta à parte: sem o cartão seguro, uma pode ser excluída no meio da leitura,
   * e uma parcela sem a sua compra derrubaria a consulta inteira.
   */
  private async findCardBalances(where: { workspaceId: string; id?: string }, tx: PrismaTransaction): Promise<CardBalanceRecord[]> {
    const cards = await tx.card.findMany({ where, select: cardBalanceSelect });
    const purchases = await tx.transaction.findMany({
      where: { cardId: { in: cards.map((card) => card.id) }, workspaceId: where.workspaceId },
      select: { id: true, status: true },
    });
    const statuses = new Map(purchases.map((purchase) => [purchase.id, purchase.status]));

    return cards.map((card) => ({ ...card, purchases: statuses }));
  }

  private calculateBalance(card: CardBalanceRecord) {
    const isEveryInvoicePaid = new Map<string, boolean>();

    const invoices = card.invoices.map((invoice): InvoiceBalance => {
      const total = invoice.installments.reduce((sum, installment) => sum + toCents(installment.amount), 0);
      const paid = toCents(invoice.paidAmount);
      const status = this.getInvoiceStatus(invoice, total, paid);

      invoice.installments.forEach(({ transactionId }) => {
        isEveryInvoicePaid.set(transactionId, (isEveryInvoicePaid.get(transactionId) ?? true) && status === "PAID");
      });

      return {
        id: invoice.id,
        total,
        paid,
        status,
        isOutdated: total !== toCents(invoice.totalAmount) || status !== invoice.status,
      };
    });

    const transactions = [...isEveryInvoicePaid]
      .filter(([id]) => card.purchases.has(id) && card.purchases.get(id) !== "CANCELED")
      .map(([id, isPaid]) => {
        const status = isPaid ? ("PAID" as const) : ("PENDING" as const);
        return { id, status, isOutdated: card.purchases.get(id) !== status };
      });
    const debt = invoices.reduce((sum, invoice) => sum + Math.max(0, invoice.total - invoice.paid), 0);
    const isLimitOutdated = debt !== toCents(card.usedLimit);

    return {
      invoices,
      transactions,
      debt,
      isLimitOutdated,
      isOutdated: isLimitOutdated || [...invoices, ...transactions].some((item) => item.isOutdated),
    };
  }

  private getInvoiceStatus(invoice: { closingDate: Date; dueDate: Date }, total: number, paid: number): InvoiceStatus {
    const today = this.startOfLocalDay(new Date());
    const isClosed = today > this.startOfLocalDay(invoice.closingDate);

    if (paid >= total && (paid > 0 || isClosed)) {
      return "PAID";
    }

    if (today > this.startOfLocalDay(invoice.dueDate)) {
      return "OVERDUE";
    }

    return isClosed ? "CLOSED" : "OPEN";
  }

  private async getCardOrThrow(cardId: string, workspaceId: string, tx: PrismaTransaction) {
    const card = await cardsRepository.findById(cardId, workspaceId, tx);

    if (!card) {
      throw new AppError("Cartão não encontrado", 404);
    }

    return card;
  }

  private getValidDay(year: number, month: number, day: number) {
    const lastDay = new Date(year, month, 0).getDate();
    return Math.min(day, lastDay);
  }

  private startOfLocalDay(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }
}

export const cardInvoicesService = new CardInvoicesService();
