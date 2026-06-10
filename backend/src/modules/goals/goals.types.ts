import { z } from "zod";
import { createGoalSchema, updateGoalSchema } from "./goals.schemas";

export type CreateGoalDTO = z.infer<typeof createGoalSchema>;
export type UpdateGoalDTO = z.infer<typeof updateGoalSchema>;