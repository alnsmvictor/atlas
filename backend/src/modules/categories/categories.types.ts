import { z } from "zod";
import { createCategorySchema } from "./categories.schemas";

export type CreateCategoryDTO = z.infer<typeof createCategorySchema>;