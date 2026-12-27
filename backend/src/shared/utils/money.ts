import { z } from "zod";

export const toCents = (value: unknown) => Math.round(Number(value ?? 0) * 100);

/** Sempre em centavos inteiros: uma fração de centavo deixaria saldos e faturas sem fechar. */
export const moneySchema = z.number().transform((value) => Math.round(value * 100) / 100);

export const positiveMoney = (message: string) => moneySchema.refine((value) => value > 0, message);
export const nonNegativeMoney = (message: string) => moneySchema.refine((value) => value >= 0, message);
