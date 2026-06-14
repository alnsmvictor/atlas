"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardInvoicesController = exports.CardInvoicesController = void 0;
const card_invoices_service_1 = require("./card-invoices.service");
const card_invoices_schemas_1 = require("./card-invoices.schemas");
class CardInvoicesController {
    async findAllByCard(req, res) {
        const { workspaceId } = req;
        const cardId = Array.isArray(req.params.cardId) ? req.params.cardId[0] : req.params.cardId;
        if (!cardId) {
            return res.status(400).json({ error: "cardId is required" });
        }
        const invoices = await card_invoices_service_1.cardInvoicesService.findAllByCard(cardId, workspaceId);
        return res.status(200).json(invoices);
    }
    async pay(req, res) {
        const { workspaceId } = req;
        const invoiceId = Array.isArray(req.params.invoiceId) ? req.params.invoiceId[0] : req.params.invoiceId;
        if (!invoiceId) {
            return res.status(400).json({ error: "invoiceId is required" });
        }
        const data = card_invoices_schemas_1.payCardInvoiceSchema.parse(req.body);
        const invoice = await card_invoices_service_1.cardInvoicesService.pay(invoiceId, workspaceId, data.accountId);
        return res.status(200).json(invoice);
    }
}
exports.CardInvoicesController = CardInvoicesController;
exports.cardInvoicesController = new CardInvoicesController();
//# sourceMappingURL=card-invoices.controller.js.map