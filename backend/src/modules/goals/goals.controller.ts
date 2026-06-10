import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { createGoalSchema, updateGoalSchema } from "./goals.schemas";
import { goalsService } from "./goals.service";

export class GoalsController {
  async create(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = createGoalSchema.parse(req.body);

    const goal = await goalsService.create(workspaceId, data);

    return res.status(201).json(goal);
  }

  async findAll(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    const goals = await goalsService.findAll(workspaceId);

    return res.status(200).json(goals);
  }

  async update(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const data = updateGoalSchema.parse(req.body);

    const goal = await goalsService.update(id, workspaceId, data);

    return res.status(200).json(goal);
  }

  async delete(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const result = await goalsService.delete(id, workspaceId);

    return res.status(200).json(result);
  }
}

export const goalsController = new GoalsController();