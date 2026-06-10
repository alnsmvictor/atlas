import { z } from "zod";
import { createCardSchema, updateCardSchema } from "./cards.schemas";

export type CreateCardDTO = z.infer<typeof createCardSchema>;
export type UpdateCardDTO = z.infer<typeof updateCardSchema>;