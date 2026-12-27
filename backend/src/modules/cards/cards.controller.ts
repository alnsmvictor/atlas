import { Request, Response } from "express";

import { dueService } from "../due/due.service";
import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { createCardSchema, updateCardSchema } from "./cards.schemas";
import { cardsService } from "./cards.service";

export class CardsController {
  async create(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = createCardSchema.parse(req.body);

    const card = await cardsService.create(workspaceId, data);

    return res.status(201).json(card);
  }

  async findAll(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    await dueService.run(workspaceId);
    const cards = await cardsService.findAll(workspaceId);

    return res.status(200).json(cards);
  }

  async update(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const data = updateCardSchema.parse(req.body);

    const card = await cardsService.update(id, workspaceId, data);

    return res.status(200).json(card);
  }

  async delete(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const result = await cardsService.delete(id, workspaceId);

    return res.status(200).json(result);
  }
}

export const cardsController = new CardsController();