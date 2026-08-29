"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.categorySpendingPeriodQuerySchema = exports.categorySpendingPlanSchema = void 0;
const zod_1 = require("zod");
const categorySpendingItemSchema = zod_1.z.object({
    categoryId: zod_1.z.string().uuid("Categoria invalida"),
    percentage: zod_1.z.number().positive("Percentual deve ser maior que zero").max(100, "Percentual nao pode passar de 100"),
});
exports.categorySpendingPlanSchema = zod_1.z.object({
    referenceMonth: zod_1.z.number().int().min(1, "Mes deve estar entre 1 e 12").max(12, "Mes deve estar entre 1 e 12"),
    referenceYear: zod_1.z.number().int().min(2000, "Ano invalido").max(2100, "Ano invalido"),
    baseAmount: zod_1.z.number().positive("Valor-base deve ser maior que zero"),
    categories: zod_1.z.array(categorySpendingItemSchema).min(1, "Informe pelo menos uma categoria"),
}).superRefine((data, context) => {
    const categoryIds = new Set();
    let totalPercentage = 0;
    data.categories.forEach((category, index) => {
        if (categoryIds.has(category.categoryId)) {
            context.addIssue({
                code: "custom",
                path: ["categories", index, "categoryId"],
                message: "Categoria duplicada no planejamento",
            });
        }
        categoryIds.add(category.categoryId);
        totalPercentage += category.percentage;
    });
    if (totalPercentage > 100) {
        context.addIssue({
            code: "custom",
            path: ["categories"],
            message: "A soma dos percentuais nao pode ultrapassar 100%",
        });
    }
});
exports.categorySpendingPeriodQuerySchema = zod_1.z.object({
    month: zod_1.z.coerce.number().int().min(1).max(12),
    year: zod_1.z.coerce.number().int().min(2000).max(2100),
});
//# sourceMappingURL=category-spending.schemas.js.map