-- Lançamento de conta com data futura passa a ficar previsto (PENDING) e só mexe no saldo quando o dia chega.
CREATE INDEX "transactions_workspace_id_status_transaction_date_idx"
  ON "transactions"("workspace_id", "status", "transaction_date");
CREATE INDEX "subscriptions_workspace_id_status_next_billing_date_idx"
  ON "subscriptions"("workspace_id", "status", "next_billing_date");

-- Até aqui todo lançamento de conta mexia no saldo na hora, qualquer que fosse a situação dele.
UPDATE "transactions"
SET "status" = 'PAID'
WHERE "card_id" IS NULL AND "status" = 'PENDING';

-- Os que ainda estão no futuro saem do saldo e ficam previstos.
CREATE TEMPORARY TABLE "scheduled" AS
SELECT "id", "amount", "source_account_id", "destination_account_id"
FROM "transactions"
WHERE "card_id" IS NULL
  AND "status" = 'PAID'
  AND "kind" = 'STANDARD'
  AND "transaction_date" >= (now() AT TIME ZONE 'America/Sao_Paulo')::date + 1;

UPDATE "accounts" "a"
SET "current_balance" = "a"."current_balance"
  + COALESCE((SELECT SUM("s"."amount") FROM "scheduled" "s" WHERE "s"."source_account_id" = "a"."id"), 0)
  - COALESCE((SELECT SUM("s"."amount") FROM "scheduled" "s" WHERE "s"."destination_account_id" = "a"."id"), 0)
WHERE "a"."id" IN (SELECT "source_account_id" FROM "scheduled" UNION SELECT "destination_account_id" FROM "scheduled");

UPDATE "transactions"
SET "status" = 'PENDING'
WHERE "id" IN (SELECT "id" FROM "scheduled");

DROP TABLE "scheduled";

-- Meta que já chegou ao valor é meta concluída.
UPDATE "goals"
SET "status" = 'COMPLETED'
WHERE "status" = 'ACTIVE' AND "current_amount" >= "target_amount";
