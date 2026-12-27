/** Sem estas chaves, qualquer pessoa que leia o código poderia forjar um acesso. Melhor não subir. */
function requiredSecret(name: string) {
  const value = process.env[name];

  if (!value || ["atlas-secret", "atlas-refresh-secret"].includes(value)) {
    throw new Error(`Defina ${name} com um valor secreto antes de iniciar a API (veja .env.example).`);
  }

  return value;
}

const withoutSlash = (url: string) => url.trim().replace(/\/+$/, "");

export const env = {
  PORT: process.env.PORT || 3000,

  JWT_SECRET: requiredSecret("JWT_SECRET"),

  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "15m",

  REFRESH_TOKEN_SECRET: requiredSecret("REFRESH_TOKEN_SECRET"),

  /** Endereço do front, usado nos links de e-mail. */
  APP_URL: withoutSlash(process.env.APP_URL || ""),

  /** Outros endereços que podem chamar a API, separados por vírgula. */
  CORS_ORIGINS: (process.env.CORS_ORIGINS || "").split(",").map(withoutSlash).filter(Boolean),

  RESEND_API_KEY: process.env.RESEND_API_KEY || "",

  MAIL_FROM: process.env.MAIL_FROM || "",
};
