import { Request, Response } from "express";

import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { dashboardService } from "./dashboard.service";

export class DashboardController {
  async summary(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    const summary = await dashboardService.summary(workspaceId);

    return res.status(200).json(summary);
  }

  async overview(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    const overview = await dashboardService.overview(workspaceId);

    return res.status(200).json(overview);
  }
}

export const dashboardController = new DashboardController();