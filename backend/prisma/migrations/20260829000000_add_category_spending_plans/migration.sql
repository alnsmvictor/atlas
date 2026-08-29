-- CreateTable
CREATE TABLE IF NOT EXISTS "category_spending_plans" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "reference_month" INTEGER NOT NULL,
    "reference_year" INTEGER NOT NULL,
    "base_amount" DECIMAL(65,30) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "category_spending_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "category_spending_plan_items" (
    "id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "percentage" DECIMAL(65,30) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "category_spending_plan_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "cat_spend_plan_period_key" ON "category_spending_plans"("workspace_id", "reference_year", "reference_month");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "cat_spend_plan_period_idx" ON "category_spending_plans"("workspace_id", "reference_year", "reference_month");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "cat_spend_item_plan_category_key" ON "category_spending_plan_items"("plan_id", "category_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "cat_spend_item_category_idx" ON "category_spending_plan_items"("category_id");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'category_spending_plans_workspace_id_fkey'
  ) THEN
    ALTER TABLE "category_spending_plans"
      ADD CONSTRAINT "category_spending_plans_workspace_id_fkey"
      FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'category_spending_plan_items_plan_id_fkey'
  ) THEN
    ALTER TABLE "category_spending_plan_items"
      ADD CONSTRAINT "category_spending_plan_items_plan_id_fkey"
      FOREIGN KEY ("plan_id") REFERENCES "category_spending_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'category_spending_plan_items_category_id_fkey'
  ) THEN
    ALTER TABLE "category_spending_plan_items"
      ADD CONSTRAINT "category_spending_plan_items_category_id_fkey"
      FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
