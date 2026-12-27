import { z } from "zod";
import { dateOnlySchema } from "../../shared/utils/dates";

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

const investmentSchema = z.object({
  accountId: z.uuid().optional(),
  name: z.string().min(2, "Nome do investimento deve possuir no minimo 2 caracteres"),
  institution: z.string().optional(),
  type: investmentTypeSchema,
  investedAmount: z.number().min(0, "Valor investido nao pode ser negativo"),
  currentAmount: z.number().min(0, "Valor atual nao pode ser negativo").optional(),
  indexType: investmentIndexTypeSchema.default("NONE"),
  indexPercent: z.number().min(0, "Percentual do indexador nao pode ser negativo").optional(),
  investmentDate: dateOnlySchema,
  maturityDate: dateOnlySchema.optional(),
  liquidity: z.string().optional(),
  quantity: z.number().min(0, "Quantidade nao pode ser negativa").optional(),
  averagePrice: z.number().min(0, "Preco medio nao pode ser negativo").optional(),
  notes: z.string().optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
});

/** A conta de onde o dinheiro sai, ou para onde volta. Sem ela, nenhum saldo muda: o valor já estava investido. */
const movementAccountId = z.uuid().optional();

export const createInvestmentSchema = investmentSchema.extend({
  movementAccountId,
});

export const updateInvestmentSchema = investmentSchema.extend({
  status: investmentStatusSchema,
});

export const contributionSchema = z.object({
  amount: z.number().positive("Valor deve ser maior que zero"),
  referenceDate: dateOnlySchema,
  notes: z.string().optional(),
  movementAccountId,
});

export const updateInvestmentValueSchema = z.object({
  currentAmount: z.number().min(0, "Valor atual nao pode ser negativo"),
});
