import { z } from "zod";
import { createAccountSchema, updateAccountSchema } from "./accounts.schemas";

export type CreateAccountDTO = z.infer<typeof createAccountSchema>;
export type UpdateAccountDTO = z.infer<typeof updateAccountSchema>;
