"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.payCardInvoiceSchema = void 0;
const zod_1 = require("zod");
exports.payCardInvoiceSchema = zod_1.z.object({
    accountId: zod_1.z.string().uuid(),
});
//# sourceMappingURL=card-invoices.schemas.js.map