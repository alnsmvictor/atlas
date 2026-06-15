import { z } from "zod";
import { createCategorySchema, updateCategorySchema } from "./categories.schemas";

export type CreateCategoryDTO = z.infer<typeof createCategorySchema>;
export type UpdateCategoryDTO = z.infer<typeof updateCategorySchema>;
