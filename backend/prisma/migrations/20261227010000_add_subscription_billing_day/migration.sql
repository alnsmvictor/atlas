-- O dia escolhido para a cobrança. Sem ele, uma assinatura do dia 31 vira dia 30 (ou 28) e não volta.
ALTER TABLE "subscriptions"
  ADD COLUMN "billing_day" INTEGER;

UPDATE "subscriptions"
SET "billing_day" = EXTRACT(DAY FROM "next_billing_date");

-- Recupera o dia de quem já foi encurtado: só quando a data de hoje caiu no último dia de um mês
-- e existe uma cobrança anterior em um dia maior.
WITH "dates" AS (
  SELECT "id" AS "subscription_id", "next_billing_date" AS "date" FROM "subscriptions"
  UNION ALL
  SELECT "subscription_id", "reference_date" FROM "subscription_charges"
),
"shortened" AS (
  SELECT DISTINCT "s"."id"
  FROM "subscriptions" "s"
  JOIN "dates" "d" ON "d"."subscription_id" = "s"."id"
  WHERE "s"."billing_day" BETWEEN 28 AND 30
    AND EXTRACT(DAY FROM "d"."date") = "s"."billing_day"
    AND EXTRACT(DAY FROM "d"."date" + INTERVAL '1 day') = 1
)
UPDATE "subscriptions" "s"
SET "billing_day" = GREATEST(
  "s"."billing_day",
  (SELECT MAX(EXTRACT(DAY FROM "c"."reference_date"))::INTEGER FROM "subscription_charges" "c" WHERE "c"."subscription_id" = "s"."id")
)
FROM "shortened"
WHERE "s"."id" = "shortened"."id";
