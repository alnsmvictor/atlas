import { z } from "zod";
import {
  contributionSchema,
  createInvestmentSchema,
  updateInvestmentSchema,
  updateInvestmentValueSchema,
} from "./investments.schemas";

export type InvestmentType =
  | "FIXED_INCOME"
  | "STOCK"
  | "FII"
  | "FUND"
  | "CRYPTO"
  | "TREASURY"
  | "OTHER";

export type InvestmentIndexType =
  | "CDI"
  | "SELIC"
  | "IPCA"
  | "PREFIXED"
  | "NONE";

export type InvestmentStatus = "ACTIVE" | "REDEEMED" | "CLOSED";

export type InvestmentContributionType = "CONTRIBUTION" | "WITHDRAWAL" | "YIELD";

export type CreateInvestmentDTO = z.infer<typeof createInvestmentSchema>;
export type UpdateInvestmentDTO = z.infer<typeof updateInvestmentSchema>;
export type InvestmentContributionDTO = z.infer<typeof contributionSchema>;
export type UpdateInvestmentValueDTO = z.infer<typeof updateInvestmentValueSchema>;
