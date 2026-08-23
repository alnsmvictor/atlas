"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateAccountSchema = exports.createAccountSchema = void 0;
const zod_1 = require("zod");
exports.createAccountSchema = zod_1.z.object({
    name: zod_1.z.string().min(2, "Nome da conta deve possuir no minimo 2 caracteres"),
    institution: zod_1.z.string().optional(),
    type: zod_1.z.enum(["CHECKING", "SAVINGS", "INVESTMENT", "CASH"]),
    currency: zod_1.z.string().default("BRL"),
    description: zod_1.z.string().optional(),
    initialBalance: zod_1.z.number().default(0),
    color: zod_1.z.string().optional(),
    icon: zod_1.z.string().optional(),
});
exports.updateAccountSchema = exports.createAccountSchema.extend({
    currentBalance: zod_1.z.number().optional(),
    isActive: zod_1.z.boolean().optional(),
});
//# sourceMappingURL=accounts.schemas.js.map