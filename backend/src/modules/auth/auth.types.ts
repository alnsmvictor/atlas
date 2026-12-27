import { z } from "zod";
import {
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
} from "./auth.schemas";

export type RegisterDTO = z.infer<typeof registerSchema>;

export type LoginDTO = z.infer<typeof loginSchema>;

export type RefreshTokenDTO = z.infer<typeof refreshTokenSchema>;

export type ForgotPasswordDTO = z.infer<typeof forgotPasswordSchema>;

export type ResetPasswordDTO = z.infer<typeof resetPasswordSchema>;
