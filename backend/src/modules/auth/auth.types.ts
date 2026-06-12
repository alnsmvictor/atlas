import { z } from "zod";
import { loginSchema, refreshTokenSchema, registerSchema } from "./auth.schemas";

export type RegisterDTO = z.infer<typeof registerSchema>;

export type LoginDTO = z.infer<typeof loginSchema>;

export type RefreshTokenDTO = z.infer<typeof refreshTokenSchema>;
