import { z } from "zod";

/** Sempre em minúsculas: "Ana@x.com" e "ana@x.com" são a mesma conta. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Email inválido"));

export const newPasswordSchema = z
  .string()
  .min(8, "Senha deve possuir no mínimo 8 caracteres")
  // O bcrypt ignora o que passa de 72 bytes, e a pessoa acharia que a senha inteira está valendo.
  .refine((password) => Buffer.byteLength(password) <= 72, "Senha longa demais. Use até 72 caracteres");

export const registerSchema = z.object({
  name: z.string().trim().min(3, "Nome deve possuir no mínimo 3 caracteres"),

  email: emailSchema,

  password: newPasswordSchema,
});

export const loginSchema = z.object({
  // Sem mudar as letras: duas contas antigas podem ter o mesmo e-mail escrito de formas diferentes.
  email: z.string().trim().pipe(z.email()),
  password: z.string().min(1),
  remember: z.boolean().default(false),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: newPasswordSchema,
});
