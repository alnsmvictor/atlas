CREATE TYPE "TransactionKind" AS ENUM (
  'STANDARD',
  'ACCOUNT_BALANCE_ADJUSTMENT',
  'CARD_INVOICE_PAYMENT',
  'SUBSCRIPTION_CHARGE'
);

ALTER TYPE "CardInvoiceStatus" ADD VALUE IF NOT EXISTS 'OVERDUE';

ALTER TABLE "transactions"
  ADD COLUMN "kind" "TransactionKind" NOT NULL DEFAULT 'STANDARD';

ALTER TABLE "card_invoices"
  ADD COLUMN "opening_date" TIMESTAMP(3);

UPDATE "card_invoices"
SET "opening_date" = (
  "closing_date" - INTERVAL '1 month' + INTERVAL '1 day'
)
WHERE "opening_date" IS NULL;

ALTER TABLE "card_invoices"
  ALTER COLUMN "opening_date" SET NOT NULL;

CREATE TABLE "subscription_charges" (
  "id" TEXT NOT NULL,
  "workspace_id" TEXT NOT NULL,
  "subscription_id" TEXT NOT NULL,
  "transaction_id" TEXT NOT NULL,
  "reference_date" TIMESTAMP(3) NOT NULL,
  "amount" DECIMAL(65,30) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "subscription_charges_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "subscription_charges_subscription_id_reference_date_key"
  ON "subscription_charges"("subscription_id", "reference_date");

ALTER TABLE "subscription_charges"
  ADD CONSTRAINT "subscription_charges_workspace_id_fkey"
  FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "subscription_charges"
  ADD CONSTRAINT "subscription_charges_subscription_id_fkey"
  FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "subscription_charges"
  ADD CONSTRAINT "subscription_charges_transaction_id_fkey"
  FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
