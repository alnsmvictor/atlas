CREATE TYPE "InvestmentType" AS ENUM (
  'FIXED_INCOME',
  'STOCK',
  'FII',
  'FUND',
  'CRYPTO',
  'TREASURY',
  'OTHER'
);

CREATE TYPE "InvestmentIndexType" AS ENUM (
  'CDI',
  'SELIC',
  'IPCA',
  'PREFIXED',
  'NONE'
);

CREATE TYPE "InvestmentStatus" AS ENUM (
  'ACTIVE',
  'REDEEMED',
  'CLOSED'
);

CREATE TYPE "InvestmentContributionType" AS ENUM (
  'CONTRIBUTION',
  'WITHDRAWAL',
  'YIELD'
);

CREATE TABLE "investments" (
  "id" TEXT NOT NULL,
  "workspace_id" TEXT NOT NULL,
  "account_id" TEXT,
  "name" TEXT NOT NULL,
  "institution" TEXT,
  "type" "InvestmentType" NOT NULL,
  "invested_amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
  "current_amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
  "index_type" "InvestmentIndexType" NOT NULL DEFAULT 'NONE',
  "index_percent" DECIMAL(65,30),
  "investment_date" TIMESTAMP(3) NOT NULL,
  "maturity_date" TIMESTAMP(3),
  "liquidity" TEXT,
  "quantity" DECIMAL(65,30),
  "average_price" DECIMAL(65,30),
  "notes" TEXT,
  "status" "InvestmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "color" TEXT,
  "icon" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "investments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "investment_contributions" (
  "id" TEXT NOT NULL,
  "workspace_id" TEXT NOT NULL,
  "investment_id" TEXT NOT NULL,
  "type" "InvestmentContributionType" NOT NULL,
  "amount" DECIMAL(65,30) NOT NULL,
  "reference_date" TIMESTAMP(3) NOT NULL,
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "investment_contributions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "investment_contributions_investment_id_idx"
  ON "investment_contributions"("investment_id");

ALTER TABLE "investments"
  ADD CONSTRAINT "investments_workspace_id_fkey"
  FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "investments"
  ADD CONSTRAINT "investments_account_id_fkey"
  FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "investment_contributions"
  ADD CONSTRAINT "investment_contributions_workspace_id_fkey"
  FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "investment_contributions"
  ADD CONSTRAINT "investment_contributions_investment_id_fkey"
  FOREIGN KEY ("investment_id") REFERENCES "investments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
