"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateSubscriptionSchema = exports.createSubscriptionSchema = void 0;
const zod_1 = require("zod");
const subscriptionBillingCycleSchema = zod_1.z.enum([
    "MONTHLY",
    "BIMONTHLY",
    "QUARTERLY",
    "SEMIANNUAL",
    "ANNUAL",
]);
const subscriptionStatusSchema = zod_1.z.enum([
    "ACTIVE",
    "PAUSED",
    "CANCELED",
]);
exports.createSubscriptionSchema = zod_1.z.object({
    accountId: zod_1.z.string().uuid().optional(),
    cardId: zod_1.z.string().uuid().optional(),
    categoryId: zod_1.z.string().uuid().optional(),
    name: zod_1.z.string().min(2, "Nome da assinatura deve possuir no minimo 2 caracteres"),
    description: zod_1.z.string().optional(),
    amount: zod_1.z.number().positive("Valor da assinatura deve ser maior que zero"),
    billingCycle: subscriptionBillingCycleSchema,
    nextBillingDate: zod_1.z.coerce.date(),
    color: zod_1.z.string().optional(),
    icon: zod_1.z.string().optional(),
});
exports.updateSubscriptionSchema = exports.createSubscriptionSchema.extend({
    status: subscriptionStatusSchema,
});
//# sourceMappingURL=subscriptions.schemas.js.map