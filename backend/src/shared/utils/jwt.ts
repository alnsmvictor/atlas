import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../../config/env";

export interface TokenPayload {
  sub: string;
}

export function generateAccessToken(userId: string) {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  };

  return jwt.sign(
    {
      sub: userId,
    },
    env.JWT_SECRET,
    options
  );
}

export function generateRefreshToken(userId: string) {
  const options: SignOptions = {
    expiresIn: env.REFRESH_TOKEN_EXPIRES_IN as SignOptions["expiresIn"],
  };

  return jwt.sign(
    {
      sub: userId,
    },
    env.REFRESH_TOKEN_SECRET,
    options
  );
}

export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, env.REFRESH_TOKEN_SECRET) as TokenPayload;
}
