import { z } from "zod";
import { dateOnlySchema } from "../../shared/utils/dates";
import { positiveMoney } from "../../shared/utils/money";

export const createTransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
  amount: positiveMoney("Valor deve ser maior que zero"),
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
  amount: positiveMoney("Valor deve ser maior que zero"),
  description: z.string().min(2, "Descrição deve possuir no mínimo 2 caracteres"),
  sourceAccountId: z.string().uuid().optional(),
  destinationAccountId: z.string().uuid().optional(),
  cardId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  notes: z.string().optional(),
  transactionDate: dateOnlySchema,
  installmentsCount: z.number().int().min(1).max(48).optional(),
});
