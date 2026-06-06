import { z } from "zod";
import { createAccountSchema } from "./accounts.schemas";

export type CreateAccountDTO = z.infer<typeof createAccountSchema>;