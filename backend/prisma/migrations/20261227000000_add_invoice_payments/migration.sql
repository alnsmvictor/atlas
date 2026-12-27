-- Quanto já foi pago de cada fatura e qual pagamento pertence a qual fatura.
ALTER TABLE "card_invoices"
  ADD COLUMN "paid_amount" DECIMAL(65,30) NOT NULL DEFAULT 0;

ALTER TABLE "transactions"
  ADD COLUMN "card_invoice_id" TEXT;

ALTER TABLE "transactions"
  ADD CONSTRAINT "transactions_card_invoice_id_fkey"
  FOREIGN KEY ("card_invoice_id") REFERENCES "card_invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "transactions_card_invoice_id_idx" ON "transactions"("card_invoice_id");

-- Pagamentos antigos só guardavam a fatura no texto. Liga apenas quando o texto aponta para uma única fatura.
WITH "matches" AS (
  SELECT "t"."id" AS "transaction_id", MIN("i"."id") AS "invoice_id"
  FROM "transactions" "t"
  JOIN "card_invoices" "i" ON "i"."workspace_id" = "t"."workspace_id" AND "i"."status" = 'PAID'
  JOIN "cards" "c" ON "c"."id" = "i"."card_id"
  WHERE "t"."kind" = 'CARD_INVOICE_PAYMENT'
    AND "t"."description" = 'Pagamento de fatura ' || "c"."name"
    AND "t"."notes" = 'Pagamento da fatura ' || "i"."reference_month" || '/' || "i"."reference_year"
  GROUP BY "t"."id"
  HAVING COUNT(*) = 1
)
UPDATE "transactions" "t"
SET "card_invoice_id" = "matches"."invoice_id"
FROM "matches"
WHERE "t"."id" = "matches"."transaction_id";

-- Sem pagamento ligado, vale o que a fatura já dizia: está paga por inteiro.
UPDATE "card_invoices" "i"
SET "paid_amount" = COALESCE(
  (SELECT SUM("t"."amount") FROM "transactions" "t" WHERE "t"."card_invoice_id" = "i"."id"),
  (SELECT SUM("p"."amount") FROM "installments" "p" WHERE "p"."invoice_id" = "i"."id"),
  0
)
WHERE "i"."status" = 'PAID';
