import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().min(2, "Nome da categoria deve possuir no minimo 2 caracteres"),
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
  color: z.string().optional(),
  icon: z.string().optional(),
});

export const updateCategorySchema = createCategorySchema;
