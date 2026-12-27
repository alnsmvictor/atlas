import { z } from "zod";
import { dateOnlySchema } from "../../shared/utils/dates";
import { nonNegativeMoney, positiveMoney } from "../../shared/utils/money";

export const createGoalSchema = z.object({
  name: z.string().min(2, "Nome da meta deve possuir no mínimo 2 caracteres"),
  description: z.string().nullish(),
  targetAmount: positiveMoney("Valor da meta deve ser maior que zero"),
  currentAmount: nonNegativeMoney("Valor atual não pode ser negativo").default(0),
  dueDate: dateOnlySchema.nullish(),
  color: z.string().optional(),
  icon: z.string().optional(),
});

export const updateGoalSchema = z.object({
  name: z.string().min(2, "Nome da meta deve possuir no mínimo 2 caracteres"),
  description: z.string().nullish(),
  targetAmount: positiveMoney("Valor da meta deve ser maior que zero"),
  currentAmount: nonNegativeMoney("Valor atual não pode ser negativo"),
  status: z.enum(["ACTIVE", "COMPLETED", "CANCELED"]),
  dueDate: dateOnlySchema.nullish(),
  color: z.string().optional(),
  icon: z.string().optional(),
});