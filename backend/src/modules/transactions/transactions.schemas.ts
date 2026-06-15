import { z } from "zod";

const dateOnlySchema = z.preprocess((value) => {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day, 12);
  }

  return value;
}, z.coerce.date());

export const createTransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
  amount: z.number().positive("Valor deve ser maior que zero"),
  description: z.string().min(2, "Descrição deve possuir no mínimo 2 caracteres"),
  sourceAccountId: z.string().uuid().optional(),
  destinationAccountId: z.string().uuid().optional(),
  cardId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  notes: z.string().optional(),
  transactionDate: dateOnlySchema,
  installmentsCount: z.number().int().min(1).max(48).optional(),
});

export const updateTransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
  amount: z.number().positive("Valor deve ser maior que zero"),
  description: z.string().min(2, "Descrição deve possuir no mínimo 2 caracteres"),
  sourceAccountId: z.string().uuid().optional(),
  destinationAccountId: z.string().uuid().optional(),
  cardId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  notes: z.string().optional(),
  transactionDate: dateOnlySchema,
  installmentsCount: z.number().int().min(1).max(48).optional(),
});
