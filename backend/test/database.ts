import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite, types } from "@electric-sql/pglite";
import { PrismaClient } from "@prisma/client";
import { PrismaPGlite } from "pglite-prisma-adapter";

const MIGRATIONS = path.resolve(__dirname, "../prisma/migrations");

export const migrationNames = () =>
  readdirSync(MIGRATIONS, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();

export const runMigration = (database: PGlite, name: string) =>
  database.exec(readFileSync(path.join(MIGRATIONS, name, "migration.sql"), "utf8"));

/** Um banco novo, com as mesmas migrações que rodam em produção. */
export async function createTestDatabase() {
  const database = new PGlite({
    // O adaptador entrega as fotos em base64, que o PGlite não reconhece sozinho.
    serializers: { [types.BYTEA]: (value: string) => `\\x${Buffer.from(value, "base64").toString("hex")}` },
  });

  for (const name of migrationNames()) {
    await runMigration(database, name);
  }

  return new PrismaClient({ adapter: new PrismaPGlite(database) });
}
