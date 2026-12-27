import { z } from "zod";
import { emailSchema, newPasswordSchema } from "../auth/auth.schemas";

export const updateUserProfileSchema = z.object({
  name: z.string().trim().min(2, "Nome deve possuir no mínimo 2 caracteres"),
  email: emailSchema,
  /** Só é pedida quando o e-mail muda. */
  currentPassword: z.string().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Informe sua senha atual"),
  newPassword: newPasswordSchema,
});

export const deleteAccountSchema = z.object({
  currentPassword: z.string().optional(),
});
