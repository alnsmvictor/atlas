import { z } from "zod";

export const createAccountSchema = z.object({
  name: z.string().min(2, "Nome da conta deve possuir no minimo 2 caracteres"),
  institution: z.string().optional(),
  type: z.enum(["CHECKING", "SAVINGS", "INVESTMENT", "CASH"]),
  currency: z.string().default("BRL"),
  description: z.string().optional(),
  initialBalance: z.number().default(0),
  color: z.string().optional(),
  icon: z.string().optional(),
});

export const updateAccountSchema = createAccountSchema.extend({
  currentBalance: z.number().optional(),
  isActive: z.boolean().optional(),
});
