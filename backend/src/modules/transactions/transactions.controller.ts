import { Request, Response } from "express";

import { dueService } from "../due/due.service";
import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { createTransactionSchema, updateTransactionSchema } from "./transactions.schemas";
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

    await dueService.run(workspaceId);
    const transactions = await transactionsService.findAll(workspaceId);

    return res.status(200).json(transactions);
  }

  update = async (req: Request, res: Response) => {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const data = updateTransactionSchema.parse(req.body);

    const transaction = await transactionsService.update(
      id,
      workspaceId,
      data
    );

    return res.json(transaction);
  };

  delete = async (req: Request, res: Response) => {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const result = await transactionsService.delete(
      id,
      workspaceId
    );

    return res.json(result);
  };
}

export const transactionsController = new TransactionsController();
