import { z } from "zod";
import { positiveMoney } from "../../shared/utils/money";

export const createCardSchema = z.object({
  accountId: z.string().uuid().nullish(),
  name: z.string().min(2, "Nome do cartão deve possuir no mínimo 2 caracteres"),
  institution: z.string().nullish(),
  brand: z.enum(["VISA", "MASTERCARD", "ELO", "AMEX", "HIPERCARD", "OTHER"]),
  limit: positiveMoney("Limite deve ser maior que zero"),
  closingDay: z.number().int().min(1).max(31),
  dueDay: z.number().int().min(1).max(31),
  color: z.string().optional(),
  icon: z.string().optional(),
});

export const updateCardSchema = z.object({
  accountId: z.string().uuid().nullish(),
  name: z.string().min(2, "Nome do cartão deve possuir no mínimo 2 caracteres"),
  institution: z.string().nullish(),
  brand: z.enum(["VISA", "MASTERCARD", "ELO", "AMEX", "HIPERCARD", "OTHER"]),
  limit: positiveMoney("Limite deve ser maior que zero"),
  closingDay: z.number().int().min(1).max(31),
  dueDay: z.number().int().min(1).max(31),
  status: z.enum(["ACTIVE", "INACTIVE", "BLOCKED"]),
  color: z.string().optional(),
  icon: z.string().optional(),
});