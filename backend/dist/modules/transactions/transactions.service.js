"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.transactionsService = exports.TransactionsService = void 0;
const prisma_1 = require("../../shared/database/prisma");
const AppError_1 = require("../../shared/errors/AppError");
const accounts_repository_1 = require("../accounts/accounts.repository");
const card_invoices_repository_1 = require("../card-invoices/card-invoices.repository");
const card_invoices_service_1 = require("../card-invoices/card-invoices.service");
const cards_repository_1 = require("../cards/cards.repository");
const categories_repository_1 = require("../categories/categories.repository");
const installments_repository_1 = require("../installments/installments.repository");
const transactions_repository_1 = require("./transactions.repository");
const PRISMA_TRANSACTION_OPTIONS = {
    maxWait: 10000,
    timeout: 30000,
};
class TransactionsService {
    async create(workspaceId, data) {
        await this.validateTransactionData(workspaceId, data);
        return prisma_1.prisma.$transaction(async (tx) => {
            return this.createInTransaction(workspaceId, data, tx);
        }, PRISMA_TRANSACTION_OPTIONS);
    }
    async createInTransaction(workspaceId, data, tx, kind = "STANDARD") {
        await this.applyTransactionImpact({
            workspaceId,
            type: data.type,
            amount: data.amount,
            sourceAccountId: data.sourceAccountId,
            destinationAccountId: data.destinationAccountId,
            cardId: data.cardId,
            installmentsCount: data.installmentsCount,
            transactionDate: data.transactionDate,
        }, tx);
        const createdTransaction = await transactions_repository_1.transactionsRepository.create({
            workspaceId,
            type: data.type,
            status: this.getTransactionStatus(data),
            amount: data.amount,
            description: data.description,
            sourceAccountId: data.sourceAccountId,
            destinationAccountId: data.destinationAccountId,
            cardId: data.cardId,
            notes: data.notes,
            transactionDate: data.transactionDate,
            categoryId: data.categoryId,
            kind,
        }, tx);
        if (data.type === "EXPENSE" && data.cardId) {
            await this.createInstallments({
                workspaceId,
                transactionId: createdTransaction.id,
                cardId: data.cardId,
                amount: data.amount,
                installmentsCount: data.installmentsCount ?? 1,
                transactionDate: data.transactionDate,
            }, tx);
        }
        const transaction = await transactions_repository_1.transactionsRepository.findById(createdTransaction.id, workspaceId, tx);
        return transaction ? this.withInstallmentsCount(transaction) : createdTransaction;
    }
    async findAll(workspaceId) {
        const transactions = await transactions_repository_1.transactionsRepository.findAllByWorkspace(workspaceId);
        return transactions.map((transaction) => this.withInstallmentsCount(transaction));
    }
    async update(id, workspaceId, data) {
        const transaction = await transactions_repository_1.transactionsRepository.findById(id, workspaceId);
        if (!transaction) {
            throw new AppError_1.AppError("Transação não encontrada", 404);
        }
        this.ensureStandardTransaction(transaction.kind);
        await this.validateTransactionData(workspaceId, data);
        return prisma_1.prisma.$transaction(async (tx) => {
            await this.revertTransactionImpact({
                workspaceId,
                type: transaction.type,
                amount: Number(transaction.amount),
                sourceAccountId: transaction.sourceAccountId,
                destinationAccountId: transaction.destinationAccountId,
                cardId: transaction.cardId,
                transactionId: transaction.id,
                transactionDate: transaction.transactionDate,
            }, tx);
            const updatedTransaction = await transactions_repository_1.transactionsRepository.update(id, {
                type: data.type,
                status: this.getTransactionStatus(data),
                amount: data.amount,
                description: data.description,
                sourceAccountId: data.sourceAccountId ?? null,
                destinationAccountId: data.destinationAccountId ?? null,
                cardId: data.cardId ?? null,
                categoryId: data.categoryId ?? null,
                notes: data.notes ?? null,
                transactionDate: data.transactionDate,
            }, tx);
            await this.applyTransactionImpact({
                workspaceId,
                type: data.type,
                amount: data.amount,
                sourceAccountId: data.sourceAccountId,
                destinationAccountId: data.destinationAccountId,
                cardId: data.cardId,
                installmentsCount: data.installmentsCount,
                transactionDate: data.transactionDate,
            }, tx);
            if (data.type === "EXPENSE" && data.cardId) {
                await this.createInstallments({
                    workspaceId,
                    transactionId: updatedTransaction.id,
                    cardId: data.cardId,
                    amount: data.amount,
                    installmentsCount: data.installmentsCount ?? 1,
                    transactionDate: data.transactionDate,
                }, tx);
            }
            const refreshedTransaction = await transactions_repository_1.transactionsRepository.findById(updatedTransaction.id, workspaceId, tx);
            return refreshedTransaction ? this.withInstallmentsCount(refreshedTransaction) : updatedTransaction;
        }, PRISMA_TRANSACTION_OPTIONS);
    }
    async delete(id, workspaceId) {
        const transaction = await transactions_repository_1.transactionsRepository.findById(id, workspaceId);
        if (!transaction) {
            throw new AppError_1.AppError("Transação não encontrada", 404);
        }
        this.ensureStandardTransaction(transaction.kind);
        return prisma_1.prisma.$transaction(async (tx) => {
            await this.revertTransactionImpact({
                workspaceId,
                type: transaction.type,
                amount: Number(transaction.amount),
                sourceAccountId: transaction.sourceAccountId,
                destinationAccountId: transaction.destinationAccountId,
                cardId: transaction.cardId,
                transactionId: transaction.id,
                transactionDate: transaction.transactionDate,
            }, tx);
            await transactions_repository_1.transactionsRepository.delete(id, tx);
            return {
                message: "Transação removida com sucesso",
            };
        }, PRISMA_TRANSACTION_OPTIONS);
    }
    async revertTransactionImpact(transaction, tx) {
        if (transaction.type === "INCOME" && transaction.destinationAccountId) {
            await accounts_repository_1.accountsRepository.decreaseBalance(transaction.destinationAccountId, transaction.amount, tx);
        }
        if (transaction.type === "EXPENSE" && transaction.sourceAccountId) {
            await accounts_repository_1.accountsRepository.increaseBalance(transaction.sourceAccountId, transaction.amount, tx);
        }
        if (transaction.type === "EXPENSE" && transaction.cardId) {
            await cards_repository_1.cardsRepository.decreaseUsedLimit(transaction.cardId, transaction.amount, tx);
            if (transaction.transactionId) {
                const installments = await installments_repository_1.installmentsRepository.findByTransaction(transaction.transactionId, transaction.workspaceId, tx);
                if (installments.length > 0) {
                    for (const installment of installments) {
                        await card_invoices_repository_1.cardInvoicesRepository.decreaseTotal(installment.invoiceId, Number(installment.amount), tx);
                    }
                    await installments_repository_1.installmentsRepository.deleteByTransaction(transaction.transactionId, transaction.workspaceId, tx);
                    return;
                }
            }
            const invoice = transaction.transactionDate
                ? await this.getOrCreateInvoiceForDate(transaction.cardId, transaction.workspaceId, transaction.transactionDate, tx)
                : await card_invoices_service_1.cardInvoicesService.getOrCreateOpenInvoice(transaction.cardId, transaction.workspaceId, tx);
            await card_invoices_repository_1.cardInvoicesRepository.decreaseTotal(invoice.id, transaction.amount, tx);
        }
        if (transaction.type === "TRANSFER" &&
            transaction.sourceAccountId &&
            transaction.destinationAccountId) {
            await accounts_repository_1.accountsRepository.increaseBalance(transaction.sourceAccountId, transaction.amount, tx);
            await accounts_repository_1.accountsRepository.decreaseBalance(transaction.destinationAccountId, transaction.amount, tx);
        }
    }
    async applyTransactionImpact(transaction, tx) {
        if (transaction.type === "INCOME" && transaction.destinationAccountId) {
            await accounts_repository_1.accountsRepository.increaseBalance(transaction.destinationAccountId, transaction.amount, tx);
        }
        if (transaction.type === "EXPENSE" && transaction.sourceAccountId) {
            await accounts_repository_1.accountsRepository.decreaseBalance(transaction.sourceAccountId, transaction.amount, tx);
        }
        if (transaction.type === "EXPENSE" && transaction.cardId) {
            await cards_repository_1.cardsRepository.increaseUsedLimit(transaction.cardId, transaction.amount, tx);
        }
        if (transaction.type === "TRANSFER" &&
            transaction.sourceAccountId &&
            transaction.destinationAccountId) {
            await accounts_repository_1.accountsRepository.decreaseBalance(transaction.sourceAccountId, transaction.amount, tx);
            await accounts_repository_1.accountsRepository.increaseBalance(transaction.destinationAccountId, transaction.amount, tx);
        }
    }
    async createInstallments(data, tx) {
        const card = await cards_repository_1.cardsRepository.findById(data.cardId, data.workspaceId, tx);
        if (!card) {
            throw new AppError_1.AppError("CartÃ£o nÃ£o encontrado", 404);
        }
        const totalCents = Math.round(data.amount * 100);
        const baseInstallmentCents = Math.floor(totalCents / data.installmentsCount);
        const remainingCents = totalCents % data.installmentsCount;
        const installments = [];
        const firstInvoiceReference = card_invoices_service_1.cardInvoicesService.getInvoiceReferenceForTransactionDate(data.transactionDate, card.closingDay);
        for (let index = 0; index < data.installmentsCount; index++) {
            const { referenceMonth, referenceYear } = card_invoices_service_1.cardInvoicesService.getNextInvoiceReference(firstInvoiceReference.referenceMonth, firstInvoiceReference.referenceYear, index);
            const installmentAmount = (baseInstallmentCents + (index < remainingCents ? 1 : 0)) / 100;
            const invoice = await this.getOrCreateInvoiceForReferenceWithCard({
                workspaceId: data.workspaceId,
                cardId: data.cardId,
                referenceMonth,
                referenceYear,
                closingDay: card.closingDay,
                dueDay: card.dueDay,
            }, tx);
            await card_invoices_repository_1.cardInvoicesRepository.increaseTotal(invoice.id, installmentAmount, tx);
            installments.push({
                workspaceId: data.workspaceId,
                transactionId: data.transactionId,
                invoiceId: invoice.id,
                installmentNumber: index + 1,
                totalInstallments: data.installmentsCount,
                amount: installmentAmount,
            });
        }
        await installments_repository_1.installmentsRepository.createMany(installments, tx);
    }
    async getOrCreateInvoiceForReferenceWithCard(data, tx) {
        const invoice = await card_invoices_repository_1.cardInvoicesRepository.findByCardAndReference(data.cardId, data.workspaceId, data.referenceMonth, data.referenceYear, tx);
        if (invoice) {
            return invoice;
        }
        return card_invoices_repository_1.cardInvoicesRepository.create({
            workspaceId: data.workspaceId,
            cardId: data.cardId,
            referenceMonth: data.referenceMonth,
            referenceYear: data.referenceYear,
            closingDate: card_invoices_service_1.cardInvoicesService.buildInvoiceClosingDate(data.referenceYear, data.referenceMonth, data.closingDay),
            openingDate: card_invoices_service_1.cardInvoicesService.buildInvoiceOpeningDate(card_invoices_service_1.cardInvoicesService.buildInvoiceClosingDate(data.referenceYear, data.referenceMonth, data.closingDay)),
            dueDate: card_invoices_service_1.cardInvoicesService.buildInvoiceDueDate(card_invoices_service_1.cardInvoicesService.buildInvoiceClosingDate(data.referenceYear, data.referenceMonth, data.closingDay), data.dueDay),
            totalAmount: 0,
        }, tx);
    }
    async validateTransactionData(workspaceId, data) {
        if (data.type === "INCOME" && !data.destinationAccountId) {
            throw new AppError_1.AppError("Receitas precisam de uma conta de destino", 400);
        }
        if (data.type === "EXPENSE" && !data.sourceAccountId && !data.cardId) {
            throw new AppError_1.AppError("Despesas precisam de uma conta de origem ou cartão", 400);
        }
        if (data.type === "EXPENSE" && data.sourceAccountId && data.cardId) {
            throw new AppError_1.AppError("Despesa deve usar conta ou cartão, não ambos", 400);
        }
        if (data.type === "TRANSFER" &&
            (!data.sourceAccountId || !data.destinationAccountId)) {
            throw new AppError_1.AppError("Transferências precisam de conta de origem e destino", 400);
        }
        if (data.type === "TRANSFER" && data.cardId) {
            throw new AppError_1.AppError("Transferências não podem usar cartão", 400);
        }
        if (data.type === "INCOME" && data.cardId) {
            throw new AppError_1.AppError("Receitas não podem usar cartão", 400);
        }
        if (data.installmentsCount && data.installmentsCount > 1) {
            if (data.type !== "EXPENSE" || !data.cardId) {
                throw new AppError_1.AppError("Parcelamento só pode ser usado em despesas no cartão", 400);
            }
        }
        if (data.cardId) {
            const card = await cards_repository_1.cardsRepository.findById(data.cardId, workspaceId);
            if (!card) {
                throw new AppError_1.AppError("Cartão não encontrado", 404);
            }
            if (card.status !== "ACTIVE") {
                throw new AppError_1.AppError("Cartão não está ativo", 400);
            }
        }
        if (data.sourceAccountId) {
            const sourceAccount = await accounts_repository_1.accountsRepository.findById(data.sourceAccountId, workspaceId);
            if (!sourceAccount) {
                throw new AppError_1.AppError("Conta de origem não encontrada", 404);
            }
        }
        if (data.destinationAccountId) {
            const destinationAccount = await accounts_repository_1.accountsRepository.findById(data.destinationAccountId, workspaceId);
            if (!destinationAccount) {
                throw new AppError_1.AppError("Conta de destino não encontrada", 404);
            }
        }
        if (data.categoryId) {
            const category = await categories_repository_1.categoriesRepository.findById(data.categoryId, workspaceId);
            if (!category) {
                throw new AppError_1.AppError("Categoria não encontrada", 404);
            }
        }
    }
    getOrCreateInvoiceForDate(cardId, workspaceId, date, tx) {
        return cards_repository_1.cardsRepository.findById(cardId, workspaceId, tx).then((card) => {
            if (!card) {
                throw new AppError_1.AppError("Cartao nao encontrado", 404);
            }
            const { referenceMonth, referenceYear } = card_invoices_service_1.cardInvoicesService.getInvoiceReferenceForTransactionDate(date, card.closingDay);
            return card_invoices_service_1.cardInvoicesService.getOrCreateInvoiceForReference(cardId, workspaceId, referenceMonth, referenceYear, tx);
        });
    }
    withInstallmentsCount(transaction) {
        const installmentsCount = transaction.installments?.[0]?.totalInstallments ?? 1;
        const { installments, ...transactionData } = transaction;
        return {
            ...transactionData,
            installmentsCount,
        };
    }
    getTransactionStatus(data) {
        return data.type === "EXPENSE" && data.cardId ? "PENDING" : "PAID";
    }
    ensureStandardTransaction(kind) {
        if (kind !== "STANDARD") {
            throw new AppError_1.AppError("Lancamento financeiro gerenciado nao pode ser alterado pelo fluxo comum", 400);
        }
    }
}
exports.TransactionsService = TransactionsService;
exports.transactionsService = new TransactionsService();
//# sourceMappingURL=transactions.service.js.map