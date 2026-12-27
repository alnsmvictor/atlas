import { env } from "../../config/env";

interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export const mailer = {
  isConfigured: () => Boolean(env.RESEND_API_KEY && env.MAIL_FROM && env.APP_URL),

  async send(mail: Mail) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: env.MAIL_FROM, ...mail, to: [mail.to] }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`Resend respondeu ${response.status}: ${await response.text()}`);
    }
  },
};
