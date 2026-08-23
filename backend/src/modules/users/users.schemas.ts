import { z } from "zod";

export const updateUserProfileSchema = z.object({
  name: z.string().min(2, "Nome deve possuir no minimo 2 caracteres"),
  email: z.string().email("Email invalido"),
});
