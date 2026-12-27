-- Resgates antigos não baixavam o valor investido e por isso pareciam prejuízo. Aqui o investido é repartido
-- entre o que saiu e o que ficou, na mesma proporção. Quem teve o valor investido corrigido à mão fica como está.
WITH "totals" AS (
  SELECT
    "i"."id",
    "i"."invested_amount" AS "invested",
    "i"."current_amount" AS "current",
    SUM("c"."amount") FILTER (WHERE "c"."type" = 'CONTRIBUTION') AS "contributed",
    SUM("c"."amount") FILTER (WHERE "c"."type" = 'WITHDRAWAL') AS "withdrawn"
  FROM "investments" "i"
  JOIN "investment_contributions" "c" ON "c"."investment_id" = "i"."id"
  GROUP BY "i"."id"
),
"outdated" AS (
  SELECT * FROM "totals" WHERE "withdrawn" > 0 AND "invested" = "contributed"
),
"entries" AS (
  UPDATE "investment_contributions" "c"
  SET "principal_amount" = ROUND("c"."amount" * "o"."invested" / ("o"."current" + "o"."withdrawn"), 2)
  FROM "outdated" "o"
  WHERE "c"."investment_id" = "o"."id" AND "c"."type" = 'WITHDRAWAL'
)
UPDATE "investments" "i"
SET
  "invested_amount" = ROUND("o"."invested" * "o"."current" / ("o"."current" + "o"."withdrawn"), 2),
  "status" = CASE WHEN "o"."current" = 0 AND "i"."status" = 'ACTIVE' THEN 'REDEEMED'::"InvestmentStatus" ELSE "i"."status" END
FROM "outdated" "o"
WHERE "i"."id" = "o"."id";
