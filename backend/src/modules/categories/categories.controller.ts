import { Request, Response } from "express";

import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { categoriesService } from "./categories.service";
import { createCategorySchema, updateCategorySchema } from "./categories.schemas";

export class CategoriesController {
  async create(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = createCategorySchema.parse(req.body);

    const category = await categoriesService.create(workspaceId, data);

    return res.status(201).json(category);
  }

  async findAll(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    const categories = await categoriesService.findAll(workspaceId);

    return res.status(200).json(categories);
  }

  async update(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = req.params.id as string;
    const data = updateCategorySchema.parse(req.body);

    const category = await categoriesService.update(id, workspaceId, data);

    return res.status(200).json(category);
  }
}

export const categoriesController = new CategoriesController();
