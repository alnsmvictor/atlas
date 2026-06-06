import { Request, Response } from "express";

import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { workspacesService } from "./workspaces.service";

export class WorkspacesController {
  async findAll(req: Request, res: Response) {
    const { userId } = req as AuthenticatedRequest;

    const workspaces = await workspacesService.findAllByUser(userId);

    return res.status(200).json(workspaces);
  }
}

export const workspacesController = new WorkspacesController();