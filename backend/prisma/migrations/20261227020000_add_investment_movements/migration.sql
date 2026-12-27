-- Aporte e resgate passam a mexer na conta: cada um pode ter a sua transação.
ALTER TYPE "TransactionKind" ADD VALUE IF NOT EXISTS 'INVESTMENT';

ALTER TABLE "investment_contributions"
  ADD COLUMN "transaction_id" TEXT,
  ADD COLUMN "principal_amount" DECIMAL(65,30);

CREATE UNIQUE INDEX "investment_contributions_transaction_id_key" ON "investment_contributions"("transaction_id");

ALTER TABLE "investment_contributions"
  ADD CONSTRAINT "investment_contributions_transaction_id_fkey"
  FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
