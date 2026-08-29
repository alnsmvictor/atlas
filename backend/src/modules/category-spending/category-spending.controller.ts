import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { categorySpendingPeriodQuerySchema, categorySpendingPlanSchema } from "./category-spending.schemas";
import { categorySpendingService } from "./category-spending.service";

export class CategorySpendingController {
  async create(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = categorySpendingPlanSchema.parse(req.body);

    const plan = await categorySpendingService.create(workspaceId, data);

    return res.status(201).json(plan);
  }

  async findByPeriod(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const { month, year } = categorySpendingPeriodQuerySchema.parse(req.query);

    const plan = await categorySpendingService.findByPeriod(workspaceId, month, year);

    return res.status(200).json(plan);
  }

  async update(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const data = categorySpendingPlanSchema.parse(req.body);

    const plan = await categorySpendingService.update(id, workspaceId, data);

    return res.status(200).json(plan);
  }

  async delete(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const result = await categorySpendingService.delete(id, workspaceId);

    return res.status(200).json(result);
  }

  async getCategoryDetails(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const planId = Array.isArray(req.params.planId) ? req.params.planId[0] : req.params.planId;
    const categoryId = Array.isArray(req.params.categoryId) ? req.params.categoryId[0] : req.params.categoryId;

    const details = await categorySpendingService.getCategoryDetails(planId, categoryId, workspaceId);

    return res.status(200).json(details);
  }
}

export const categorySpendingController = new CategorySpendingController();
