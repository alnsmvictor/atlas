import { z } from "zod";
import { registerSchema, loginSchema } from "./auth.schemas";
export type RegisterDTO = z.infer<typeof registerSchema>;
export type LoginDTO = z.infer<typeof loginSchema>;
//# sourceMappingURL=auth.types.d.ts.map