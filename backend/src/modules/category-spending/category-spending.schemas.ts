import { z } from "zod";
import { positiveMoney } from "../../shared/utils/money";

const categorySpendingItemSchema = z.object({
  categoryId: z.string().uuid("Categoria invalida"),
  percentage: z.number().positive("Percentual deve ser maior que zero").max(100, "Percentual nao pode passar de 100"),
});

export const categorySpendingPlanSchema = z.object({
  referenceMonth: z.number().int().min(1, "Mes deve estar entre 1 e 12").max(12, "Mes deve estar entre 1 e 12"),
  referenceYear: z.number().int().min(2000, "Ano invalido").max(2100, "Ano invalido"),
  baseAmount: positiveMoney("Valor-base deve ser maior que zero"),
  categories: z.array(categorySpendingItemSchema).min(1, "Informe pelo menos uma categoria"),
}).superRefine((data, context) => {
  const categoryIds = new Set<string>();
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

  // Folga para a soma de decimais: 33,4 + 33,3 + 33,3 pode passar de 100 por um fio.
  if (totalPercentage > 100.000001) {
    context.addIssue({
      code: "custom",
      path: ["categories"],
      message: "A soma dos percentuais nao pode ultrapassar 100%",
    });
  }
});

export const categorySpendingPeriodQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});
