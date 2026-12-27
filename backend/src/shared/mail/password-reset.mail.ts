const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

export function passwordResetMail(data: { name: string; email: string; link: string; minutes: number }) {
  const firstName = data.name.trim().split(/\s+/)[0];
  const link = escapeHtml(data.link);

  return {
    to: data.email,
    subject: "Crie uma nova senha no Atlas",
    text: [
      `Olá, ${firstName}.`,
      `Para criar uma nova senha no Atlas, abra este link nos próximos ${data.minutes} minutos:`,
      data.link,
      "Se você não pediu isso, ignore este e-mail. Sua senha atual continua valendo.",
    ].join("\n\n"),
    html: `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:32px 16px;background:#f1f4f3;font-family:'DM Sans',Arial,sans-serif;color:#13201a">
    <div style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border-radius:20px">
      <p style="margin:0 0 24px;color:#08814b;font-size:22px;font-weight:700">atlas</p>
      <h1 style="margin:0 0 12px;font-size:24px;line-height:32px">Crie uma nova senha</h1>
      <p style="margin:0 0 24px;font-size:16px;line-height:24px">Olá, ${escapeHtml(firstName)}. Use o botão abaixo nos próximos ${data.minutes} minutos.</p>
      <a href="${link}" style="display:inline-block;padding:14px 24px;color:#ffffff;background:#08814b;border-radius:14px;font-size:16px;font-weight:600;text-decoration:none">Criar nova senha</a>
      <p style="margin:24px 0 0;color:#56635d;font-size:14px;line-height:20px">Se você não pediu isso, ignore este e-mail. Sua senha atual continua valendo.</p>
    </div>
  </body>
</html>`,
  };
}
