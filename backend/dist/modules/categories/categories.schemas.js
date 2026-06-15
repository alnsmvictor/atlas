"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateCategorySchema = exports.createCategorySchema = void 0;
const zod_1 = require("zod");
exports.createCategorySchema = zod_1.z.object({
    name: zod_1.z.string().min(2, "Nome da categoria deve possuir no minimo 2 caracteres"),
    type: zod_1.z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
    color: zod_1.z.string().optional(),
    icon: zod_1.z.string().optional(),
});
exports.updateCategorySchema = exports.createCategorySchema;
//# sourceMappingURL=categories.schemas.js.map