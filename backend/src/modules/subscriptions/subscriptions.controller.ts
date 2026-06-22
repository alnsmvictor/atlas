import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { createSubscriptionSchema, updateSubscriptionSchema } from "./subscriptions.schemas";
import { subscriptionsService } from "./subscriptions.service";

export class SubscriptionsController {
  async create(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = createSubscriptionSchema.parse(req.body);

    const subscription = await subscriptionsService.create(workspaceId, data);

    return res.status(201).json(subscription);
  }

  async findAll(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    const subscriptions = await subscriptionsService.findAll(workspaceId);

    return res.status(200).json(subscriptions);
  }

  async update(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const data = updateSubscriptionSchema.parse(req.body);

    const subscription = await subscriptionsService.update(id, workspaceId, data);

    return res.status(200).json(subscription);
  }

  async delete(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const result = await subscriptionsService.delete(id, workspaceId);

    return res.status(200).json(result);
  }
}

export const subscriptionsController = new SubscriptionsController();
