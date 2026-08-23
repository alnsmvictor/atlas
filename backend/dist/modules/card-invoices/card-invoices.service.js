"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardInvoicesService = exports.CardInvoicesService = void 0;
const prisma_1 = require("../../shared/database/prisma");
const AppError_1 = require("../../shared/errors/AppError");
const accounts_repository_1 = require("../accounts/accounts.repository");
const cards_repository_1 = require("../cards/cards.repository");
const transactions_repository_1 = require("../transactions/transactions.repository");
const card_invoices_repository_1 = require("./card-invoices.repository");
const PRISMA_TRANSACTION_OPTIONS = {
    maxWait: 10000,
    timeout: 30000,
};
class CardInvoicesService {
    async getOrCreateOpenInvoice(cardId, workspaceId, tx = prisma_1.prisma) {
        const card = await this.getCardOrThrow(cardId, workspaceId, tx);
        const today = new Date();
        const { referenceMonth, referenceYear } = this.getInvoiceReferenceForTransactionDate(today, card.closingDay);
        return this.getOrCreateInvoiceForReference(cardId, workspaceId, referenceMonth, referenceYear, tx);
    }
    async getOrCreateInvoiceForReference(cardId, workspaceId, referenceMonth, referenceYear, tx = prisma_1.prisma) {
        const card = await this.getCardOrThrow(cardId, workspaceId, tx);
        const invoice = await card_invoices_repository_1.cardInvoicesRepository.findByCardAndReference(cardId, workspaceId, referenceMonth, referenceYear, tx);
        if (invoice) {
            await this.refreshInvoiceStatus(invoice.id, invoice, tx);
            return invoice;
        }
        const closingDate = this.buildInvoiceClosingDate(referenceYear, referenceMonth, card.closingDay);
        return card_invoices_repository_1.cardInvoicesRepository.create({
            workspaceId,
            cardId,
            referenceMonth,
            referenceYear,
            openingDate: this.buildInvoiceOpeningDate(closingDate),
            closingDate,
            dueDate: this.buildInvoiceDueDate(closingDate, card.dueDay),
            totalAmount: 0,
        }, tx);
    }
    async increaseOpenInvoice(cardId, workspaceId, amount) {
        const invoice = await this.getOrCreateOpenInvoice(cardId, workspaceId);
        return card_invoices_repository_1.cardInvoicesRepository.increaseTotal(invoice.id, amount);
    }
    async decreaseOpenInvoice(cardId, workspaceId, amount) {
        const invoice = await this.getOrCreateOpenInvoice(cardId, workspaceId);
        return card_invoices_repository_1.cardInvoicesRepository.decreaseTotal(invoice.id, amount);
    }
    async findAllByCard(cardId, workspaceId, tx = prisma_1.prisma) {
        await this.getCardOrThrow(cardId, workspaceId, tx);
        const invoices = await card_invoices_repository_1.cardInvoicesRepository.findAllByCard(cardId, workspaceId, tx);
        for (const invoice of invoices) {
            const installmentsTotal = this.calculateInvoiceInstallmentsTotal(invoice.installments ?? []);
            if (Number(invoice.totalAmount) !== installmentsTotal) {
                await card_invoices_repository_1.cardInvoicesRepository.setTotal(invoice.id, installmentsTotal, tx);
                invoice.totalAmount = installmentsTotal;
            }
            const status = await this.refreshInvoiceStatus(invoice.id, invoice, tx);
            invoice.status = status;
        }
        return invoices;
    }
    async pay(invoiceId, workspaceId, accountId) {
        return prisma_1.prisma.$transaction(async (tx) => {
            const invoice = await card_invoices_repository_1.cardInvoicesRepository.findById(invoiceId, workspaceId, tx);
            if (!invoice) {
                throw new AppError_1.AppError("Fatura nao encontrada", 404);
            }
            if (invoice.status === "PAID") {
                throw new AppError_1.AppError("Fatura ja foi paga", 400);
            }
            const account = await accounts_repository_1.accountsRepository.findById(accountId, workspaceId, tx);
            if (!account) {
                throw new AppError_1.AppError("Conta de pagamento nao encontrada", 404);
            }
            const amount = this.calculateInvoiceInstallmentsTotal(invoice.installments ?? []);
            if (Number(account.currentBalance) < amount) {
                throw new AppError_1.AppError("Saldo insuficiente para pagar a fatura", 400);
            }
            if (amount > 0) {
                await accounts_repository_1.accountsRepository.decreaseBalance(accountId, amount, tx);
                await cards_repository_1.cardsRepository.decreaseUsedLimit(invoice.cardId, amount, tx);
                await transactions_repository_1.transactionsRepository.create({
                    workspaceId,
                    type: "EXPENSE",
                    status: "PAID",
                    kind: "CARD_INVOICE_PAYMENT",
                    amount,
                    description: `Pagamento de fatura ${invoice.card.name}`,
                    sourceAccountId: accountId,
                    transactionDate: this.startOfLocalDay(new Date()),
                    notes: `Pagamento da fatura ${invoice.referenceMonth}/${invoice.referenceYear}`,
                }, tx);
            }
            const transactionIds = (invoice.installments ?? []).map((installment) => installment.transactionId);
            if (transactionIds.length > 0) {
                await tx.transaction.updateMany({
                    where: {
                        id: {
                            in: transactionIds,
                        },
                        workspaceId,
                    },
                    data: {
                        status: "PAID",
                    },
                });
            }
            return card_invoices_repository_1.cardInvoicesRepository.markAsPaid(invoice.id, tx);
        }, PRISMA_TRANSACTION_OPTIONS);
    }
    getInvoiceReferenceForTransactionDate(date, closingDay) {
        const referenceDate = new Date(date);
        if (referenceDate.getDate() > closingDay) {
            referenceDate.setMonth(referenceDate.getMonth() + 1);
        }
        return {
            referenceMonth: referenceDate.getMonth() + 1,
            referenceYear: referenceDate.getFullYear(),
        };
    }
    getNextInvoiceReference(referenceMonth, referenceYear, offset) {
        const date = new Date(referenceYear, referenceMonth - 1 + offset, 1);
        return {
            referenceMonth: date.getMonth() + 1,
            referenceYear: date.getFullYear(),
        };
    }
    buildInvoiceClosingDate(referenceYear, referenceMonth, closingDay) {
        return new Date(referenceYear, referenceMonth - 1, this.getValidDay(referenceYear, referenceMonth, closingDay));
    }
    buildInvoiceOpeningDate(closingDate) {
        return new Date(closingDate.getFullYear(), closingDate.getMonth() - 1, closingDate.getDate() + 1);
    }
    buildInvoiceDueDate(closingDate, dueDay) {
        const dueMonth = dueDay <= closingDate.getDate() ? closingDate.getMonth() + 1 : closingDate.getMonth();
        const normalizedDate = new Date(closingDate.getFullYear(), dueMonth, 1);
        return new Date(normalizedDate.getFullYear(), normalizedDate.getMonth(), this.getValidDay(normalizedDate.getFullYear(), normalizedDate.getMonth() + 1, dueDay));
    }
    async refreshInvoiceStatuses(workspaceId, tx = prisma_1.prisma) {
        const invoices = await tx.cardInvoice.findMany({
            where: {
                workspaceId,
                status: {
                    not: "PAID",
                },
            },
        });
        for (const invoice of invoices) {
            await this.refreshInvoiceStatus(invoice.id, invoice, tx);
        }
    }
    async refreshInvoiceStatus(invoiceId, invoice, tx) {
        if (invoice.status === "PAID") {
            return invoice.status;
        }
        const today = this.startOfLocalDay(new Date());
        const dueDate = this.startOfLocalDay(invoice.dueDate);
        const closingDate = this.startOfLocalDay(invoice.closingDate);
        const status = today > dueDate ? "OVERDUE" : today > closingDate ? "CLOSED" : "OPEN";
        if (status !== invoice.status) {
            await card_invoices_repository_1.cardInvoicesRepository.updateStatus(invoiceId, status, tx);
        }
        return status;
    }
    async getCardOrThrow(cardId, workspaceId, tx) {
        const card = await cards_repository_1.cardsRepository.findById(cardId, workspaceId, tx);
        if (!card) {
            throw new AppError_1.AppError("Cartao nao encontrado", 404);
        }
        return card;
    }
    getValidDay(year, month, day) {
        const lastDay = new Date(year, month, 0).getDate();
        return Math.min(day, lastDay);
    }
    calculateInvoiceInstallmentsTotal(installments) {
        return Math.max(0, installments.reduce((total, installment) => total + Number(installment.amount ?? 0), 0));
    }
    startOfLocalDay(date) {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate());
    }
}
exports.CardInvoicesService = CardInvoicesService;
exports.cardInvoicesService = new CardInvoicesService();
//# sourceMappingURL=card-invoices.service.js.map