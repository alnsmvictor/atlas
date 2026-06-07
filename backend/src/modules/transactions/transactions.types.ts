import { z } from "zod";
import { createTransactionSchema, updateTransactionSchema } from "./transactions.schemas";

export type CreateTransactionDTO = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionDTO = z.infer<typeof updateTransactionSchema>;