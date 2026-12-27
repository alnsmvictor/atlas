import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../shared/errors/AppError";

export function notFoundMiddleware(_req: Request, res: Response) {
  return res.status(404).json({
    message: "Endereço não encontrado",
  });
}

export function errorMiddleware(
  error: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      message: error.message,
    });
  }

  if (error instanceof ZodError) {
    return res.status(400).json({
      message: "Erro de validação",
      errors: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  // Corpo malformado ou grande demais: o erro é de quem chamou, não da API.
  const { status } = error as Error & { status?: number };

  if (status && status >= 400 && status < 500) {
    return res.status(status).json({
      message: "Requisição inválida",
    });
  }

  console.error(error);

  return res.status(500).json({
    message: "Internal server error",
  });
}
