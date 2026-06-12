import { z } from "zod";

export const createTransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
  amount: z.number().positive("Valor deve ser maior que zero"),
  description: z.string().min(2, "Descrição deve possuir no mínimo 2 caracteres"),
  sourceAccountId: z.string().uuid().optional(),
  destinationAccountId: z.string().uuid().optional(),
  cardId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  notes: z.string().optional(),
  transactionDate: z.coerce.date(),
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
  transactionDate: z.coerce.date(),
  installmentsCount: z.number().int().min(1).max(48).optional(),
});