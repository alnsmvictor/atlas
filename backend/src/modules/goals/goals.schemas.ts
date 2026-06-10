import { z } from "zod";

export const createGoalSchema = z.object({
  name: z.string().min(2, "Nome da meta deve possuir no mínimo 2 caracteres"),
  description: z.string().optional(),
  targetAmount: z.number().positive("Valor da meta deve ser maior que zero"),
  currentAmount: z.number().min(0, "Valor atual não pode ser negativo").default(0),
  dueDate: z.coerce.date().optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
});

export const updateGoalSchema = z.object({
  name: z.string().min(2, "Nome da meta deve possuir no mínimo 2 caracteres"),
  description: z.string().optional(),
  targetAmount: z.number().positive("Valor da meta deve ser maior que zero"),
  currentAmount: z.number().min(0, "Valor atual não pode ser negativo"),
  status: z.enum(["ACTIVE", "COMPLETED", "CANCELED"]),
  dueDate: z.coerce.date().optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
});