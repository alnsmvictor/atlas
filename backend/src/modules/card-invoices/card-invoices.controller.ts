import { Request, Response } from "express";

import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { cardInvoicesService } from "./card-invoices.service";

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
}

export const cardInvoicesController = new CardInvoicesController();