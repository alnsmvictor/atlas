import { vi } from "vitest";

// Todo teste usa um Postgres em memória. O banco do .env nunca é aberto.
vi.mock("../src/shared/database/prisma", async () => {
  const { createTestDatabase } = await import("./database");
  return { prisma: await createTestDatabase() };
});
