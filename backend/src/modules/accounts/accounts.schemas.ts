import { z } from "zod";
import { moneySchema } from "../../shared/utils/money";

export const createAccountSchema = z.object({
  name: z.string().min(2, "Nome da conta deve possuir no minimo 2 caracteres"),
  institution: z.string().nullish(),
  type: z.enum(["CHECKING", "SAVINGS", "INVESTMENT", "CASH"]),
  currency: z.string().default("BRL"),
  description: z.string().nullish(),
  initialBalance: moneySchema.default(0),
  color: z.string().optional(),
  icon: z.string().optional(),
});

export const updateAccountSchema = createAccountSchema.extend({
  currentBalance: moneySchema.optional(),
  isActive: z.boolean().optional(),
});
