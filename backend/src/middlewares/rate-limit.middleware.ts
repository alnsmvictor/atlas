import { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

import { AuthenticatedRequest } from "../shared/types/authenticated-request";

const MINUTE = 60 * 1000;

const byIp = (req: Request) => ipKeyGenerator(req.ip ?? "");
const byEmail = (req: Request) => {
  const email: unknown = req.body?.email;
  return typeof email === "string" && email.trim() ? email.trim().toLowerCase() : byIp(req);
};

function limiter(options: { minutes: number; limit: number; key: (req: Request) => string; onlyFailures?: boolean }) {
  return rateLimit({
    windowMs: options.minutes * MINUTE,
    limit: options.limit,
    keyGenerator: options.key,
    skipSuccessfulRequests: options.onlyFailures ?? false,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (req, res) => {
      const { resetTime } = (req as Request & { rateLimit: { resetTime?: Date } }).rateLimit;
      const minutes = Math.max(1, Math.ceil(((resetTime?.getTime() ?? Date.now()) - Date.now()) / MINUTE));

      res.status(429).json({
        message: `Muitas tentativas. Tente de novo em ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.`,
      });
    },
  });
}

/** Freio geral de entrar, criar conta e recuperar senha, por endereço. */
export const accessLimiter = limiter({ minutes: 15, limit: 100, key: byIp });
/** Senhas erradas em uma mesma conta, venham de onde vierem. */
export const loginLimiter = limiter({ minutes: 15, limit: 10, key: byEmail, onlyFailures: true });
/** Para ninguém encher a caixa de entrada de outra pessoa. */
export const recoveryLimiter = limiter({ minutes: 60, limit: 5, key: byEmail });
/** Cada leitura faz o servidor abrir uma página de fora. */
export const linkPreviewLimiter = limiter({ minutes: 15, limit: 60, key: (req) => (req as AuthenticatedRequest).userId });
/** Senha atual errada ao trocar senha, trocar e-mail ou excluir a conta. */
export const passwordCheckLimiter = limiter({
  minutes: 15,
  limit: 10,
  key: (req) => (req as AuthenticatedRequest).userId,
  onlyFailures: true,
});
