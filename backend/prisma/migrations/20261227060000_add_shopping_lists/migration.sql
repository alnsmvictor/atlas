CREATE TYPE "ShoppingItemStatus" AS ENUM ('PENDING', 'IN_CART', 'LATER', 'PURCHASED');

CREATE TABLE "shopping_lists" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shopping_lists_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "shopping_items" (
    "id" TEXT NOT NULL,
    "list_id" TEXT NOT NULL,
    "transaction_id" TEXT,
    "name" TEXT NOT NULL,
    "quantity" TEXT,
    "expected_price" DECIMAL(65,30),
    "actual_price" DECIMAL(65,30),
    "status" "ShoppingItemStatus" NOT NULL DEFAULT 'PENDING',
    "picked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shopping_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "shopping_lists_workspace_id_idx" ON "shopping_lists"("workspace_id");
CREATE INDEX "shopping_items_list_id_status_idx" ON "shopping_items"("list_id", "status");
CREATE INDEX "shopping_items_transaction_id_idx" ON "shopping_items"("transaction_id");

ALTER TABLE "shopping_lists" ADD CONSTRAINT "shopping_lists_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "shopping_lists" ADD CONSTRAINT "shopping_lists_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "shopping_items" ADD CONSTRAINT "shopping_items_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "shopping_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "shopping_items" ADD CONSTRAINT "shopping_items_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
