import { z } from "zod";
import { dateOnlySchema } from "../../shared/utils/dates";
import { positiveMoney } from "../../shared/utils/money";

const subscriptionBillingCycleSchema = z.enum([
  "MONTHLY",
  "BIMONTHLY",
  "QUARTERLY",
  "SEMIANNUAL",
  "ANNUAL",
]);

const subscriptionStatusSchema = z.enum([
  "ACTIVE",
  "PAUSED",
  "CANCELED",
]);

export const createSubscriptionSchema = z.object({
  accountId: z.string().uuid().optional(),
  cardId: z.string().uuid().optional(),
  categoryId: z.string().uuid().nullish(),
  name: z.string().min(2, "Nome da assinatura deve possuir no minimo 2 caracteres"),
  description: z.string().nullish(),
  amount: positiveMoney("Valor da assinatura deve ser maior que zero"),
  billingCycle: subscriptionBillingCycleSchema,
  nextBillingDate: dateOnlySchema,
  color: z.string().optional(),
  icon: z.string().optional(),
});

export const updateSubscriptionSchema = createSubscriptionSchema.extend({
  status: subscriptionStatusSchema,
});
