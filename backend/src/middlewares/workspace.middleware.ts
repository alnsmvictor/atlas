import { NextFunction, Request, Response } from "express";

import { AppError } from "../shared/errors/AppError";
import { AuthenticatedRequest } from "../shared/types/authenticated-request";
import { workspacesRepository } from "../modules/workspaces/workspaces.repository";

export async function workspaceMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  const workspaceId = req.headers["x-workspace-id"];

  if (!workspaceId || typeof workspaceId !== "string") {
    throw new AppError("Workspace não informado", 400);
  }

  const { userId } = req as AuthenticatedRequest;

  const member = await workspacesRepository.findMember(workspaceId, userId);

  if (!member) {
    throw new AppError("Acesso negado ao workspace", 403);
  }

  (req as AuthenticatedRequest).workspaceId = workspaceId;

  return next();
}