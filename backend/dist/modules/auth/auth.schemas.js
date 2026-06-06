"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loginSchema = exports.registerSchema = void 0;
const zod_1 = require("zod");
exports.registerSchema = zod_1.z.object({
    name: zod_1.z.string().min(3, "Nome deve possuir no mínimo 3 caracteres"),
    email: zod_1.z.email("Email inválido"),
    password: zod_1.z.string().min(8, "Senha deve possuir no mínimo 8 caracteres"),
});
exports.loginSchema = zod_1.z.object({
    email: zod_1.z.email(),
    password: zod_1.z.string().min(8),
});
//# sourceMappingURL=auth.schemas.js.map