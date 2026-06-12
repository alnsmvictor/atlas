"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateGoalSchema = exports.createGoalSchema = void 0;
const zod_1 = require("zod");
exports.createGoalSchema = zod_1.z.object({
    name: zod_1.z.string().min(2, "Nome da meta deve possuir no mínimo 2 caracteres"),
    description: zod_1.z.string().optional(),
    targetAmount: zod_1.z.number().positive("Valor da meta deve ser maior que zero"),
    currentAmount: zod_1.z.number().min(0, "Valor atual não pode ser negativo").default(0),
    dueDate: zod_1.z.coerce.date().optional(),
    color: zod_1.z.string().optional(),
    icon: zod_1.z.string().optional(),
});
exports.updateGoalSchema = zod_1.z.object({
    name: zod_1.z.string().min(2, "Nome da meta deve possuir no mínimo 2 caracteres"),
    description: zod_1.z.string().optional(),
    targetAmount: zod_1.z.number().positive("Valor da meta deve ser maior que zero"),
    currentAmount: zod_1.z.number().min(0, "Valor atual não pode ser negativo"),
    status: zod_1.z.enum(["ACTIVE", "COMPLETED", "CANCELED"]),
    dueDate: zod_1.z.coerce.date().optional(),
    color: zod_1.z.string().optional(),
    icon: zod_1.z.string().optional(),
});
//# sourceMappingURL=goals.schemas.js.map