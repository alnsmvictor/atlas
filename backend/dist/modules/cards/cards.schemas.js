"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateCardSchema = exports.createCardSchema = void 0;
const zod_1 = require("zod");
exports.createCardSchema = zod_1.z.object({
    accountId: zod_1.z.string().uuid().optional(),
    name: zod_1.z.string().min(2, "Nome do cartão deve possuir no mínimo 2 caracteres"),
    institution: zod_1.z.string().optional(),
    brand: zod_1.z.enum(["VISA", "MASTERCARD", "ELO", "AMEX", "HIPERCARD", "OTHER"]),
    limit: zod_1.z.number().positive("Limite deve ser maior que zero"),
    closingDay: zod_1.z.number().int().min(1).max(31),
    dueDay: zod_1.z.number().int().min(1).max(31),
    color: zod_1.z.string().optional(),
    icon: zod_1.z.string().optional(),
});
exports.updateCardSchema = zod_1.z.object({
    accountId: zod_1.z.string().uuid().optional(),
    name: zod_1.z.string().min(2, "Nome do cartão deve possuir no mínimo 2 caracteres"),
    institution: zod_1.z.string().optional(),
    brand: zod_1.z.enum(["VISA", "MASTERCARD", "ELO", "AMEX", "HIPERCARD", "OTHER"]),
    limit: zod_1.z.number().positive("Limite deve ser maior que zero"),
    closingDay: zod_1.z.number().int().min(1).max(31),
    dueDay: zod_1.z.number().int().min(1).max(31),
    status: zod_1.z.enum(["ACTIVE", "INACTIVE", "BLOCKED"]),
    color: zod_1.z.string().optional(),
    icon: zod_1.z.string().optional(),
});
//# sourceMappingURL=cards.schemas.js.map