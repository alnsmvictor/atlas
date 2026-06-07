import { Request, Response } from "express";

import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { createTransactionSchema, updateTransactionSchema } from "./transactions.schemas";
import { transactionsService } from "./transactions.service";


export class TransactionsController {
  async create(req: AuthenticatedRequest, res: Response) {
    const { workspaceId } = req;
    const data = createTransactionSchema.parse(req.body);

    const transaction = await transactionsService.create(workspaceId, data);

    return res.status(201).json(transaction);
  }

  async findAll(req: AuthenticatedRequest, res: Response) {
    const { workspaceId } = req;

    const transactions = await transactionsService.findAll(workspaceId);

    return res.status(200).json(transactions);
  }

  update = async (req: AuthenticatedRequest, res: Response) => {
    const { workspaceId } = req;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const data = updateTransactionSchema.parse(req.body);

    const transaction = await transactionsService.update(
      id,
      workspaceId,
      data
    );

    return res.json(transaction);
  };

  delete = async (req: AuthenticatedRequest, res: Response) => {
    const { workspaceId } = req;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const result = await transactionsService.delete(
      id,
      workspaceId
    );

    return res.json(result);
  };
}

export const transactionsController = new TransactionsController();