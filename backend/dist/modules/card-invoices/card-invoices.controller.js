"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardInvoicesController = exports.CardInvoicesController = void 0;
const card_invoices_service_1 = require("./card-invoices.service");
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
}
exports.CardInvoicesController = CardInvoicesController;
exports.cardInvoicesController = new CardInvoicesController();
//# sourceMappingURL=card-invoices.controller.js.map