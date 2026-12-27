import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    setupFiles: ["test/setup.ts"],
    testTimeout: 30000,
    hookTimeout: 60000,
    env: {
      TZ: "UTC",
      JWT_SECRET: "segredo-de-teste",
      REFRESH_TOKEN_SECRET: "outro-segredo-de-teste",
      APP_URL: "https://atlas.teste",
      RESEND_API_KEY: "chave-de-teste",
      MAIL_FROM: "Atlas <senha@atlas.teste>",
    },
  },
});
