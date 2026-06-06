import { Request, Response } from "express";

import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { createTransactionSchema } from "./transactions.schemas";
import { transactionsService } from "./transactions.service";

export class TransactionsController {
  async create(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = createTransactionSchema.parse(req.body);

    const transaction = await transactionsService.create(workspaceId, data);

    return res.status(201).json(transaction);
  }

  async findAll(req: Request, res: Response) {
  const { workspaceId } = req as AuthenticatedRequest;

  const transactions = await transactionsService.findAll(workspaceId);

  return res.status(200).json(transactions);
}
}

export const transactionsController = new TransactionsController();