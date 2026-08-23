import { z } from "zod";

const dateOnlySchema = z.preprocess((value) => {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day, 12);
  }

  return value;
}, z.coerce.date());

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
  categoryId: z.string().uuid().optional(),
  name: z.string().min(2, "Nome da assinatura deve possuir no minimo 2 caracteres"),
  description: z.string().optional(),
  amount: z.number().positive("Valor da assinatura deve ser maior que zero"),
  billingCycle: subscriptionBillingCycleSchema,
  nextBillingDate: dateOnlySchema,
  color: z.string().optional(),
  icon: z.string().optional(),
});

export const updateSubscriptionSchema = createSubscriptionSchema.extend({
  status: subscriptionStatusSchema,
});
