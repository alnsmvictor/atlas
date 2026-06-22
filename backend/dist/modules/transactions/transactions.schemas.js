"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateTransactionSchema = exports.createTransactionSchema = void 0;
const zod_1 = require("zod");
const dateOnlySchema = zod_1.z.preprocess((value) => {
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const [year, month, day] = value.split("-").map(Number);
        return new Date(year, month - 1, day, 12);
    }
    return value;
}, zod_1.z.coerce.date());
exports.createTransactionSchema = zod_1.z.object({
    type: zod_1.z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
    amount: zod_1.z.number().positive("Valor deve ser maior que zero"),
    description: zod_1.z.string().min(2, "Descrição deve possuir no mínimo 2 caracteres"),
    sourceAccountId: zod_1.z.string().uuid().optional(),
    destinationAccountId: zod_1.z.string().uuid().optional(),
    cardId: zod_1.z.string().uuid().optional(),
    categoryId: zod_1.z.string().uuid().optional(),
    notes: zod_1.z.string().optional(),
    transactionDate: dateOnlySchema,
    installmentsCount: zod_1.z.number().int().min(1).max(48).optional(),
});
exports.updateTransactionSchema = zod_1.z.object({
    type: zod_1.z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
    amount: zod_1.z.number().positive("Valor deve ser maior que zero"),
    description: zod_1.z.string().min(2, "Descrição deve possuir no mínimo 2 caracteres"),
    sourceAccountId: zod_1.z.string().uuid().optional(),
    destinationAccountId: zod_1.z.string().uuid().optional(),
    cardId: zod_1.z.string().uuid().optional(),
    categoryId: zod_1.z.string().uuid().optional(),
    notes: zod_1.z.string().optional(),
    transactionDate: dateOnlySchema,
    installmentsCount: zod_1.z.number().int().min(1).max(48).optional(),
});
//# sourceMappingURL=transactions.schemas.js.map