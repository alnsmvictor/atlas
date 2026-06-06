import { z } from "zod";
import { createTransactionSchema } from "./transactions.schemas";

export type CreateTransactionDTO = z.infer<typeof createTransactionSchema>;