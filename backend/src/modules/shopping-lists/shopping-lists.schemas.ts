import { z } from "zod";
import { dateOnlySchema } from "../../shared/utils/dates";
import { positiveMoney } from "../../shared/utils/money";

const itemName = z.string().trim().min(1, "Informe o nome do item").max(80, "Use até 80 caracteres no nome do item");
const quantity = z.string().trim().max(40, "Use até 40 caracteres na quantidade").nullish().transform((value) => (value === "" ? null : value));
/** Só http(s): o link vira um botão na tela. */
const link = z
  .string()
  .trim()
  .max(2000, "Este link é longo demais")
  .refine((value) => /^https?:\/\/[^\s/]+\.[^\s/]+/i.test(value) && URL.canParse(value), "Este link não é válido")
  .nullish();
const photo = z.string().max(1_500_000, "Esta foto é grande demais").nullish();
const price = positiveMoney("Preço deve ser maior que zero").nullish();

export const shoppingListSchema = z.object({
  name: z.string().trim().min(2, "Nome da lista deve possuir no mínimo 2 caracteres").max(60, "Use até 60 caracteres no nome da lista"),
  categoryId: z.string().uuid("Escolha a categoria da lista"),
});

export const createShoppingItemSchema = z.object({
  name: itemName,
  quantity,
  expectedPrice: price,
  link,
  photo,
});

/** Só o que vier muda: marcar um item no mercado não reenvia o resto dele. */
export const updateShoppingItemSchema = z.object({
  name: itemName.optional(),
  quantity,
  expectedPrice: price,
  actualPrice: price,
  link,
  photo,
  status: z.enum(["PENDING", "IN_CART", "LATER"]).optional(),
});

export const linkPreviewSchema = z.object({
  link: z.string().trim().min(1, "Cole o link do anúncio").max(2000, "Este link é longo demais"),
  /** O que o botão Salvar no Atlas já leu na página aberta: a loja não é visitada de novo. */
  page: z
    .object({
      title: z.string().max(300).nullable(),
      price: z.string().max(40).nullable(),
      photos: z.array(z.string().max(2000)).max(3),
    })
    .optional(),
});

export const checkoutSchema = z.object({
  /** O total que a pessoa viu. Se o carrinho mudou em outro aparelho, a compra não é lançada. */
  total: positiveMoney("Coloque algum item no carrinho antes de finalizar"),
  accountId: z.string().uuid().optional(),
  cardId: z.string().uuid().optional(),
  installmentsCount: z.number().int().min(1).max(48).optional(),
  transactionDate: dateOnlySchema,
});
