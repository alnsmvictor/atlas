import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

import { env } from "../config/env";
import { AppError } from "../shared/errors/AppError";
import { AuthenticatedRequest } from "../shared/types/authenticated-request";

interface TokenPayload {
  sub: string;
}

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

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as TokenPayload;

    (req as AuthenticatedRequest).userId = decoded.sub;

    return next();
  } catch {
    throw new AppError("Token inválido", 401);
  }
}