import { z } from "zod";

export const payCardInvoiceSchema = z.object({
  accountId: z.string().uuid(),
});
