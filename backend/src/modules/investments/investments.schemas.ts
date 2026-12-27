import { z } from "zod";
import { atNoon, dateOnlySchema, today } from "../../shared/utils/dates";
import { nonNegativeMoney, positiveMoney } from "../../shared/utils/money";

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
  investedAmount: nonNegativeMoney("Valor investido nao pode ser negativo"),
  currentAmount: nonNegativeMoney("Valor atual nao pode ser negativo").optional(),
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

/** Aporte e resgate valem na hora, então não dá para lançar um que ainda não aconteceu. */
const pastDateSchema = dateOnlySchema.refine((date) => atNoon(date) <= today(), "A data não pode ser futura");

/** A conta de onde o dinheiro sai, ou para onde volta. Sem ela, nenhum saldo muda: o valor já estava investido. */
const movementAccountId = z.uuid().optional();

export const createInvestmentSchema = investmentSchema.extend({
  investmentDate: pastDateSchema,
  movementAccountId,
});

export const updateInvestmentSchema = investmentSchema.extend({
  status: investmentStatusSchema,
});

export const contributionSchema = z.object({
  amount: positiveMoney("Valor deve ser maior que zero"),
  referenceDate: pastDateSchema,
  notes: z.string().optional(),
  movementAccountId,
});

export const updateInvestmentValueSchema = z.object({
  currentAmount: nonNegativeMoney("Valor atual nao pode ser negativo"),
});
