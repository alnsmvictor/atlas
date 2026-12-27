ALTER TABLE "shopping_items" ADD COLUMN "link" TEXT;

-- A foto fica fora do item para a lista não carregar todas as imagens a cada toque.
CREATE TABLE "shopping_item_photos" (
    "item_id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "shopping_item_photos_pkey" PRIMARY KEY ("item_id")
);

ALTER TABLE "shopping_item_photos" ADD CONSTRAINT "shopping_item_photos_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "shopping_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
