import { NextFunction, Request, Response } from "express";

import { AppError } from "../shared/errors/AppError";
import { AuthenticatedRequest } from "../shared/types/authenticated-request";
import { TokenPayload, verifyAccessToken } from "../shared/utils/jwt";

export function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    throw new AppError("Token não informado", 401);
  }

  const [, token] = authHeader.split(" ");

  if (!token) {
    throw new AppError("Token inválido", 401);
  }

  let payload: TokenPayload;

  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new AppError("Token inválido", 401);
  }

  (req as AuthenticatedRequest).userId = payload.sub;
  (req as AuthenticatedRequest).sessionId = payload.sid;

  return next();
}
