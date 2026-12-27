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

export type InvestmentStatus =
  | "ACTIVE"
  | "REDEEMED"
  | "CLOSED";

export type InvestmentContributionType =
  | "CONTRIBUTION"
  | "WITHDRAWAL"
  | "YIELD";

export interface InvestmentAccount {
  id: string;
  name: string;
  institution: string | null;
}

export interface Investment {
  id: string;
  workspaceId: string;
  accountId: string | null;
  name: string;
  institution: string | null;
  type: InvestmentType;
  investedAmount: string;
  currentAmount: string;
  indexType: InvestmentIndexType;
  indexPercent: string | null;
  investmentDate: string;
  maturityDate: string | null;
  liquidity: string | null;
  quantity: string | null;
  averagePrice: string | null;
  notes: string | null;
  status: InvestmentStatus;
  color: string | null;
  icon: string | null;
  yieldAmount: number;
  profitability: number;
  /** Lucro ou prejuízo que já saiu nos resgates. */
  realizedYield?: number;
  createdAt: string;
  updatedAt: string;
  account?: InvestmentAccount | null;
}

export interface InvestmentSummary {
  totalInvested: number;
  currentPortfolioValue: number;
  totalYield: number;
  profitability: number;
  activeInvestments: number;
}

export interface InvestmentDistributionItem {
  type: InvestmentType;
  amount: number;
  percentage: number;
}

export interface InvestmentContribution {
  id: string;
  investmentId: string;
  type: InvestmentContributionType;
  amount: string;
  referenceDate: string;
  notes: string | null;
  createdAt: string;
}

export interface CreateInvestmentRequest {
  accountId?: string;
  name: string;
  institution?: string;
  type: InvestmentType;
  investedAmount: number;
  currentAmount?: number;
  indexType?: InvestmentIndexType;
  indexPercent?: number;
  investmentDate: string;
  maturityDate?: string;
  liquidity?: string;
  quantity?: number;
  averagePrice?: number;
  notes?: string;
  color?: string;
  icon?: string;
  /** De onde o dinheiro sai. Sem conta, o valor já estava investido e nenhum saldo muda. */
  movementAccountId?: string;
}

export interface UpdateInvestmentRequest extends Omit<CreateInvestmentRequest, "movementAccountId"> {
  status: InvestmentStatus;
}

export interface AddContributionRequest {
  amount: number;
  referenceDate: string;
  notes?: string;
  /** A conta que paga o aporte ou recebe o resgate. Sem ela, nenhum saldo muda. */
  movementAccountId?: string;
}

export type WithdrawInvestmentRequest = AddContributionRequest;

export interface UpdateInvestmentValueRequest {
  currentAmount: number;
}
