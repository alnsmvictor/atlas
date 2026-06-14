import { Request, Response } from "express";

import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { cardInvoicesService } from "./card-invoices.service";
import { payCardInvoiceSchema } from "./card-invoices.schemas";

export class CardInvoicesController {
  async findAllByCard(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const cardId = Array.isArray(req.params.cardId) ? req.params.cardId[0] : req.params.cardId;
    if (!cardId) {
      return res.status(400).json({ error: "cardId is required" });
    }

    const invoices = await cardInvoicesService.findAllByCard(cardId, workspaceId);

    return res.status(200).json(invoices);
  }

  async pay(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const invoiceId = Array.isArray(req.params.invoiceId) ? req.params.invoiceId[0] : req.params.invoiceId;

    if (!invoiceId) {
      return res.status(400).json({ error: "invoiceId is required" });
    }

    const data = payCardInvoiceSchema.parse(req.body);
    const invoice = await cardInvoicesService.pay(invoiceId, workspaceId, data.accountId);

    return res.status(200).json(invoice);
  }
}

export const cardInvoicesController = new CardInvoicesController();
