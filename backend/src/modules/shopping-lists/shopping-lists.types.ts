import { z } from "zod";
import { checkoutSchema, createShoppingItemSchema, shoppingListSchema, updateShoppingItemSchema } from "./shopping-lists.schemas";

export type ShoppingListDTO = z.infer<typeof shoppingListSchema>;
export type CreateShoppingItemDTO = z.infer<typeof createShoppingItemSchema>;
export type UpdateShoppingItemDTO = z.infer<typeof updateShoppingItemSchema>;
export type CheckoutDTO = z.infer<typeof checkoutSchema>;
