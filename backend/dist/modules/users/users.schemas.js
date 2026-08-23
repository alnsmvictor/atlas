"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateUserProfileSchema = void 0;
const zod_1 = require("zod");
exports.updateUserProfileSchema = zod_1.z.object({
    name: zod_1.z.string().min(2, "Nome deve possuir no minimo 2 caracteres"),
    email: zod_1.z.string().email("Email invalido"),
});
//# sourceMappingURL=users.schemas.js.map