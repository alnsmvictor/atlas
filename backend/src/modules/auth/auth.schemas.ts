import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(3, "Nome deve possuir no mínimo 3 caracteres"),

  email: z.email("Email inválido"),

  password: z.string().min(8, "Senha deve possuir no mínimo 8 caracteres"),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});
