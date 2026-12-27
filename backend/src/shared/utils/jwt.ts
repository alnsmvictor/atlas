import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../../config/env";

export interface TokenPayload {
  sub: string;
  /** A sessão em que o token foi criado. */
  sid: string;
}

export function generateAccessToken(payload: TokenPayload) {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"] });
}

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
}

export function generateRefreshToken(payload: TokenPayload, durationDays: number) {
  return jwt.sign(payload, env.REFRESH_TOKEN_SECRET, { expiresIn: `${durationDays}d` });
}

export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, env.REFRESH_TOKEN_SECRET) as TokenPayload;
}
