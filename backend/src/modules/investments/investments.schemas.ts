import { z } from "zod";

export const investmentTypeSchema = z.enum([
  "FIXED_INCOME",
  "STOCK",
  "FII",
  "FUND",
  "CRYPTO",
  "TREASURY",
  "OTHER",
]);

export const investmentIndexTypeSchema = z.enum([
  "CDI",
  "SELIC",
  "IPCA",
  "PREFIXED",
  "NONE",
]);

export const investmentStatusSchema = z.enum(["ACTIVE", "REDEEMED", "CLOSED"]);

export const createInvestmentSchema = z.object({
  accountId: z.uuid().optional(),
  name: z.string().min(2, "Nome do investimento deve possuir no minimo 2 caracteres"),
  institution: z.string().optional(),
  type: investmentTypeSchema,
  investedAmount: z.number().min(0, "Valor investido nao pode ser negativo"),
  currentAmount: z.number().min(0, "Valor atual nao pode ser negativo").optional(),
  indexType: investmentIndexTypeSchema.default("NONE"),
  indexPercent: z.number().min(0, "Percentual do indexador nao pode ser negativo").optional(),
  investmentDate: z.coerce.date(),
  maturityDate: z.coerce.date().optional(),
  liquidity: z.string().optional(),
  quantity: z.number().min(0, "Quantidade nao pode ser negativa").optional(),
  averagePrice: z.number().min(0, "Preco medio nao pode ser negativo").optional(),
  notes: z.string().optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
});

export const updateInvestmentSchema = createInvestmentSchema.extend({
  status: investmentStatusSchema,
});

export const contributionSchema = z.object({
  amount: z.number().positive("Valor deve ser maior que zero"),
  referenceDate: z.coerce.date(),
  notes: z.string().optional(),
});

export const updateInvestmentValueSchema = z.object({
  currentAmount: z.number().min(0, "Valor atual nao pode ser negativo"),
});
