"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateInvestmentValueSchema = exports.contributionSchema = exports.updateInvestmentSchema = exports.createInvestmentSchema = exports.investmentStatusSchema = exports.investmentIndexTypeSchema = exports.investmentTypeSchema = void 0;
const zod_1 = require("zod");
exports.investmentTypeSchema = zod_1.z.enum([
    "FIXED_INCOME",
    "STOCK",
    "FII",
    "FUND",
    "CRYPTO",
    "TREASURY",
    "OTHER",
]);
exports.investmentIndexTypeSchema = zod_1.z.enum([
    "CDI",
    "SELIC",
    "IPCA",
    "PREFIXED",
    "NONE",
]);
exports.investmentStatusSchema = zod_1.z.enum(["ACTIVE", "REDEEMED", "CLOSED"]);
exports.createInvestmentSchema = zod_1.z.object({
    accountId: zod_1.z.uuid().optional(),
    name: zod_1.z.string().min(2, "Nome do investimento deve possuir no minimo 2 caracteres"),
    institution: zod_1.z.string().optional(),
    type: exports.investmentTypeSchema,
    investedAmount: zod_1.z.number().min(0, "Valor investido nao pode ser negativo"),
    currentAmount: zod_1.z.number().min(0, "Valor atual nao pode ser negativo").optional(),
    indexType: exports.investmentIndexTypeSchema.default("NONE"),
    indexPercent: zod_1.z.number().min(0, "Percentual do indexador nao pode ser negativo").optional(),
    investmentDate: zod_1.z.coerce.date(),
    maturityDate: zod_1.z.coerce.date().optional(),
    liquidity: zod_1.z.string().optional(),
    quantity: zod_1.z.number().min(0, "Quantidade nao pode ser negativa").optional(),
    averagePrice: zod_1.z.number().min(0, "Preco medio nao pode ser negativo").optional(),
    notes: zod_1.z.string().optional(),
    color: zod_1.z.string().optional(),
    icon: zod_1.z.string().optional(),
});
exports.updateInvestmentSchema = exports.createInvestmentSchema.extend({
    status: exports.investmentStatusSchema,
});
exports.contributionSchema = zod_1.z.object({
    amount: zod_1.z.number().positive("Valor deve ser maior que zero"),
    referenceDate: zod_1.z.coerce.date(),
    notes: zod_1.z.string().optional(),
});
exports.updateInvestmentValueSchema = zod_1.z.object({
    currentAmount: zod_1.z.number().min(0, "Valor atual nao pode ser negativo"),
});
//# sourceMappingURL=investments.schemas.js.map